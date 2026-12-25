import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarPlus, IdCard, IndianRupee, Pencil, Trash2 } from 'lucide-react';
import { Button, Card, Confirm, Field, Header, IconButton, Page, Section, Sheet, Stat, inputCls, toast } from '../components/ui';
import { CallButton, StatusPill, WaButton } from '../components/bits';
import { PayFields } from '../components/PayFields';
import type { GymData } from '../lib/hooks';
import { db } from '../lib/db';
import { fmtDate, fmtDateShort, fmtTime, localDate } from '../lib/dates';
import { inr, parseAmount } from '../lib/money';
import { addCharge, daysLeft, daysLeftLabel, deleteMember, periodEnd, recordPayment, renewMember, renewalStart, statusOf } from '../lib/membership';
import { fmtMobile } from '../lib/phone';
import { payLinkFor, receiptText } from '../lib/messages';
import { fillTemplate } from '../lib/reminders';
import type { PayMode } from '../lib/types';

export default function MemberDetail({ d }: { d: GymData }) {
  const { id = '' } = useParams();
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const m = d.byId.get(id);
  const [sheet, setSheet] = useState<'renew' | 'collect' | 'charge' | null>(null);
  const [receipt, setReceipt] = useState<{ paid: number } | null>(sp.get('welcome') ? { paid: 0 } : null);
  const [del, setDel] = useState(false);
  const [delPay, setDelPay] = useState<string | null>(null);
  const checkins = useLiveQuery(() => db.checkins.where('memberId').equals(id).reverse().sortBy('at'), [id]) ?? [];
  const history = useMemo(() => [
    ...d.charges.filter((c) => c.memberId === id).map((c) => ({ id: c.id, t: c.createdAt, date: c.date, kind: 'charge' as const, amount: c.amount, label: c.note || c.kind, sub: c.periodStart && c.periodEnd ? `${fmtDateShort(c.periodStart)} – ${fmtDate(c.periodEnd)}` : '' })),
    ...d.payments.filter((p) => p.memberId === id).map((p) => ({ id: p.id, t: p.createdAt, date: p.date, kind: 'payment' as const, amount: p.amount, label: `Paid · ${p.mode.toUpperCase()}`, sub: p.note ?? '' })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.t - a.t), [d.charges, d.payments, id]);

  if (!m) return <><Header title="Member" back="/members" /><Page><p className="text-muted">This member no longer exists.</p></Page></>;
  const due = d.dues.get(m.id) ?? 0;
  const s = statusOf(m);
  const left = daysLeft(m);
  const plan = d.plans.find((p) => p.id === m.planId);
  const pay = payLinkFor(d.settings, due, `${m.code} ${m.name}`.slice(0, 40));
  const chatText = fillTemplate(due > 0 ? d.settings.tplDue : s === 'expired' ? d.settings.tplExpired : d.settings.tplExpiring, {
    name: m.name.split(' ')[0], gym: d.settings.gymName, date: fmtDate(m.endDate), days: daysLeftLabel(left), amount: inr(due), pay: pay ? `\n\nPay by UPI: ${pay}` : '',
  });
  const thisMonth = checkins.filter((c) => c.date.slice(0, 7) === localDate().slice(0, 7)).length;

  return (
    <>
      <Header title={m.name} sub={`${m.code} · ${fmtMobile(m.phone)}`} back="/members" right={<Link to={`/members/${m.id}/edit`} aria-label="Edit member" className="inline-flex h-11 w-11 items-center justify-center rounded-xl hover:bg-elevated"><Pencil size={20} /></Link>} />
      <Page>
        <Card className="p-4">
          <div className="flex items-center justify-between"><StatusPill s={s} /><span className="text-sm text-muted">{plan?.name ?? 'Plan removed'}</span></div>
          <div className="mt-3 text-2xl font-bold">{daysLeftLabel(left)}</div>
          <div className="text-sm text-muted">{fmtDate(m.startDate)} – {fmtDate(m.endDate)}</div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat label="Pending" value={<span className={due > 0 ? 'text-danger' : ''}>{inr(Math.max(0, due))}</span>} sub={due < 0 ? `${inr(-due)} advance` : undefined} />
            <Stat label="Visits (month)" value={thisMonth} />
            <Stat label="Last visit" value={m.lastCheckIn ? fmtDateShort(localDate(m.lastCheckIn)) : '—'} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button variant="primary" onClick={() => setSheet('renew')}><CalendarPlus size={18} />Renew</Button>
            <Button onClick={() => setSheet('collect')}><IndianRupee size={18} />Collect</Button>
          </div>
          <div className="mt-2 flex gap-2">
            <WaButton phone={m.phone} text={chatText} className="flex-1">Message</WaButton>
            <CallButton phone={m.phone} />
            <Link to={`/members/${m.id}/card`} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-elevated px-3 text-sm"><IdCard size={16} />QR card</Link>
          </div>
        </Card>
        {m.notes && <p className="mb-6 mt-3 rounded-xl bg-elevated p-3 text-sm">{m.notes}</p>}

        <Section title="Payments & charges" action={<button type="button" className="text-sm text-accent" onClick={() => setSheet('charge')}>Add charge</button>}>
          <Card className="divide-y divide-line">
            {history.length === 0 && <p className="p-3 text-sm text-muted">No history.</p>}
            {history.map((h) => (
              <div key={h.id} className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium capitalize">{h.label}</div><div className="truncate text-xs text-muted">{h.sub || fmtDate(h.date)}</div></div>
                <div className={`tnum text-sm font-semibold ${h.kind === 'payment' ? 'text-accent' : ''}`}>{h.kind === 'payment' ? '−' : '+'}{inr(h.amount)}</div>
                {h.kind === 'payment' && <IconButton label="Delete payment" className="h-9 w-9" onClick={() => setDelPay(h.id)}><Trash2 size={16} /></IconButton>}
              </div>
            ))}
          </Card>
        </Section>
        <Section title={`Check-ins (${checkins.length})`}>
          {checkins.length === 0 ? <Card className="p-3 text-sm text-muted">No visits yet.</Card> : <Card className="flex flex-wrap gap-2 p-3">{checkins.slice(0, 40).map((c) => <span key={c.id} className="rounded-lg bg-elevated px-2 py-1 text-xs">{fmtDateShort(c.date)} · {fmtTime(c.at)}</span>)}</Card>}
        </Section>
        <Button variant="danger" className="w-full" onClick={() => setDel(true)}><Trash2 size={16} />Delete member</Button>
      </Page>

      {sheet === 'renew' && <RenewSheet open d={d} memberId={m.id} onClose={() => setSheet(null)} onDone={(paid) => setReceipt({ paid })} />}
      {sheet === 'collect' && <CollectSheet open due={due} onClose={() => setSheet(null)} onSave={async (amt, mode, note) => { await recordPayment(m.id, amt, mode, localDate(), note); setReceipt({ paid: amt }); }} />}
      {sheet === 'charge' && <ChargeSheet open onClose={() => setSheet(null)} onSave={(amt, note) => addCharge(m.id, amt, 'other', note)} />}
      <Sheet open={!!receipt} onClose={() => { setReceipt(null); if (sp.get('welcome')) setSp({}, { replace: true }); }} title={sp.get('welcome') ? `${m.name} added` : 'Payment saved'}>
        <p className="text-sm text-muted">Send a receipt on WhatsApp. It opens with the message ready; you press Send.</p>
        <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-elevated p-3 font-sans text-sm">{receiptText(d.settings, m, receipt?.paid ?? 0, due)}</pre>
        <div className="mt-3 flex gap-2">
          <WaButton phone={m.phone} text={receiptText(d.settings, m, receipt?.paid ?? 0, due)} className="h-11 flex-1">Send receipt</WaButton>
          <Link to={`/members/${m.id}/card`} className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-line bg-elevated px-3 text-sm"><IdCard size={16} />QR card</Link>
        </div>
      </Sheet>
      <Confirm open={del} danger title={`Delete ${m.name}?`} body="This removes the member with all payments and check-ins from reports. To keep history, archive them instead (Edit → Archived)." confirmLabel="Delete" onClose={() => setDel(false)} onConfirm={() => { void deleteMember(m.id).then(() => { toast('Member deleted'); nav('/members', { replace: true }); }); }} />
      <Confirm open={!!delPay} danger title="Delete this payment?" body="Use this only to fix a mistake. The amount becomes pending again." confirmLabel="Delete payment" onClose={() => setDelPay(null)} onConfirm={() => { if (delPay) void db.payments.delete(delPay); }} />
    </>
  );
}

function RenewSheet({ open, d, memberId, onClose, onDone }: { open: boolean; d: GymData; memberId: string; onClose: () => void; onDone: (paid: number) => void }) {
  const m = d.byId.get(memberId)!;
  const plans = d.plans.filter((p) => p.active);
  const [planId, setPlanId] = useState(plans.find((p) => p.id === m.planId)?.id ?? plans[0]?.id ?? '');
  const plan = plans.find((p) => p.id === planId);
  const [start, setStart] = useState(renewalStart(m));
  const [price, setPrice] = useState(String(plan?.price ?? ''));
  const [paid, setPaid] = useState(String(plan?.price ?? ''));
  const [mode, setMode] = useState<PayMode>('upi');
  const [err, setErr] = useState('');
  async function save() {
    if (!plan) return setErr('Add a plan in Settings first.');
    const pr = parseAmount(price || '0'), pd = parseAmount(paid || '0');
    if (pr == null || pd == null) return setErr('Amounts must be numbers.');
    const due = Math.max(0, d.dues.get(m.id) ?? 0);
    if (pd > pr + due) return setErr(`Paid is more than this renewal plus old dues (${inr(pr + due)}).`);
    await renewMember(m.id, plan, start, pr, pd, mode);
    toast(`Renewed till ${fmtDate(periodEnd(start, plan.days))}`);
    onClose(); onDone(pd);
  }
  return (
    <Sheet open={open} onClose={onClose} title={`Renew ${m.name}`} footer={<Button variant="primary" className="w-full" onClick={() => void save()}>Renew{plan ? ` till ${fmtDate(periodEnd(start, plan.days))}` : ''}</Button>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">{plans.map((p) => (
          <button key={p.id} type="button" aria-pressed={p.id === planId} onClick={() => { setPlanId(p.id); setPrice(String(p.price)); setPaid(String(p.price)); }} className={`rounded-xl border p-3 text-left ${p.id === planId ? 'border-accent bg-accent/10' : 'border-line bg-elevated'}`}>
            <div className="font-semibold">{p.name}</div><div className="text-xs text-muted">{p.days} days · {inr(p.price)}</div>
          </button>
        ))}</div>
        <Field label="Start date" hint="Defaults to the day after the current membership ends, or today if it has lapsed."><input type="date" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="Price (₹)"><input className={inputCls} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} /></Field>
        <PayFields paid={paid} setPaid={setPaid} mode={mode} setMode={setMode} />
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      </div>
    </Sheet>
  );
}

