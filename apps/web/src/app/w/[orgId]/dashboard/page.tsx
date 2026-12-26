'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card, Empty, fmtDate, fmtTime } from '@/components/ui';
import { DashboardHero, HeroButton, StatTile, TeamToday, WeekChart, fill, incomeSub, money, nextLine } from '@/components/DashboardHome';
import { AppointmentDialog } from '@/components/AppointmentDialog';
import { ApptActions } from '@/components/ApptActions';
import { AppointmentRequests } from '@/components/PortalStaff';
import { get, post } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLiveReload, useWorkspace } from '@/lib/workspace';
import { ActivityFeed, Checkout } from '@/components/FrontDesk';

type Row = { patient_id: string; full_name: string; due: string; overdue?: boolean; [k: string]: any };
/** Specialty pack follow-up lists from the dashboard summary, shown when the doctor's specialty dashboard lists the widget. */
const FOLLOWUPS: { key: string; title: string; detail: (r: Row, t: (k: string) => string) => string }[] = [
  { key: 'bp_followups', title: 'bpFollowups', detail: (r) => `${r.systolic}/${r.diastolic ?? '–'} mmHg` },
  { key: 'inr_due', title: 'inrDue', detail: (r) => `INR ${r.inr}` },
  { key: 'device_checks', title: 'deviceChecks', detail: (r) => String(r.type ?? '').replace(/_/g, ' ') },
  { key: 'diabetes_recalls', title: 'diabetesRecalls', detail: (r) => (r.items ?? []).join(', ') },
  { key: 'prenatal_followups', title: 'prenatalFollowups', detail: (r, t) => [`${t('week')} ${r.week}`, ...(r.items ?? [])].join(' · ') },
  { key: 'pap_recalls', title: 'papRecalls', detail: () => '' },
];

function FollowupCard({ title, rows, orgId, detail }: { title: string; rows: Row[]; orgId: string; detail: (r: Row) => string }) {
  const { t, lang } = useI18n();
  return <Card soft title={title}>
    {!rows.length ? <Empty>{t('none')}</Empty> : <ul className="space-y-2 text-sm">{rows.map((r, i) => <li key={i} className="flex items-start justify-between gap-3">
      <span className="min-w-0"><Link className="font-medium hover:text-brand" href={`/w/${orgId}/patients/${r.patient_id}`}>{r.full_name}</Link>
        {detail(r) && <span className="block truncate text-xs text-muted">{detail(r)}</span>}</span>
      <span className={`tabular shrink-0 text-xs ${r.overdue ? 'font-semibold text-danger' : 'text-muted'}`}>{fmtDate(r.due, lang)}{r.overdue ? ` · ${t('overdue')}` : ''}</span>
    </li>)}</ul>}
  </Card>;
}

const startOfDay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

