'use client';
// Dashboard home: a header with the day's progress, big number tiles, this week's bookings and the doctors working
// today. Glass is used on the header only, so the text people read all day stays on solid white cards.
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx, fmtTime } from './ui';
import { useI18n } from '@/lib/i18n';

const locale = (lang: string) => (lang === 'ar' ? 'ar-LB' : lang);
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
const initials = (name: string) => name.replace(/^(dr\.?|د\.)\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const AVATAR = ['#115D62', '#1B9AA7', '#EE6C5E', '#3B6FD8', '#C98A12', '#2F9E6A', '#7A5AF8', '#B4456B'];
const avatarColour = (key: string) => AVATAR[[...key].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) % AVATAR.length];

function reducedMotion() { return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }

/** Counts up to a number when it first shows, then follows it without animating again. */
export function useCountUp(target: number, ms = 700) {
  const [v, setV] = useState(0); const done = useRef(false);
  useEffect(() => {
    if (done.current || reducedMotion()) { setV(target); return; }
    let raf = 0; const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms); setV(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(step); else done.current = true;
    };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

const Icon = {
  calendar: <path d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  userX: <><circle cx="10" cy="8" r="3.5" /><path d="M3.5 19c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5M17 8l4 4M21 8l-4 4" /></>,
  wallet: <><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3" /><path d="M4 7.5V17a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H6.5A2.5 2.5 0 0 1 4 7.5Z" /><circle cx="16" cy="13.5" r="1" /></>,
  users: <><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19c.7-3 2.9-4.6 5.5-4.6s4.8 1.6 5.5 4.6M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.6c1.6.6 2.6 2 3 4.4" /></>,
};
const Svg = ({ children, className }: { children: ReactNode; className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={cx('size-5', className)} aria-hidden>{children}</svg>
);

/** The dark-green header: greeting, today's date, actions, and a glass strip with the day's progress. */
export function DashboardHero({ name, sub, done, total, waiting, actions }: { name: string; sub: ReactNode; done: number; total: number; waiting: number; actions?: ReactNode }) {
  const { t, lang } = useI18n();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); }, []);
  const h = now?.getHours() ?? 9;
  const greet = h < 12 ? t('goodMorning') : h < 18 ? t('goodAfternoon') : t('goodEvening');
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <section className="mc-rise relative overflow-hidden rounded-3xl p-5 text-white shadow-[0_20px_40px_-24px_rgb(11_27_43/.6)] md:p-7"
      style={{ background: 'linear-gradient(135deg, #0B3F43 0%, #115D62 55%, #17808A 100%)' }}>
      <span aria-hidden className="pointer-events-none absolute -end-16 -top-20 size-64 rounded-full bg-[#1B9AA7]/40 blur-3xl" />
      <span aria-hidden className="pointer-events-none absolute -bottom-24 start-1/3 size-56 rounded-full bg-[#EE6C5E]/20 blur-3xl" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-white/25 bg-white/15 text-lg font-semibold backdrop-blur-md">{initials(name) || '·'}</span>
          <div className="min-w-0">
            <p className="text-sm text-white/75">{greet}{now ? ` · ${now.toLocaleDateString(locale(lang), { weekday: 'long', day: 'numeric', month: 'long' })}` : ''}</p>
            <h1 className="truncate font-[family-name:var(--font-display)] text-2xl font-semibold md:text-[28px]">{name}</h1>
            <p className="mt-0.5 truncate text-sm text-white/75">{sub}</p>
          </div>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      <div className="relative mt-5 rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-md">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
          <span className="font-medium">{t('dayProgress')}</span>
          <span className="tabular text-white/85">{fill(t('completedOf'), { done, total })} · {waiting ? `${waiting} ${t('waiting').toLowerCase()}` : t('nobodyWaiting')}</span>
        </div>
        <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t('dayProgress')}>
          <div className="mc-fill h-full rounded-full bg-gradient-to-r from-[#7FE3D6] to-white" style={{ width: `${Math.max(pct, total ? 3 : 0)}%` }} />
        </div>
      </div>
    </section>
  );
}

