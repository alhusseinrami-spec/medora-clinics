'use client';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { DEMO_TERMS } from '@medora/shared';
import { Button, ErrorNote, Field, Input, Logo } from '@/components/ui';
import { post } from '@/lib/api';
import { useI18n, type Lang } from '@/lib/i18n';
import { useDemo } from './Demo';
import { DemoTermsText } from './DemoTerms';

const LANGS: [Lang, string][] = [['en', 'English'], ['fr', 'Français'], ['ar', 'العربية']];

/**
 * On the public demo server, covers every page until the visitor accepts the agreement. The page behind is inert, and the
 * API refuses its calls anyway (apps/api/src/demo/agreement.ts). Elsewhere it renders the page as is.
 */
export function DemoGate({ children }: { children: ReactNode }) {
  const demo = useDemo(); const closed = Boolean(demo && !demo.agreed);
  return <>
    <div className="contents" inert={closed}>{children}</div>
    {closed && <Agreement version={demo!.termsVersion!} />}
  </>;
}

function Agreement({ version }: { version: string }) {
  const { t, lang, setLang } = useI18n();
  const [name, setName] = useState(''); const [clinic, setClinic] = useState(''); const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<unknown>(null);
  useEffect(() => { const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = prev; }; }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    // A full page load, so every screen starts again with access.
    try { await post('/demo/agree', { name, clinic, language: lang, version, agree }); window.location.reload(); } catch (x) { setErr(x); setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/50 backdrop-blur-md print:hidden">
      <div className="flex min-h-full items-center justify-center p-3 sm:p-6">
        <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="demo-gate-title" className="w-full max-w-2xl rounded-[14px] border border-line bg-card p-4 shadow-xl sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Logo size={30} />
            <div className="flex gap-1" role="group" aria-label={t('language')}>{LANGS.map(([l, label]) => (
              <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLang(l)}
                className={`rounded-md px-2 py-1 text-sm ${lang === l ? 'bg-brand-soft font-semibold text-brand' : 'text-muted hover:text-ink'}`}>{label}</button>))}</div>
          </div>
          <h2 id="demo-gate-title" className="mt-4 font-[family-name:var(--font-display)] text-xl font-semibold">{t('demoGateTitle')}</h2>
          <p className="mt-1 text-sm text-muted">{t('demoGateHint')}</p>
          <div key={lang} tabIndex={0} role="region" aria-label={DEMO_TERMS[lang].title} className="mt-3 h-[36dvh] min-h-40 overflow-y-auto overscroll-contain rounded-[10px] border border-line bg-surface p-4">
            <p className="mb-3 font-semibold">{DEMO_TERMS[lang].title}</p>
            <DemoTermsText />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label={t('demoGateName')}><Input required minLength={2} maxLength={120} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label={t('demoGateClinic')}><Input maxLength={160} autoComplete="organization" value={clinic} onChange={(e) => setClinic(e.target.value)} /></Field>
          </div>
          <label className="mt-4 flex items-start gap-3 text-sm">
            <input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--brand)]" />
            <span>{t('demoGateCheck')}</span>
          </label>
          <div className="mt-3 empty:hidden"><ErrorNote error={err} /></div>
          <Button className="mt-4 w-full" busy={busy} disabled={!agree || name.trim().length < 2}>{t('demoGateAgree')}</Button>
        </form>
      </div>
    </div>
  );
}