function CollectSheet({ open, due, onClose, onSave }: { open: boolean; due: number; onClose: () => void; onSave: (amt: number, mode: PayMode, note?: string) => Promise<void> }) {
  const [amt, setAmt] = useState(due > 0 ? String(due) : '');
  const [mode, setMode] = useState<PayMode>('upi');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  async function save() {
    const a = parseAmount(amt);
    if (!a || a <= 0) return setErr('Enter the amount received.');
    await onSave(a, mode, note.trim() || undefined); onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title="Collect payment" footer={<Button variant="primary" className="w-full" onClick={() => void save()}>Save payment</Button>}>
      <div className="space-y-4">
        <p className="text-sm text-muted">{due > 0 ? `${inr(due)} pending.` : 'No dues. A payment now is kept as advance.'} For UPI, save it after you see the money in your UPI app.</p>
        <PayFields paid={amt} setPaid={setAmt} mode={mode} setMode={setMode} label="Amount received (₹)" />
        <Field label="Note (optional)"><input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="UPI ref no., PT fee…" /></Field>
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      </div>
    </Sheet>
  );
}

function ChargeSheet({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (amt: number, note: string) => Promise<void> }) {
  const [amt, setAmt] = useState(''); const [note, setNote] = useState(''); const [err, setErr] = useState('');
  return (
    <Sheet open={open} onClose={onClose} title="Add a charge" footer={<Button variant="primary" className="w-full" onClick={() => { const a = parseAmount(amt); if (!a) return setErr('Enter an amount.'); if (!note.trim()) return setErr('Say what it is for.'); void onSave(a, note.trim()).then(onClose); }}>Add charge</Button>}>
      <div className="space-y-4">
        <p className="text-sm text-muted">For personal training, locker, supplements and so on. It's added to the member's pending amount.</p>
        <Field label="Amount (₹)"><input className={inputCls} inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^\d.]/g, ''))} /></Field>
        <Field label="For"><input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Personal training – Jan" /></Field>
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      </div>
    </Sheet>
  );
}
