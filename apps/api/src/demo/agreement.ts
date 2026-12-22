import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { createRequire } from 'node:module';
import type { NextFunction, Request, Response } from 'express';
import { DEMO_TERMS_VERSION } from '@medora/shared';
import { config } from '../config.js';

/**
 * The confidentiality and privacy agreement in front of the public demo. A visitor who agrees gets a signed cookie, and
 * on a demo server every API call without it is refused, so hiding the pop-up in the browser does not open the demo.
 */
export const AGREEMENT_COOKIE = 'medora_demo_agreement';
export const AGREEMENT_DAYS = 30;
const DAY_MS = 86_400_000;

const sign = (text: string) => createHmac('sha256', config.mfaKey).update(`demo-agreement:${text}`).digest('hex');
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function agreementToken(id: string, now = Date.now()): string {
  const body = `${DEMO_TERMS_VERSION}.${now}.${id}`;
  return `${body}.${sign(body)}`;
}

/** True for an untampered agreement to the current version, not older than AGREEMENT_DAYS. */
export function hasAgreed(token: unknown): boolean {
  if (typeof token !== 'string') return false;
  const cut = token.lastIndexOf('.');
  if (cut < 0) return false;
  const body = token.slice(0, cut);
  const mac = token.slice(cut + 1);
  if (!/^[0-9a-f]{64}$/.test(mac) || !same(mac, sign(body))) return false;
  const [version, at] = body.split('.');
  return version === DEMO_TERMS_VERSION && Date.now() - Number(at) < AGREEMENT_DAYS * DAY_MS;
}

/** Lets the seed script, which fills the demo clinic through this same API, past the agreement. */
export const SEED_HEADER = 'x-demo-seed';
export const seedToken = () => sign('seed');

/** What a visitor can reach before agreeing. Exact paths: anything unknown stays closed. */
const OPEN = new Set(['/health', '/api/demo', '/api/demo/agree']);

export function requireAgreement(req: Request, res: Response, next: NextFunction) {
  if (!config.demoMode || OPEN.has(req.path) || hasAgreed(req.cookies?.[AGREEMENT_COOKIE])) return next();
  const seed = req.headers[SEED_HEADER];
  if (typeof seed === 'string' && /^[0-9a-f]{64}$/.test(seed) && same(seed, seedToken())) return next();
  res.status(403).json({ message: 'Please reload the page and accept the demo agreement first.', code: 'demo_agreement_required' });
}

/**
 * Stores who agreed, to what and when. Kept in its own schema because "Reset demo" drops the public one, and written with
 * the owner connection so the API's normal database role cannot read or change it.
 */
export async function recordAgreement(a: { name: string; clinic?: string; language: string }): Promise<string> {
  const { Client } = createRequire(import.meta.url)('pg');
  const pg = new Client(process.env.DATABASE_URL); await pg.connect();
  try {
    const id = randomUUID();
    await pg.query('BEGIN');
    await pg.query('SELECT pg_advisory_xact_lock(424243)');
    await pg.query('CREATE SCHEMA IF NOT EXISTS demo_access');
    await pg.query(`CREATE TABLE IF NOT EXISTS demo_access.agreements (
      id uuid PRIMARY KEY, full_name text NOT NULL, clinic text, language text NOT NULL,
      terms_version text NOT NULL, agreed_at timestamptz NOT NULL DEFAULT now())`);
    await pg.query('INSERT INTO demo_access.agreements(id, full_name, clinic, language, terms_version) VALUES ($1,$2,$3,$4,$5)',
      [id, a.name, a.clinic ?? null, a.language, DEMO_TERMS_VERSION]);
    await pg.query('COMMIT');
    return id;
  } finally { await pg.end(); }
}