export default function Dashboard() {
  const { org, me, orgId, can, feature } = useWorkspace(); const stockOn = can('stock.use') && feature('stock'); const { t, lang, status } = useI18n();
  const [sum, setSum] = useState<any>(null); const [today, setToday] = useState<any[]>([]); const [queue, setQueue] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]); const [ws, setWs] = useState<any>(null); const [dlg, setDlg] = useState<null | 'appt' | 'walk'>(null);
  const isDoctor = !!org.me.doctorMembershipId; const scheduling = can('appointment.manage');
  const [stock, setStock] = useState<any[]>([]);
  const load = useCallback(() => {
    if (stockOn) get('/stock/items').then((x) => setStock(x.filter((i: any) => i.low || i.expired || i.expiring))).catch(() => {});
    get('/dashboard/summary').then(setSum).catch(() => {});
    get('/notifications', null).then((n) => setNotes(n.slice(0, 8))).catch(() => {});
    if (scheduling) {
      const s = startOfDay(); const e = new Date(s.getTime() + 86400e3);
      get(`/appointments?from=${s.toISOString()}&to=${e.toISOString()}`).then(setToday).catch(() => {});
      get('/waiting-room').then(setQueue).catch(() => {});
    }
  }, [scheduling, stockOn]);
  useLiveReload(load);
  useEffect(() => { if (org.me.actingDoctors.length) get('/specialty/workspace').then(setWs).catch(() => {}); }, [org]);
  const widgets: string[] = ws?.widgets ?? [];
  const hello = me.user.full_name;
  const readAll = async () => { await post('/notifications/read-all'); load(); };

  return (
    <>
      <DashboardHero name={hello} sub={ws ? `${ws.specialty.names?.[lang] ?? ws.specialty.name} · ${org.organization.name}` : org.organization.name}
        done={sum?.completed_today ?? 0} total={sum?.patients_today ?? 0} waiting={sum?.waiting ?? 0}
        actions={scheduling && <><HeroButton onClick={() => setDlg('walk')}>{t('walkIn')}</HeroButton><HeroButton solid onClick={() => setDlg('appt')}>{t('newAppointment')}</HeroButton></>} />
      {sum && <div className="mt-5 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <StatTile icon="calendar" label={t('todaysAppointmentsTile')} value={sum.patients_today} delay={60}
          sub={fill(t('completedOf'), { done: sum.completed_today, total: sum.patients_today })} href={scheduling ? `/w/${orgId}/calendar` : undefined} />
        <StatTile icon="clock" tone="accent" label={t('waitingNow')} value={sum.waiting} delay={120}
          sub={nextLine(sum.next_appointment, lang) ? <>{t('nextAppointment')}: <span className="text-ink">{nextLine(sum.next_appointment, lang)}</span></> : null}
          href={scheduling ? `/w/${orgId}/waiting-room` : undefined} />
        <StatTile icon="userX" tone="danger" label={t('noShowsToday')} value={sum.no_shows_today ?? 0} delay={180}
          sub={isDoctor ? `${t('newPatients')}: ${sum.new_patients}` : `${t('pendingConfirmations')}: ${sum.pending_confirmations}`} />
        {sum.income
          ? <StatTile icon="wallet" tone="info" label={t('incomeThisWeek')} value={sum.income.this_week} format={(n) => money(n, lang)} delay={240}
              sub={incomeSub(sum.income, t)} href={can('finance.view') && feature('finance') ? `/w/${orgId}/finance` : undefined} />
          : <StatTile icon="users" tone="info" label={isDoctor ? t('newPatients') : t('pendingConfirmations')} value={isDoctor ? sum.new_patients : sum.pending_confirmations} delay={240} />}
      </div>}
      {sum?.week && <div className="mt-5 grid gap-4 md:gap-6 lg:grid-cols-[1.5fr_1fr]">
        <WeekChart week={sum.week} href={scheduling ? `/w/${orgId}/calendar` : undefined} />
        <TeamToday team={sum.team_today ?? []} href={`/w/${orgId}/settings/team`} />
      </div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          {scheduling && <Card soft title={t('waitingRoom')} actions={<Link href={`/w/${orgId}/waiting-room`} className="text-sm text-brand">→</Link>}>
            {queue.length === 0 ? <Empty>{t('noOneWaiting')}</Empty> : <ul className="divide-y divide-line">{queue.map((q) => (
              <li key={q.appointment_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div><p className="font-medium">{q.patient_name}</p><p className="text-xs text-muted">{fmtTime(q.appointment_time, lang)} · {Math.floor(q.waiting_seconds / 60)} {t('min')} {t('waitingFor')} · {q.doctor_name}</p></div>
                <ApptActions appt={{ id: q.appointment_id, status: q.status }} onDone={load} compact />
              </li>))}</ul>}
          </Card>}
          {org.me.orgWide && can('report.view') && <ActivityFeed />}
          {scheduling && !isDoctor && <Checkout compact />}
          {scheduling && <AppointmentRequests />}
          {scheduling && <Card soft title={t('todaysAppointments')}>
            {today.length === 0 ? <Empty>{t('noAppointments')}</Empty> : <ul className="divide-y divide-line">{today.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="flex items-center gap-3"><span className="tabular w-12 text-sm text-muted">{fmtTime(a.starts_at, lang)}</span>
                  <div><Link href={`/w/${orgId}/patients/${a.patient_id}`} className="font-medium hover:text-brand">{a.patient_name}</Link><p className="text-xs text-muted">{a.service_name ?? ''} {org.me.orgWide ? `· ${a.doctor_name}` : ''}</p></div></div>
                <div className="flex items-center gap-2"><Badge status={a.status}>{status(a.status)}</Badge><ApptActions appt={a} onDone={load} compact /></div>
              </li>))}</ul>}
          </Card>}
        </div>
        <div className="space-y-6">
          <Card soft title={t('quickActions')}><div className="grid grid-cols-2 gap-2">
            {can('patient.register') && <Link href={`/w/${orgId}/patients?new=1`}><Button variant="secondary" className="w-full">{t('addPatient')}</Button></Link>}
            {scheduling && <Button variant="secondary" onClick={() => setDlg('appt')}>{t('newAppointment')}</Button>}
            {can('patient.file.read') && <Link href={`/w/${orgId}/patients`}><Button variant="secondary" className="w-full">{t('patients')}</Button></Link>}
            {scheduling && <Link href={`/w/${orgId}/calendar`}><Button variant="secondary" className="w-full">{t('openCalendar')}</Button></Link>}
          </div>
          {isDoctor && <p className="mt-3 text-xs text-muted">{t('laterReleases')}</p>}</Card>
          {can('patient.history.read') && widgets.includes('vaccinations_due') && <Card soft title={t('vaccinationsDue')}>
            {!sum?.vaccinations_due?.length ? <Empty>{t('none')}</Empty> : <ul className="space-y-1.5 text-sm">{sum.vaccinations_due.map((v: any, i: number) => <li key={i} className="flex justify-between"><Link className="hover:text-brand" href={`/w/${orgId}/patients/${v.patient_id}`}>{v.full_name} · {v.vaccine}</Link><span className="text-muted">{fmtDate(v.due, lang)}</span></li>)}</ul>}
          </Card>}
          {can('patient.history.read') && widgets.includes('pregnancies_due') && <Card soft title={t('deliveriesDue')}>
            {!sum?.pregnancies_due?.length ? <Empty>{t('none')}</Empty> : <ul className="space-y-1.5 text-sm">{sum.pregnancies_due.map((v: any, i: number) => <li key={i} className="flex justify-between"><Link className="hover:text-brand" href={`/w/${orgId}/patients/${v.patient_id}`}>{v.full_name}</Link><span className="text-muted">{fmtDate(v.edd, lang)}</span></li>)}</ul>}
          </Card>}
          {can('patient.history.read') && FOLLOWUPS.filter((f) => widgets.includes(f.key)).map((f) => (
            <FollowupCard key={f.key} title={t(f.title)} rows={sum?.[f.key] ?? []} orgId={orgId} detail={(r) => f.detail(r, t)} />))}
          {stockOn && stock.length > 0 && <Card soft title={t('stockAlerts')} actions={<Link href={`/w/${orgId}/stock`} className="text-sm text-brand">→</Link>}>
            <ul className="space-y-2 text-sm">{stock.slice(0, 6).map((i) => <li key={i.id} className="flex items-center justify-between gap-3">
              <span className="min-w-0">{i.name}<span className="block text-xs text-muted">{[i.low && (i.quantity === 0 ? t('outOfStock') : t('lowStock')), i.expired && t('expired'), i.expiring && t('expiringSoon')].filter(Boolean).join(' · ')}</span></span>
              <span className="tabular shrink-0 text-muted">{i.quantity} {i.unit}</span></li>)}</ul>
          </Card>}
          <Card soft title={t('notifications')} actions={notes.some((n) => !n.read_at) && <button className="text-xs text-brand" onClick={readAll}>✓</button>}>
            <div id="notifications" />
            {notes.length === 0 ? <Empty>{t('none')}</Empty> : <ul className="space-y-2 text-sm">{notes.map((n) => (
              <li key={n.id} className={n.read_at ? 'text-muted' : ''}>{n.kind === 'patient_arrived' ? `● ${t('patientArrived')}` : n.kind === 'whatsapp_message' ? <a className="hover:underline" href={`/w/${n.payload?.organization_id ?? orgId}/messages?c=${n.payload?.conversation_id ?? ''}`}>✉ {t('whatsappMessage')}</a> : n.kind === 'stock_low' ? <Link className="hover:underline" href={`/w/${n.payload?.organization_id ?? orgId}/stock`}>▣ {t('n_stock_low')} · {n.payload?.name}</Link> : n.kind === 'refill_request' ? <Link className="hover:underline" href={`/w/${n.payload?.organization_id ?? orgId}/prescriptions?tab=refills`}>℞ {t('n_refill_request')}</Link>: n.kind.startsWith('appointment_') ? (n.payload?.patient_id ? <Link className="hover:underline" href={`/w/${n.payload?.organization_id ?? orgId}/patients/${n.payload.patient_id}`}>▦ {t(`n_${n.kind}`)}</Link> : `▦ ${t(`n_${n.kind}`)}`) : n.kind} <span className="text-xs text-muted">· {fmtTime(n.created_at, lang)} · {n.organization_name}</span></li>))}</ul>}
          </Card>
        </div>
      </div>
      <AppointmentDialog open={dlg !== null} walkIn={dlg === 'walk'} onClose={() => setDlg(null)} onSaved={load} />
    </>
  );
}
