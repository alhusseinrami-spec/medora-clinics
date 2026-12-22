'use client';
import { useState } from 'react';
import { Badge, Button, Card, Dialog, Empty, ErrorNote, Field, Input, Select, Tabs, cx, fmtDate, fmtTime } from '@/components/ui';
import { Forbidden, PageTitle } from '@/components/Shell';
import { patch, post } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLoad } from '@/lib/hooks';
import { useWorkspace } from '@/lib/workspace';

interface Batch { id: string; lot: string | null; expires_on: string | null; quantity: number; expired: boolean; expiring: boolean }
interface StockItem { id: string; name: string; category: string; unit: string; sku: string | null; supplier: string | null; min_quantity: number; note: string | null;
  quantity: number; low: boolean; expired: boolean; expiring: boolean; batches: Batch[] }
type Kind = 'receive' | 'use' | 'waste' | 'count';
const CATEGORIES = ['consumable', 'medication', 'vaccine', 'instrument', 'office', 'other'];

function StockFlags({ i }: { i: StockItem }) {
  const { t } = useI18n();
  return <span className="inline-flex flex-wrap gap-1">
    {i.low && <Badge status={i.quantity === 0 ? 'rejected' : 'unpaid'}>{i.quantity === 0 ? t('outOfStock') : t('lowStock')}</Badge>}
    {i.expired && <Badge status="rejected">{t('expired')}</Badge>}
    {i.expiring && <Badge status="unpaid">{t('expiringSoon')}</Badge>}
  </span>;
}

/** Clinic supplies: what is available, what runs low or expires, and every delivery, use, write-off and count. */
export default function Stock() {
  const { t, lang } = useI18n(); const { can, feature } = useWorkspace();
  const allowed = can('stock.use') && feature('stock'); const manage = can('stock.manage');
  const { data, error, reload } = useLoad<StockItem[]>(allowed ? '/stock/items' : null);
  const [tab, setTab] = useState('all'); const [q, setQ] = useState('');
  const [form, setForm] = useState<StockItem | 'new' | null>(null); const [move, setMove] = useState<{ item: StockItem; kind: Kind } | null>(null); const [openId, setOpenId] = useState<string | null>(null);
  if (!can('stock.use')) return <Forbidden />;
  if (!feature('stock')) return <p className="text-muted">{t('featureNotInPlan')}</p>;
  const all = data ?? []; const s = q.trim().toLowerCase();
  const groups: Record<string, StockItem[]> = { all, low: all.filter((i) => i.low), expiry: all.filter((i) => i.expired || i.expiring) };
  const list = groups[tab].filter((i) => !s || [i.name, i.sku, i.supplier].some((x) => x?.toLowerCase().includes(s)));
  const open = all.find((i) => i.id === openId) ?? null;
  return (
    <>
      <PageTitle title={t('stock')} sub={t('stockSub')} actions={manage && <Button onClick={() => setForm('new')}>+ {t('newItem')}</Button>} />
      <ErrorNote error={error} />
      <Tabs tabs={['all', 'low', 'expiry'].map((k) => ({ key: k, label: `${t(`st_${k}`)} (${groups[k].length})` }))} value={tab} onChange={setTab} />
      <Input className="my-4 max-w-md" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchItem')} aria-label={t('searchItem')} />
      {!data ? <p className="text-muted">{t('loading')}</p> : list.length === 0 ? <Empty>{all.length === 0 ? t('noItems') : t('nothingHere')}</Empty> :
        <ul className="divide-y divide-line rounded-[12px] border border-line bg-card">{list.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <button className="min-w-0 flex-1 basis-52 text-start" onClick={() => setOpenId(i.id)}>
              <span className="font-medium hover:text-brand">{i.name}</span> <StockFlags i={i} />
              <span className="block text-xs text-muted">{t(`cat_${i.category}`)}{i.supplier ? ` · ${i.supplier}` : ''}{i.sku ? ` · ${i.sku}` : ''}</span>
            </button>
            <span className={cx('tabular min-w-24 text-end text-sm', i.low && 'font-semibold text-warning')}><bdi>{i.quantity.toLocaleString(lang)}</bdi> {i.unit}</span>
            <span className="flex gap-1.5">
              <Button size="sm" variant="secondary" disabled={i.quantity === 0} onClick={() => setMove({ item: i, kind: 'use' })}>{t('mv_use')}</Button>
              {manage && <Button size="sm" variant="secondary" onClick={() => setMove({ item: i, kind: 'receive' })}>{t('mv_receive')}</Button>}
            </span>
          </li>))}</ul>}
      {form && <ItemDialog item={form === 'new' ? null : form} onClose={() => setForm(null)} onDone={() => { setForm(null); reload(); }} />}
      {open && !form && !move && <Details item={open} manage={manage} onClose={() => setOpenId(null)} onEdit={() => setForm(open)} onMove={(kind) => setMove({ item: open, kind })} onArchived={() => { setOpenId(null); reload(); }} />}
      {move && <MoveDialog {...move} onClose={() => setMove(null)} onDone={() => { setMove(null); reload(); }} />}
    </>
  );
}

