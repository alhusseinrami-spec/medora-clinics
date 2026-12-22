// Demo mode: view the synthetic clinic as any role without a password, reset it, and never touch a database with real accounts.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DEMO_TERMS, DEMO_TERMS_VERSION } from '@medora/shared';
import { createApp } from '../src/app.js';
import { agreementToken } from '../src/demo/agreement.js';
import WebSocket from 'ws';

const require = createRequire(import.meta.url);
let server: Awaited<ReturnType<typeof createApp>>; let base = '';
/** The agreement cookie, sent with every call once a visitor has agreed. */
let agreed = '';
const AGREE = { name: 'Synthetic Visitor', clinic: 'Synthetic Clinic', language: 'en', version: DEMO_TERMS_VERSION, agree: true };
async function call(method: string, path: string, body?: unknown, session = '') {
  const cookie = [agreed, session].filter(Boolean).join('; ');
  const r = await fetch(`${base}/api${path}`, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  return { status: r.status, body: text ? JSON.parse(text) : null, cookie: (r.headers.get('set-cookie') ?? '').split(';')[0] };
}

async function sql(q: string) {
  const { Client } = require('pg');
  const c = new Client(process.env.DATABASE_URL); await c.connect();
  try { return (await c.query(q)).rows; } finally { await c.end(); }
}

before(async () => {
  const { migrate } = require('../../../../db/migrate.js');
  const { syncPresets } = require('../../../../db/sync_presets.js');
  await sql('DROP SCHEMA IF EXISTS demo_access CASCADE');
  await migrate({ reset: true, log: () => {} });
  await syncPresets({ log: () => {} });
  server = await createApp({ logger: false });
  await server.app.listen(0);
  base = `http://127.0.0.1:${(server.app.getHttpServer().address() as any).port}`;
});
after(async () => { delete process.env.DEMO_MODE; await server.close(); });

test('demo mode is off unless the server turns it on', async () => {
  delete process.env.DEMO_MODE;
  assert.deepEqual((await call('GET', '/demo')).body, { enabled: false });
  assert.equal((await call('POST', '/demo/login', { as: 'owner' })).status, 404);
  assert.equal((await call('POST', '/demo/reset')).status, 404);
  assert.equal((await call('POST', '/demo/agree', AGREE)).status, 404);
  assert.equal((await call('GET', '/auth/me')).status, 401, 'no agreement asked outside the demo');
});

test('demo: nothing opens before the visitor accepts the agreement', async () => {
  process.env.DEMO_MODE = 'true';
  const info = await call('GET', '/demo');
  assert.equal(info.body.agreed, false); assert.equal(info.body.termsVersion, DEMO_TERMS_VERSION);
  for (const [m, p, b] of [['POST', '/demo/login', { as: 'owner' }], ['POST', '/demo/reset', {}], ['POST', '/auth/login', { email: 'a@b.co', password: 'x' }], ['GET', '/auth/me', undefined], ['POST', '/DEMO/login/', { as: 'owner' }]] as const) {
    const r = await call(m, p, b);
    assert.equal(r.status, 403, `${m} ${p}`); assert.equal(r.body.code, 'demo_agreement_required');
  }
  const forged = agreementToken('x').replace(/.$/, (c) => (c === '0' ? '1' : '0'));
  const expired = agreementToken('x', Date.now() - 31 * 86_400_000);
  for (const t of [forged, expired, 'x', DEMO_TERMS_VERSION]) assert.equal((await call('GET', '/auth/me', undefined, `medora_demo_agreement=${t}`)).status, 403);
  const code = await new Promise((done) => new WebSocket(`${base.replace('http', 'ws')}/ws`).on('close', done));
  assert.equal(code, 4003, 'live channel closed too');

  assert.equal((await call('POST', '/demo/agree', { ...AGREE, agree: false })).status, 400);
  assert.equal((await call('POST', '/demo/agree', { ...AGREE, name: ' ' })).status, 400);
  assert.equal((await call('POST', '/demo/agree', { ...AGREE, version: 'old' })).status, 409);
  const ok = await call('POST', '/demo/agree', AGREE);
  assert.equal(ok.status, 200, JSON.stringify(ok.body)); assert.ok(ok.cookie.startsWith('medora_demo_agreement='));
  agreed = ok.cookie;
  assert.equal((await call('GET', '/demo')).body.agreed, true);
  assert.equal((await call('GET', '/auth/me')).status, 401, 'past the agreement, still signed out');
});

test('the agreement has the same sections and points in every language', () => {
  const shape = (l: 'en' | 'fr' | 'ar') => DEMO_TERMS[l].sections.map((s) => s.points.length);
  assert.deepEqual(shape('fr'), shape('en')); assert.deepEqual(shape('ar'), shape('en'));
});

test('demo: reset seeds the clinic, then anyone can view it as each role', { timeout: 180_000 }, async () => {
  process.env.DEMO_MODE = 'true';
  const info = await call('GET', '/demo');
  assert.equal(info.body.enabled, true); assert.ok(info.body.roles.includes('receptionist'));
  const first = await call('POST', '/demo/login', { as: 'owner' });
  assert.equal(first.status, 200, `the first sign-in on an empty database loads the clinic: ${JSON.stringify(first.body)}`);
  assert.equal((await call('POST', '/demo/reset')).status, 409, 'not twice in a row');
  const kept = await sql('SELECT full_name, clinic, language, terms_version FROM demo_access.agreements');
  assert.deepEqual(kept, [{ full_name: AGREE.name, clinic: AGREE.clinic, language: 'en', terms_version: DEMO_TERMS_VERSION }], 'the reset keeps the agreements');

  const doc = await call('POST', '/demo/login', { as: 'doctor' });
  assert.equal(doc.status, 200, JSON.stringify(doc.body)); assert.ok(doc.body.organizationId);
  const me = await call('GET', '/auth/me', undefined, doc.cookie);
  assert.equal(me.body.user.email, 'nour@demo.medora');
  assert.ok(me.body.workspaces.some((w: any) => w.organization_id === doc.body.organizationId && w.kind === 'medical_center'), 'lands in the center');
  const desk = await call('POST', '/demo/login', { as: 'receptionist' });
  assert.equal((await call('GET', '/auth/me', undefined, desk.cookie)).body.user.email, 'maya@demo.medora');
  assert.equal((await call('POST', '/demo/login', { as: 'patient' })).body.portal, true);
  assert.equal((await call('POST', '/demo/login', { as: 'admin' })).status, 400, 'no platform administrator in the demo');
  const admins = await call('POST', '/auth/login', { email: 'admin@demo.medora', password: 'Demo-Medora-2026' });
  assert.equal(admins.status, 401, 'the demo seed skips the administrator account');
});

test('demo reset refuses a database that holds real accounts', async () => {
  process.env.DEMO_MODE = 'true';
  const reg = await call('POST', '/auth/register/center', { fullName: 'Real Person', email: 'someone@clinic.example', password: 'Synthetic-Pass-2026', centerName: 'Real Clinic' });
  assert.equal(reg.status, 201, JSON.stringify(reg.body));
  const r = await call('POST', '/demo/reset');
  assert.equal(r.status, 409); assert.match(r.body.message, /outside the demo/);
  assert.equal((await call('POST', '/auth/login', { email: 'someone@clinic.example', password: 'Synthetic-Pass-2026' })).status, 200, 'still there');
});