/** Buttons that sit on the dark header. */
export function HeroButton({ solid, children, ...p }: { solid?: boolean; children: ReactNode; onClick?: () => void }) {
  return <button {...p} className={cx('inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-medium transition',
    solid ? 'bg-white text-[#115D62] hover:bg-white/90' : 'border border-white/30 bg-white/10 text-white backdrop-blur-md hover:bg-white/20')}>{children}</button>;
}

type Tone = 'brand' | 'accent' | 'warning' | 'info' | 'danger';
const TONE: Record<Tone, string> = {
  brand: 'bg-brand-soft text-brand', accent: 'bg-accent/15 text-accent', warning: 'bg-warning/15 text-warning', info: 'bg-info/15 text-info', danger: 'bg-danger/10 text-danger',
};

/** A big number tile that counts up as it appears. */
export function StatTile({ label, value, format, sub, icon, tone = 'brand', delay = 0, href }: {
  label: string; value: number; format?: (n: number) => string; sub?: ReactNode; icon: keyof typeof Icon; tone?: Tone; delay?: number; href?: string;
}) {
  const n = useCountUp(value);
  const body = (
    <div className="mc-rise mc-lift h-full rounded-2xl border border-line bg-card p-4 md:p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-medium text-muted">{label}</p>
        <span className={cx('grid size-9 shrink-0 place-items-center rounded-xl', TONE[tone])}><Svg>{Icon[icon]}</Svg></span>
      </div>
      <p className="tabular mt-2 font-[family-name:var(--font-display)] text-3xl font-semibold md:text-[34px]">{format ? format(n) : Math.round(n)}</p>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
    </div>
  );
  return href ? <Link href={href} className="block h-full">{body}</Link> : body;
}

