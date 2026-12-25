// Public holidays fetched from caldays: a local stand-in serves the list, so no request leaves the machine.
// Synthetic data only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';

let feed: { status: number; body: unknown } = { status: 200, body: { holidays: [] } };
const stand: Server = createServer((req, res) => {
  if (req.url !== '/api/holidays/lb') { res.writeHead(404).end(); return; }
  res.writeHead(feed.status, { 'content-type': 'application/json' }).end(JSON.stringify(feed.body));
});
await new Promise<void>((r) => stand.listen(0, '127.0.0.1', () => r()));
process.env.CALDAYS_URL = `http://127.0.0.1:${(stand.address() as { port: number }).port}`;
process.env.COMM_WORKER = 'off';
const { createApp } = await import('../src/app.js');
const require = createRequire(import.meta.url);

let server: Awaited<ReturnType<typeof createApp>>; let base = '';
class Client {
  cookie = ''; org = '';
  async req(method: string, path: string, body?: unknown) {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (this.cookie) headers.cookie = this.cookie; if (this.org) headers['x-org-id'] = this.org;
    const r = await fetch(`${base}/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const set = r.headers.get('set-cookie'); if (set) this.cookie = set.split(';')[0];
    const text = await r.text(); let parsed: any = text; try { parsed = text ? JSON.parse(text) : null; } catch { /* raw */ }
    return { status: r.status, body: parsed };
  }
  get = (p: string) => this.req('GET', p); post = (p: string, b?: unknown) => this.req('POST', p, b ?? {});
  patch = (p: string, b: unknown) => this.req('PATCH', p, b);
}
const PW = 'Synthetic-Pass-2026';
const dr = new Client(), other = new Client(), asst = new Client();
const ids: Record<string, string> = {};
const day = (n: number) => new Date(Date.now() + n * 86400e3).toISOString().slice(0, 10);
const slots = async (d: string) => (await dr.get(`/availability/slots?doctor=${ids.drMid}&date=${d}&minutes=20`)).body as unknown[];
let open1 = '', open2 = '', open3 = '';
const list = (...h: [string, string][]) => ({ code: 'lb', country: 'Lebanon', year: Number(open1.slice(0, 4)), license: 'CC BY 4.0', holidays: h.map(([date, name]) => ({ date, name })) });

before(async () => {
  const { migrate } = require('../../../../db/migrate.js');
  const { syncPresets } = require('../../../../db/sync_presets.js');
  await migrate({ reset: true, log: () => {} });
  await syncPresets({ log: () => {} });
  server = await createApp({ logger: false });
  await server.app.listen(0);
  base = await server.app.getUrl();
  const reg = (c: Client, n: number) => c.post('/auth/register/doctor', { fullName: `Dr Holiday ${n}`, email: `holiday${n}@synthetic.medora`, password: PW, specialty: 'general_practice', licenseNumber: `LB-SYN-900${n}`, clinicName: `Holiday Clinic ${n}` });
  ids.org = dr.org = (await reg(dr, 1)).body.organizationId; other.org = (await reg(other, 2)).body.organizationId;
  ids.drMid = (await dr.get('/org')).body.me.doctorMembershipId;
  const inv = await dr.post('/staff/invitations', { email: 'holidayasst@synthetic.medora', role: 'assistant', assignToDoctorMembershipId: ids.drMid });
  await asst.post('/auth/register/center', { fullName: 'Synthetic Assistant', email: 'holidayasst@synthetic.medora', password: PW, centerName: 'Temp holiday' });
  assert.equal((await asst.post(`/invitations/${inv.body.acceptUrl.split('/invite/')[1]}/accept`)).status, 200);
  asst.org = ids.org;
  // Three working days in the future, in one calendar year, that have free slots today.
  const found: string[] = [];
  for (let n = 3; n < 60 && found.length < 3; n++) {
    const d = day(n);
    if (found.length && d.slice(0, 4) !== found[0].slice(0, 4)) { found.length = 0; }
    if ((await slots(d)).length) found.push(d);
  }
  [open1, open2, open3] = found;
  assert.equal(found.length, 3, 'needs three working days with free slots');
});
after(async () => { await server?.close(); stand.close(); });

test('holidays: a fetch adds them as on, and a holiday that is on has no free slots', async () => {
  feed = { status: 200, body: list([open1, 'Synthetic Feast'], [open2, 'Synthetic Day']) };
  const r = await dr.post('/availability/public-holidays/sync');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual({ fetched: r.body.fetched, added: r.body.added, removed: r.body.removed }, { fetched: 2, added: 2, removed: 0 });
  const g = await dr.get('/availability/public-holidays');
  assert.equal(g.body.source.name, 'caldays'); assert.equal(g.body.source.license, 'CC BY 4.0');
  assert.deepEqual(g.body.holidays.map((h: any) => [h.day, h.name, h.is_off]), [[open1, 'Synthetic Feast', false], [open2, 'Synthetic Day', false]]);
  assert.equal((await slots(open1)).length, 0);
  assert.equal((await slots(open2)).length, 0);
  assert.ok((await slots(open3)).length > 0);
  // Fetching again adds nothing twice.
  assert.equal((await dr.post('/availability/public-holidays/sync')).body.added, 0);
});

test('holidays: staff turn one off, the slots come back, and a later fetch keeps it off', async () => {
  const h = (await dr.get('/availability/public-holidays')).body.holidays.find((x: any) => x.day === open1);
  const off = await dr.patch(`/availability/public-holidays/${h.id}`, { off: true });
  assert.equal(off.status, 200, JSON.stringify(off.body)); assert.equal(off.body.is_off, true);
  assert.ok((await slots(open1)).length > 0);
  await dr.post('/availability/public-holidays/sync');
  assert.equal((await dr.get('/availability/public-holidays')).body.holidays.find((x: any) => x.day === open1).is_off, true);
});

test('holidays: a date caldays moved is replaced, unless staff changed it; hand-typed holidays stay', async () => {
  const hand = await dr.post('/availability/exceptions', { doctorMembershipId: ids.drMid, kind: 'holiday', startsAt: `${open3}T05:00:00.000Z`, endsAt: `${open3}T20:00:00.000Z` });
  assert.equal(hand.status, 201, JSON.stringify(hand.body));
  // caldays now lists neither open1 (turned off by staff) nor open2 (untouched), and adds open3.
  feed = { status: 200, body: list([open3, 'Synthetic Day']) };
  const r = await dr.post('/availability/public-holidays/sync');
  assert.deepEqual({ added: r.body.added, removed: r.body.removed }, { added: 1, removed: 1 });
  const days = (await dr.get('/availability/public-holidays')).body.holidays.map((x: any) => x.day);
  assert.deepEqual(days, [open1, open3]);
  assert.ok((await slots(open2)).length > 0);
  const exc = (await dr.get(`/availability?doctor=${ids.drMid}`)).body.exceptions;
  assert.equal(exc.length, 1); assert.equal(exc[0].kind, 'holiday');
});

test('holidays: only managers fetch or change them, and other workspaces cannot see them', async () => {
  assert.equal((await asst.post('/availability/public-holidays/sync')).status, 403);
  const list1 = (await asst.get('/availability/public-holidays')).body;
  assert.equal(list1.canManage, false); assert.equal(list1.holidays.length, 2);
  const h = list1.holidays[0];
  assert.equal((await asst.patch(`/availability/public-holidays/${h.id}`, { off: false })).status, 403);
  assert.equal((await other.get('/availability/public-holidays')).body.holidays.length, 0);
  assert.equal((await other.patch(`/availability/public-holidays/${h.id}`, { off: false })).status, 404);
});

test('holidays: when caldays fails, nothing changes', async () => {
  feed = { status: 500, body: { error: 'down' } };
  assert.equal((await dr.post('/availability/public-holidays/sync')).status, 503);
  feed = { status: 200, body: { nothing: true } };
  assert.equal((await dr.post('/availability/public-holidays/sync')).status, 502);
  assert.equal((await dr.get('/availability/public-holidays')).body.holidays.length, 2);
});
