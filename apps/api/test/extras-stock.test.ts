// Paid extras switched on and off per workspace, and stock management. Synthetic data only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

process.env.COMM_WORKER = 'off';
const { createApp } = await import('../src/app.js');
const require = createRequire(import.meta.url);
const { Client: Pg } = require('pg');

let server: Awaited<ReturnType<typeof createApp>>; let base = '';
class Client {
  cookie = ''; org = '';
  async req(method: string, path: string, body?: unknown, raw?: { bytes: Buffer; type: string }) {
    const headers: Record<string, string> = { 'content-type': raw?.type ?? 'application/json' };
    if (this.cookie) headers.cookie = this.cookie; if (this.org) headers['x-org-id'] = this.org;
    const r = await fetch(`${base}/api${path}`, { method, headers, body: raw ? new Uint8Array(raw.bytes) : body === undefined ? undefined : JSON.stringify(body) });
    const set = r.headers.get('set-cookie'); if (set) this.cookie = set.split(';')[0];
    const text = await r.text(); let parsed: any = text; try { parsed = text ? JSON.parse(text) : null; } catch { /* raw */ }
    return { status: r.status, body: parsed };
  }
  get = (p: string) => this.req('GET', p); post = (p: string, b?: unknown) => this.req('POST', p, b ?? {});
  put = (p: string, b: unknown) => this.req('PUT', p, b); patch = (p: string, b: unknown) => this.req('PATCH', p, b);
}
const PW = 'Synthetic-Pass-2026';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const dr = new Client(), other = new Client(), admin = new Client(), asst = new Client();
const ids: Record<string, string> = {};
const day = (n: number) => new Date(Date.now() + n * 86400e3).toISOString().slice(0, 10);
async function sql(q: string, params: unknown[] = []) { const c = new Pg(process.env.DATABASE_URL || 'postgres://medora:medora_dev@localhost:5432/medora'); await c.connect(); try { return (await c.query(q, params)).rows; } finally { await c.end(); } }
const flip = (code: string, on: boolean) => admin.put(`/admin/workspaces/${ids.org}/features/${code}`, { on });
const price = async () => (await dr.get('/subscription')).body.subscription.price;
const move = (c: Client, b: Record<string, unknown>, id = ids.item) => c.post(`/stock/items/${id}/movements`, b);

before(async () => {
  const { migrate } = require('../../../../db/migrate.js');
  const { syncPresets } = require('../../../../db/sync_presets.js');
  await migrate({ reset: true, log: () => {} });
  await syncPresets({ log: () => {} });
  server = await createApp({ logger: false });
  await server.app.listen(0);
  base = await server.app.getUrl();
  const reg = (c: Client, n: number) => c.post('/auth/register/doctor', { fullName: `Dr Extras ${n}`, email: `extras${n}@synthetic.medora`, password: PW, specialty: 'general_practice', licenseNumber: `LB-SYN-700${n}`, clinicName: `Extras Clinic ${n}` });
  ids.org = dr.org = (await reg(dr, 1)).body.organizationId; other.org = (await reg(other, 2)).body.organizationId;
  ids.drMid = (await dr.get('/org')).body.me.doctorMembershipId;
  await admin.post('/auth/register/center', { fullName: 'MEDORA Admin', email: 'admin7@synthetic.medora', password: PW, centerName: 'Admin temp' });
  await sql(`UPDATE users SET is_platform_admin = true WHERE email = 'admin7@synthetic.medora'`);
  const inv = await dr.post('/staff/invitations', { email: 'asst7@synthetic.medora', role: 'assistant', assignToDoctorMembershipId: ids.drMid });
  await asst.post('/auth/register/center', { fullName: 'Synthetic Assistant', email: 'asst7@synthetic.medora', password: PW, centerName: 'Temp 7' });
  assert.equal((await asst.post(`/invitations/${inv.body.acceptUrl.split('/invite/')[1]}/accept`)).status, 200);
  asst.org = ids.org;
  ids.patient = (await dr.post('/patients', { fullName: 'Synthetic Extras Patient', sex: 'female' })).body.id;
});
after(async () => { await server?.close(); });