/** Bookings per day, Monday first; today is the solid bar with its number above it. */
export function WeekChart({ week, href }: { week: { day: string; bookings: number }[]; href?: string }) {
  const { t, lang } = useI18n();
  const [today, setToday] = useState('');
  useEffect(() => { const d = new Date(); setToday(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); }, []);
  const max = Math.max(1, ...week.map((w) => w.bookings));
  const total = week.reduce((n, w) => n + w.bookings, 0);
  const label = (day: string, style: 'short' | 'long') => new Date(`${day}T12:00:00`).toLocaleDateString(locale(lang), { weekday: style });
  const busiest = total ? week.reduce((a, b) => (b.bookings > a.bookings ? b : a)) : null;
  return (
    <section className="mc-rise rounded-2xl border border-line bg-card p-5" style={{ animationDelay: '240ms' }}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-[15px] font-semibold">{t('bookingsThisWeek')}</h2>
          <p className="mt-0.5 text-xs text-muted">{fill(t('bookingsTotal'), { n: total })}{busiest ? ` · ${fill(t('busiestDay'), { day: label(busiest.day, 'long') })}` : ''}</p>
        </div>
        {href && <Link href={href} className="text-sm font-medium text-brand hover:underline">{t('openCalendar')} →</Link>}
      </header>
      {!total ? <p className="mt-6 rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">{t('noBookingsWeek')}</p> : (
        <div className="mt-5 grid h-44 grid-cols-7 items-end gap-2 sm:gap-3" role="img" aria-label={`${t('bookingsThisWeek')}: ${week.map((w) => `${label(w.day, 'long')} ${w.bookings}`).join(', ')}`}>
          {week.map((w, i) => {
            const isToday = w.day === today; const past = today && w.day < today;
            return (
              <div key={w.day} className="flex h-full flex-col items-center justify-end gap-1.5">
                <span className={cx('tabular rounded-full px-1.5 text-[11px] font-semibold', isToday ? 'bg-brand text-white' : 'text-muted')}>{w.bookings}</span>
                <div className="flex w-full max-w-11 flex-1 items-end">
                  <div className={cx('mc-grow w-full rounded-xl', isToday ? 'bg-brand' : past ? 'bg-brand-2/45' : 'bg-brand-2/20')}
                    style={{ height: `${Math.max(6, (w.bookings / max) * 100)}%`, animationDelay: `${300 + i * 60}ms` }} />
                </div>
                <span className={cx('text-[11px]', isToday ? 'font-semibold text-brand' : 'text-muted')}>{label(w.day, 'short')}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

type Member = { membership_id: string; full_name: string; title?: string | null; hours: string | null; appointments: number; with_patient: boolean; in_today: boolean };

/** The doctors of the workspace: who works today, who is with a patient now, who is off. */
export function TeamToday({ team, href }: { team: Member[]; href?: string }) {
  const { t } = useI18n();
  const order = (m: Member) => (m.with_patient ? 0 : m.in_today ? 1 : 2);
  const list = [...team].sort((a, b) => order(a) - order(b));
  const inCount = team.filter((m) => m.in_today || m.with_patient).length;
  return (
    <section className="mc-rise rounded-2xl border border-line bg-card p-5" style={{ animationDelay: '320ms' }}>
      <header className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-[15px] font-semibold">{t('teamToday')}</h2>
          <p className="mt-0.5 text-xs text-muted">{inCount} / {team.length} · {t('inToday').toLowerCase()}</p>
        </div>
        {href && <Link href={href} className="text-muted hover:text-brand" aria-label={t('team')}><Svg>{Icon.users}</Svg></Link>}
      </header>
      {!team.length ? <p className="mt-6 rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">{t('noDoctors')}</p> : (
        <ul className="-mx-1 mt-4 flex snap-x gap-3 overflow-x-auto px-1 pb-1 lg:grid lg:grid-cols-3 lg:overflow-visible">
          {list.map((m) => {
            const state = m.with_patient ? 'withPatient' : m.in_today ? 'inToday' : 'offToday';
            const dot = m.with_patient ? 'bg-warning' : m.in_today ? 'bg-success' : 'bg-muted/50';
            return (
              <li key={m.membership_id} className={cx('w-24 shrink-0 snap-start text-center lg:w-auto', state === 'offToday' && 'opacity-60')}>
                <span className="relative mx-auto block size-14">
                  <span className="grid size-14 place-items-center rounded-full text-base font-semibold text-white ring-4 ring-surface" style={{ background: avatarColour(m.membership_id) }}>{initials(m.full_name)}</span>
                  <span className={cx('absolute bottom-0.5 end-0.5 size-3.5 rounded-full ring-2 ring-card', dot)} aria-hidden />
                </span>
                <p className="mt-2 truncate text-[13px] font-medium" title={m.full_name}>{m.full_name}</p>
                <p className="truncate text-[11px] text-muted">{t(state)}</p>
                {state !== 'offToday' && <p className="tabular truncate text-[11px] text-muted">{m.hours ?? fill(t('apptsShort'), { n: m.appointments })}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Income tile text: amount, and the change against the same days last week. */
export function incomeSub(income: { this_week: number; last_week_same_days: number }, t: (k: string) => string) {
  const { this_week: a, last_week_same_days: b } = income;
  if (!b) return null;
  const pct = Math.round(((a - b) / b) * 100);
  if (!pct) return t('sameAsLastWeek');
  return <span><span className={cx('font-semibold', pct > 0 ? 'text-success' : 'text-danger')}>{pct > 0 ? '▲' : '▼'} {Math.abs(pct)}%</span> {t('vsLastWeek')}</span>;
}
/** Whole dollars, as on the finance pages but without cents (a tile is read at a glance). */
export const money = (n: number, lang: string) => `${Math.round(n).toLocaleString(locale(lang))} $`;
export const nextLine = (next: any, lang: string) => (next ? `${fmtTime(next.starts_at, lang)} · ${next.patient_name ?? ''}` : null);
