'use client';
import { useState } from 'react';
import { DEMO_TERMS } from '@medora/shared';
import { Dialog } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

/** The demo's confidentiality and privacy agreement, in the reader's language. */
export function DemoTermsText() {
  const { lang } = useI18n(); const terms = DEMO_TERMS[lang];
  return <div className="space-y-4 text-sm leading-relaxed">
    <p>{terms.intro}</p>
    {terms.sections.map((s) => <section key={s.heading}>
      <h3 className="font-semibold">{s.heading}</h3>
      <ul className="mt-1 list-disc space-y-1 ps-5">{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
    </section>)}
  </div>;
}

/** Opens the agreement again after it was accepted. */
export function DemoTermsLink() {
  const { t, lang } = useI18n(); const [open, setOpen] = useState(false);
  return <>
    <button type="button" onClick={() => setOpen(true)} className="text-xs text-muted underline hover:text-ink">{t('demoGateLink')}</button>
    <Dialog open={open} onClose={() => setOpen(false)} title={DEMO_TERMS[lang].title} wide><DemoTermsText /></Dialog>
  </>;
}