test('extras: records made while a feature was on stay usable after it goes off', async () => {
  assert.equal((await dr.post(`/patients/${ids.patient}/measurements`, { code: 'hba1c', value: 7 })).status, 201);
  const pk = await dr.post(`/patients/${ids.patient}/packages`, { name: 'Synthetic sessions', totalSessions: 5, price: null, expiresOn: null, note: null });
  assert.equal(pk.status, 201, JSON.stringify(pk.body));
  const packageId = (await dr.get(`/patients/${ids.patient}/packages`)).body[0].id;
  assert.equal((await dr.post('/subscription/plan', { plan: 'solo', cycle: 'monthly' })).status, 200);

  const refused = [
    await dr.post(`/patients/${ids.patient}/measurements`, { code: 'ldl', value: 120 }),
    await dr.post(`/patients/${ids.patient}/packages`, { name: 'Another', totalSessions: 5, price: null, expiresOn: null, note: null }),
    await dr.req('POST', `/patients/${ids.patient}/documents?kind=lab_result&title=Lab`, undefined, { bytes: PNG, type: 'image/png' }),
    await dr.get(`/reports/activity?from=${day(-30)}&to=${day(0)}`), await dr.get('/stock/items'),
  ];
  for (const r of refused) { assert.equal(r.status, 403, JSON.stringify(r.body)); assert.equal(r.body.code, 'plan_feature'); }
  const doc = await dr.req('POST', `/patients/${ids.patient}/documents?kind=report&title=Report`, undefined, { bytes: PNG, type: 'image/png' });
  assert.equal(doc.status, 201, JSON.stringify(doc.body));
  assert.equal((await dr.patch(`/documents/${doc.body.id}`, { kind: 'lab_result' })).status, 403, 'not a way around the switch');

  assert.equal((await dr.post(`/patients/${ids.patient}/measurements`, { code: 'weight', value: 70 })).status, 201, 'vital signs are not laboratory');
  assert.ok((await dr.get(`/patients/${ids.patient}/measurements`)).body.some((m: any) => m.code === 'hba1c'), 'results on file stay visible');
  assert.equal((await dr.post(`/packages/${packageId}/sessions`, { note: null })).status, 200, 'paid sessions can still be used');
});

test('extras: MEDORA switches one on for one workspace, and it is added to the price', async () => {
  assert.equal(await price(), 19);
  assert.equal((await dr.put(`/admin/workspaces/${ids.org}/features/stock`, { on: true })).status, 403, 'not by the clinic itself');
  const on = await flip('stock', true);
  assert.equal(on.status, 200, JSON.stringify(on.body));
  assert.deepEqual((({ in_plan, enabled, monthly_price }) => ({ in_plan, enabled, monthly_price }))(on.body.extras.find((x: any) => x.code === 'stock')), { in_plan: false, enabled: true, monthly_price: 25 });
  assert.equal((await dr.get('/stock/items')).status, 200);
  assert.equal(await price(), 44);
  await flip('patient_app', true); assert.equal(await price(), 144);
  await flip('patient_app', false); assert.equal(await price(), 44);
  assert.equal((await flip('teleport', true)).status, 400);
  assert.equal((await admin.put('/admin/features/stock', { monthlyPrice: 30 })).status, 200); assert.equal(await price(), 49);
  await admin.put('/admin/features/stock', { monthlyPrice: 25 });
  assert.equal((await dr.put('/admin/features/stock', { monthlyPrice: 0 })).status, 403);
  // A negotiated price covers everything.
  await admin.patch(`/admin/workspaces/${ids.org}/subscription`, { price: 60 }); assert.equal(await price(), 60);
  await admin.patch(`/admin/workspaces/${ids.org}/subscription`, { price: null });
  assert.equal(await price(), 44);
  const s = (await dr.get('/subscription')).body;
  assert.ok(s.extras.some((x: any) => x.code === 'stock' && x.enabled)); assert.ok(s.events.some((e: any) => e.kind === 'feature_on'));
  assert.equal((await sql(`SELECT count(*)::int n FROM audit_log WHERE action='admin.feature_switch' AND organization_id=$1`, [ids.org]))[0].n, 3);
});

test('extras: changing plan keeps bought extras, and does not charge for what the new plan includes', async () => {
  await dr.post('/subscription/plan', { plan: 'solo', cycle: 'yearly' }); assert.equal(await price(), 190 + 12 * 25);
  await dr.post('/subscription/plan', { plan: 'professional', cycle: 'monthly' }); assert.equal(await price(), 49);
  await flip('insurance', false);
  assert.equal((await dr.get('/insurance/providers')).status, 403, 'a feature of the plan can be switched off');
  await dr.post('/subscription/plan', { plan: 'solo', cycle: 'monthly' });
  await dr.post('/subscription/plan', { plan: 'professional', cycle: 'monthly' });
  assert.equal((await dr.get('/insurance/providers')).status, 200, 'the switch-off does not follow to another plan');
});