function ItemDialog({ item, onClose, onDone }: { item: StockItem | null; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n(); const [err, setErr] = useState<unknown>(null); const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: item?.name ?? '', category: item?.category ?? 'consumable', unit: item?.unit ?? '', sku: item?.sku ?? '', supplier: item?.supplier ?? '', minQuantity: String(item?.min_quantity ?? 0), note: item?.note ?? '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    const body = { ...f, sku: f.sku.trim() || null, supplier: f.supplier.trim() || null, note: f.note.trim() || null, minQuantity: Number(f.minQuantity || 0) };
    try { await (item ? patch(`/stock/items/${item.id}`, body) : post('/stock/items', body)); onDone(); } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  return <Dialog open onClose={onClose} title={item ? t('editItem') : t('newItem')}>
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      <Field label={t('itemName')} className="sm:col-span-2"><Input required maxLength={160} value={f.name} onChange={set('name')} /></Field>
      <Field label={t('stockCategory')}><Select value={f.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat_${c}`)}</option>)}</Select></Field>
      <Field label={t('unit')}><Input required maxLength={30} placeholder={t('unitHint')} value={f.unit} onChange={set('unit')} /></Field>
      <Field label={t('minQuantity')} hint={t('minQuantityHint')}><Input type="number" min={0} step="0.01" value={f.minQuantity} onChange={set('minQuantity')} /></Field>
      <Field label={t('sku')}><Input maxLength={60} value={f.sku} onChange={set('sku')} /></Field>
      <Field label={t('supplier')}><Input maxLength={160} value={f.supplier} onChange={set('supplier')} /></Field>
      <Field label={t('notes')}><Input maxLength={500} value={f.note} onChange={set('note')} /></Field>
      <div className="sm:col-span-2"><ErrorNote error={err} /></div>
      <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="secondary" onClick={onClose}>{t('cancel')}</Button><Button busy={busy}>{t('save')}</Button></div>
    </form>
  </Dialog>;
}

function MoveDialog({ item, kind, onClose, onDone }: { item: StockItem; kind: Kind; onClose: () => void; onDone: () => void }) {
  const { t, lang } = useI18n(); const [err, setErr] = useState<unknown>(null); const [busy, setBusy] = useState(false);
  // Expired batches cannot be used; they can be written off or counted.
  const choices = item.batches.filter((b) => kind !== 'use' || !b.expired);
  const [f, setF] = useState({ quantity: '', batchId: (kind === 'count' ? choices[0] : kind === 'waste' ? choices.find((b) => b.expired) : undefined)?.id ?? '', lot: '', expiresOn: '', unitCost: '', note: '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    const extra = kind === 'receive' ? { lot: f.lot.trim() || null, expiresOn: f.expiresOn || null, unitCost: f.unitCost === '' ? null : Number(f.unitCost) } : { batchId: f.batchId || null };
    try { await post(`/stock/items/${item.id}/movements`, { kind, quantity: Number(f.quantity), note: f.note.trim() || null, ...extra }); onDone(); } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  return <Dialog open onClose={onClose} title={`${t(`do_${kind}`)} · ${item.name}`}>
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      <Field label={`${kind === 'count' ? t('countedQuantity') : t('quantity')} (${item.unit})`}><Input autoFocus required type="number" min={kind === 'count' ? 0 : 0.01} step="0.01" inputMode="decimal" value={f.quantity} onChange={set('quantity')} /></Field>
      {kind === 'receive' ? <>
        <Field label={t('unitCost')}><Input type="number" min={0} step="0.01" value={f.unitCost} onChange={set('unitCost')} /></Field>
        <Field label={t('lot')}><Input maxLength={60} value={f.lot} onChange={set('lot')} /></Field>
        <Field label={t('expiresOn')}><Input type="date" value={f.expiresOn} onChange={set('expiresOn')} /></Field>
      </> : <Field label={t('batch')}><Select value={f.batchId} onChange={set('batchId')}>
        {kind !== 'count' && <option value="">{t('autoBatch')}</option>}
        {choices.map((b) => <option key={b.id} value={b.id}>{b.lot ?? t('noLot')} · {b.expires_on ? fmtDate(b.expires_on, lang) : t('noExpiry')} · {b.quantity}</option>)}</Select></Field>}
      <Field label={t('notes')} className="sm:col-span-2"><Input maxLength={300} value={f.note} onChange={set('note')} /></Field>
      <div className="sm:col-span-2"><ErrorNote error={err} /></div>
      <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="secondary" onClick={onClose}>{t('cancel')}</Button><Button busy={busy}>{t('save')}</Button></div>
    </form>
  </Dialog>;
}

function Details({ item, manage, onClose, onEdit, onMove, onArchived }: { item: StockItem; manage: boolean; onClose: () => void; onEdit: () => void; onMove: (k: Kind) => void; onArchived: () => void }) {
  const { t, lang } = useI18n(); const [err, setErr] = useState<unknown>(null);
  const { data } = useLoad<any[]>(`/stock/items/${item.id}/movements`);
  const archive = async () => { if (!confirm(t('archiveConfirm'))) return; try { await patch(`/stock/items/${item.id}`, { archived: true }); onArchived(); } catch (e) { setErr(e); } };
  return <Dialog open wide onClose={onClose} title={item.name}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-lg font-semibold">{t('available')}: <span className="tabular">{item.quantity}</span> {item.unit} <StockFlags i={item} /></p>
      {manage && <span className="flex flex-wrap gap-1.5"><Button size="sm" variant="secondary" onClick={onEdit}>{t('edit')}</Button>
        {item.batches.length === 0 ? <Button size="sm" variant="ghost" onClick={archive}>{t('archiveItem')}</Button>
          : <><Button size="sm" variant="secondary" onClick={() => onMove('count')}>{t('do_count')}</Button><Button size="sm" variant="secondary" onClick={() => onMove('waste')}>{t('do_waste')}</Button></>}</span>}
    </div>
    {item.note && <p className="mt-2 text-sm text-muted">{item.note}</p>}
    <ErrorNote error={err} />
    {item.batches.length > 0 && <Card title={t('batches')} className="mt-4"><ul className="space-y-1.5 text-sm">{item.batches.map((b) => <li key={b.id} className="flex justify-between gap-3">
      <span>{b.lot ?? t('noLot')} · <span className={cx(b.expired ? 'font-semibold text-danger' : b.expiring ? 'text-warning' : 'text-muted')}>{b.expires_on ? `${fmtDate(b.expires_on, lang)}${b.expired ? ` · ${t('expired')}` : ''}` : t('noExpiry')}</span></span>
      <span className="tabular">{b.quantity} {item.unit}</span></li>)}</ul></Card>}
    <Card title={t('movements')} className="mt-4">{!data ? <p className="text-sm text-muted">{t('loading')}</p> : data.length === 0 ? <p className="text-sm text-muted">{t('noMovements')}</p> :
      <ul className="max-h-72 divide-y divide-line overflow-y-auto text-sm">{data.map((m) => <li key={m.id} className="flex justify-between gap-3 py-1.5">
        <span className="min-w-0">{t(`mv_${m.kind}`)}{m.lot ? ` · ${m.lot}` : ''}{m.unit_cost != null ? ` · ${m.unit_cost} $` : ''}{m.note ? ` · ${m.note}` : ''}<span className="block text-xs text-muted">{fmtDate(m.created_at, lang)} {fmtTime(m.created_at, lang)} · {m.recorded_by}</span></span>
        <span dir="ltr" className={cx('tabular shrink-0', m.quantity < 0 ? 'text-danger' : 'text-success')}>{m.quantity > 0 ? '+' : ''}{m.quantity}</span></li>)}</ul>}</Card>
  </Dialog>;
}
