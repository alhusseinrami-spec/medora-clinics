import { BadRequestException, ConflictException, Controller, Get, HttpCode, Module, NotFoundException, Post, Body, Req, Res, ServiceUnavailableException } from '@nestjs/common';
import type { Response } from 'express';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { Db } from '../db/db.service.js';
import { config } from '../config.js';
import { Public } from '../common/decorators.js';
import type { AppRequest } from '../common/types.js';
import { parse, v } from '../common/validate.js';
import { audit } from '../common/audit.js';
import { startSession } from '../auth/auth.controller.js';
import { DEMO_TERMS_VERSION, EXAM_PRESETS, PRESETS } from '@medora/shared';
import { DB_FILES } from './files.js';
import { AGREEMENT_COOKIE, AGREEMENT_DAYS, agreementToken, hasAgreed, recordAgreement, seedToken } from './agreement.js';

/** Roles a visitor can view the demo clinic as, and the synthetic account behind each. */
export const DEMO_ACCOUNTS = [
  { as: 'owner', email: 'owner@demo.medora' },
  { as: 'doctor', email: 'nour@demo.medora' },
  { as: 'receptionist', email: 'maya@demo.medora' },
  { as: 'assistant', email: 'lina@demo.medora' },
  { as: 'insurance', email: 'sami@demo.medora' },
  { as: 'patient', email: 'patient@demo.medora' },
] as const;
const DEMO_DOMAIN = '@demo.medora';
const RESET_COOLDOWN_MS = 2 * 60_000;
let resetting = false; let lastReset = 0;
let alignedOn = '';

/** Keeps the demo's appointments on today's date (db/demo_today.js, with the day kept in the database). Once a day per instance. */
async function alignDemoToday() {
  const ownerUrl = process.env.DATABASE_URL;
  const day = new Date().toISOString().slice(0, 10);
  if (!ownerUrl || alignedOn === day) return;
  const require = createRequire(import.meta.url);
  const { alignTodayInDb } = require(DB_FILES.demoToday);
  await alignTodayInDb(ownerUrl);
  alignedOn = day;
}

/** Where the seed script reaches this API: itself on the loopback, or its public address on a serverless host. */
function selfUrl(req: AppRequest): string {
  if (process.env.DEMO_SEED_API_URL) return process.env.DEMO_SEED_API_URL;
  const port = req.socket.localPort;
  if (!process.env.VERCEL && port) return `http://127.0.0.1:${port}`;
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '').split(',')[0].trim();
  return `https://${host}`;
}

/**
 * Demo mode, for showing MEDORA to clinics: on a server started with DEMO_MODE=true, visitors open the synthetic clinic
 * as the owner, a doctor, the front desk and so on without a password, and can put it back to its starting state.
 * Every endpoint answers 404 when demo mode is off. Reset refuses to run if the database holds any account outside the
 * synthetic demo domain, so it can never wipe a clinic's real data.
 */
@Controller('demo')
export class DemoController {
  constructor(private db: Db) {}

  @Public() @Get()
  info(@Req() req: AppRequest) {
    if (!config.demoMode) return { enabled: false };
    return { enabled: true, roles: DEMO_ACCOUNTS.map((a) => a.as), canReset: Boolean(process.env.DATABASE_URL),
      termsVersion: DEMO_TERMS_VERSION, agreed: hasAgreed((req as any).cookies?.[AGREEMENT_COOKIE]) };
  }

  /** Accepts the confidentiality and privacy agreement. Nothing else in the demo answers before this. */
  @Public() @Post('agree') @HttpCode(200)
  async agree(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    if (!config.demoMode) throw new NotFoundException();
    const b = parse({ name: v.str(2, 120), clinic: v.str(1, 160).optional(), language: v.enum('en', 'fr', 'ar'), version: v.str(1, 40), agree: v.bool() }, body);
    if (!b.agree) throw new BadRequestException('You need to agree before opening the demo');
    if (b.version !== DEMO_TERMS_VERSION) throw new ConflictException('The agreement has been updated. Reload the page to read the current version.');
    // No access without a record of it.
    if (!process.env.DATABASE_URL) throw new ServiceUnavailableException('Agreements cannot be recorded on this server');
    const id = await recordAgreement(b);
    res.cookie(AGREEMENT_COOKIE, agreementToken(id), { httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, path: '/', maxAge: AGREEMENT_DAYS * 86_400_000 });
    return { ok: true };
  }