test('stock: deliveries, first-expiring first, no negative stock, expired batches are not used', async () => {
  const it = await dr.post('/stock/items', { name: 'Synthetic vaccine', category: 'vaccine', unit: 'dose', minQuantity: 5, sku: null, supplier: null, note: null });
  assert.equal(it.status, 201, JSON.stringify(it.body)); ids.item = it.body.id;
  assert.equal((await dr.post('/stock/items', { name: 'synthetic VACCINE', category: 'vaccine', unit: 'dose' })).status, 409, 'one item per name');
  await move(dr, { kind: 'receive', quantity: 10, lot: 'LATE', expiresOn: day(200), unitCost: 8 });
  await move(dr, { kind: 'receive', quantity: 4, lot: 'SOON', expiresOn: day(20) });
  const r = await move(dr, { kind: 'receive', quantity: 3, lot: 'OLD', expiresOn: day(-5) });
  assert.equal(r.body.quantity, 14, 'expired stock is not available stock'); assert.equal(r.body.expired, true); assert.equal(r.body.expiring, true);
  const used = await move(dr, { kind: 'use', quantity: 6 });
  assert.equal(used.status, 200, JSON.stringify(used.body)); assert.equal(used.body.quantity, 8);
  assert.deepEqual(used.body.batches.map((b: any) => [b.lot, b.quantity]), [['OLD', 3], ['LATE', 8]]);
  const over = await move(dr, { kind: 'use', quantity: 9 });
  assert.equal(over.status, 400); assert.match(over.body.message, /8 dose available/);
  assert.equal((await dr.get('/stock/items')).body[0].quantity, 8, 'a refused movement changes nothing');
  for (const quantity of [0, -1, 0.005]) assert.equal((await move(dr, { kind: 'use', quantity })).status, 400, String(quantity));
  // The same delivery again joins its batch.
  assert.equal((await move(dr, { kind: 'receive', quantity: 2, lot: 'LATE', expiresOn: day(200) })).body.batches.length, 2);
  const both = await Promise.all([move(dr, { kind: 'use', quantity: 6 }), move(dr, { kind: 'use', quantity: 6 })]);
  assert.deepEqual(both.map((x) => x.status).sort(), [200, 400], 'two people cannot take the same stock');
});

test('stock: low-stock alert once, counts, write-offs, archive and roles', async () => {
  const alerts = () => sql(`SELECT u.email FROM notifications n JOIN users u ON u.id=n.user_id WHERE n.kind='stock_low'`);
  assert.deepEqual((await alerts()).map((a: any) => a.email), ['extras1@synthetic.medora'], 'the doctor is told, the assistant is not');
  assert.equal((await move(asst, { kind: 'use', quantity: 1 })).status, 200, 'assistants record use');
  assert.equal((await alerts()).length, 1, 'no second alert while it is still low');
  assert.equal((await move(asst, { kind: 'receive', quantity: 5 })).status, 403);
  assert.equal((await asst.post('/stock/items', { name: 'X', category: 'other', unit: 'box' })).status, 403);
  let item = (await dr.get('/stock/items')).body[0]; assert.equal(item.low, true); assert.equal(item.quantity, 3);
  const batch = (lot: string) => item.batches.find((b: any) => b.lot === lot).id;
  assert.equal((await move(dr, { kind: 'count', quantity: 1 })).status, 400, 'a count is per batch');
  assert.equal((await move(dr, { kind: 'waste', quantity: 3, batchId: batch('OLD'), note: 'Expired' })).body.expired, false);
  assert.equal((await dr.patch(`/stock/items/${ids.item}`, { archived: true })).status, 400, 'still has stock');
  assert.equal((await move(dr, { kind: 'count', quantity: 0, batchId: batch('LATE') })).body.quantity, 0);
  const history = (await dr.get(`/stock/items/${ids.item}/movements`)).body;
  assert.equal(history.reduce((s: number, m: any) => s + m.quantity, 0), 0, 'movements add up to what is left');
  assert.equal((await dr.patch(`/stock/items/${ids.item}`, { archived: true })).status, 200);
  assert.equal((await dr.get('/stock/items')).body.length, 0);
  // Another clinic sees and changes nothing.
  assert.equal((await other.get(`/stock/items/${ids.item}/movements`)).body.length, 0);
  assert.equal((await move(other, { kind: 'use', quantity: 1 })).status, 404);
  assert.equal((await other.patch(`/stock/items/${ids.item}`, { name: 'Mine' })).status, 404);
});