  @Public() @Post('login') @HttpCode(200)
  async login(@Body() body: unknown, @Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    if (!config.demoMode) throw new NotFoundException();
    const b = parse({ as: v.enum(...DEMO_ACCOUNTS.map((a) => a.as)) }, body);
    await alignDemoToday().catch(() => undefined);
    const email = DEMO_ACCOUNTS.find((a) => a.as === b.as)!.email;
    const findUser = () => this.db.tx({}, (t) => t.one(`SELECT * FROM auth_find_user($1)`, [email]));
    let u = await findUser();
    // A new demo database has the schema but no clinic yet: the first sign-in loads the synthetic clinic.
    if (!u && !resetting && await this.isEmpty()) { await this.reset(req); u = await findUser(); }
    if (!u || u.status !== 'active') throw new ServiceUnavailableException('The demo is being prepared. Reset it or try again in a minute.');
    await startSession(this.db, res, req, u.id, false);
    const ws = await this.db.tx({ userId: u.id }, async (t) => {
      await audit(t, u.id, null, 'auth.login', 'user', u.id, { demo: b.as });
      return t.one(`SELECT o.id FROM memberships m JOIN organizations o ON o.id=m.organization_id
        WHERE m.user_id=$1 AND m.status='active' AND o.status='active' ORDER BY (o.kind='medical_center') DESC, o.name LIMIT 1`, [u.id]);
    });
    return { as: b.as, organizationId: ws?.id ?? null, portal: b.as === 'patient' };
  }

  private async isEmpty(): Promise<boolean> {
    const ownerUrl = process.env.DATABASE_URL;
    if (!ownerUrl) return false;
    const { Client } = createRequire(import.meta.url)('pg');
    const pg = new Client(ownerUrl); await pg.connect();
    try {
      const r = (await pg.query(`SELECT to_regclass('public.users') IS NULL AS none`)).rows[0];
      return r.none || (await pg.query(`SELECT NOT EXISTS (SELECT 1 FROM users) AS empty`)).rows[0].empty;
    } finally { await pg.end(); }
  }

  /** Wipes the database and seeds the synthetic clinic again. Takes a few seconds; everyone is signed out. */
  @Public() @Post('reset') @HttpCode(200)
  async reset(@Req() req: AppRequest) {
    if (!config.demoMode) throw new NotFoundException();
    const ownerUrl = process.env.DATABASE_URL;
    if (!ownerUrl) throw new ServiceUnavailableException('Reset is not set up on this server');
    if (resetting) throw new ConflictException('A reset is already running');
    resetting = true;
    try {
      const require = createRequire(import.meta.url);
      const { Client } = require('pg');
      const pg = new Client(ownerUrl); await pg.connect();
      try {
        // A brand-new demo database has no tables yet: nothing to protect.
        const hasUsers = (await pg.query(`SELECT to_regclass('public.users') IS NOT NULL AS ok`)).rows[0].ok;
        const real = hasUsers ? (await pg.query(`SELECT count(*)::int AS n FROM users WHERE lower(email) NOT LIKE '%' || $1`, [DEMO_DOMAIN])).rows[0].n : 0;
        if (real > 0) throw new ConflictException('This database holds accounts outside the demo, so it will not be reset');
      } finally { await pg.end(); }
      if (Date.now() - lastReset < RESET_COOLDOWN_MS) throw new ConflictException('The demo was reset a moment ago');
      const { migrate } = require(DB_FILES.migrate);
      const { syncPresets } = require(DB_FILES.syncPresets);
      await migrate({ reset: true, log: () => {} });
      await syncPresets({ log: () => {}, presets: { PRESETS, EXAM_PRESETS } });
      const seed = DB_FILES.seed;
      if (!existsSync(seed)) throw new ServiceUnavailableException('The demo data script is missing on this server');
      await new Promise<void>((resolve, reject) => execFile(process.execPath, [seed], {
        env: { ...process.env, API_URL: selfUrl(req), SEED_SKIP_ADMIN: '1', DEMO_SEED_TOKEN: seedToken() }, timeout: 240_000,
      }, (err, _out, stderr) => (err ? reject(new Error(`Demo seed failed: ${stderr || err.message}`)) : resolve())));
      lastReset = Date.now();
      alignedOn = '';
      await alignDemoToday();
      return { ok: true };
    } finally { resetting = false; }
  }
}

@Module({ controllers: [DemoController] })
export class DemoModule {}
