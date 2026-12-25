import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { Button, Card, Field, Header, Page, Segmented, Toggle, inputCls, toast } from '../components/ui';
import { PayFields } from '../components/PayFields';
import type { GymData } from '../lib/hooks';
import { db } from '../lib/db';
import { fmtDate, localDate } from '../lib/dates';
import { inr, parseAmount } from '../lib/money';
import { createMember, periodEnd } from '../lib/membership';
import { normalizeMobile } from '../lib/phone';
import type { Member, PayMode } from '../lib/types';

export default function MemberForm({ d }: { d: GymData }) {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const existing = id ? d.byId.get(id) : undefined;
  const lead = d.leads.find((l) => l.id === sp.get('lead'));
  const plans = d.plans.filter((p) => p.active);
  const [name, setName] = useState(existing?.name ?? lead?.name ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? lead?.phone ?? '');
  const [gender, setGender] = useState<NonNullable<Member['gender']> | ''>(existing?.gender ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [planId, setPlanId] = useState(plans[0]?.id ?? '');
  const plan = plans.find((p) => p.id === planId);
  const [start, setStart] = useState(localDate());
  const [price, setPrice] = useState(plan ? String(plan.price) : '');
  const [joining, setJoining] = useState('');
  const [paid, setPaid] = useState(plan ? String(plan.price) : '');
  const [mode, setMode] = useState<PayMode>('upi');
  const [endDate, setEndDate] = useState(existing?.endDate ?? '');
  const [archived, setArchived] = useState(existing?.archived ?? false);
  const [err, setErr] = useState('');
  const total = (parseAmount(price || '0') ?? 0) + (parseAmount(joining || '0') ?? 0);
  const dup = useMemo(() => { const n = normalizeMobile(phone); return n ? d.members.find((m) => m.phone === n && m.id !== id) : undefined; }, [phone, d.members, id]);

  function pickPlan(pid: string) {
    setPlanId(pid);
    const p = plans.find((x) => x.id === pid);
    if (p) { setPrice(String(p.price)); setPaid(String(p.price + (parseAmount(joining || '0') ?? 0))); }
  }

  async function save() {
    const n = normalizeMobile(phone);
    if (!name.trim()) return setErr('Enter the member\'s name.');
    if (!n) return setErr('Enter a valid 10-digit mobile number. Reminders are sent to it on WhatsApp.');
    if (existing) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate)) return setErr('Enter a valid end date.');
      await db.members.update(existing.id, { name: name.trim(), phone: n, gender: gender || undefined, notes: notes.trim(), endDate, archived, updatedAt: Date.now() });
      toast('Saved'); nav(`/members/${existing.id}`, { replace: true }); return;
    }
    if (!plan) return setErr('Add a membership plan in Settings first.');
    const pr = parseAmount(price || '0'); const jf = parseAmount(joining || '0'); const pd = parseAmount(paid || '0');
    if (pr == null || jf == null || pd == null) return setErr('Amounts must be numbers, like 1500 or 1500.50.');
    if (pd > pr + jf) return setErr(`Paid amount is more than the total (${inr(pr + jf)}).`);
    const m = await createMember({ name, phone: n, gender: gender || undefined, notes, plan, startDate: start, price: pr, joiningFee: jf, paid: pd, mode });
    if (lead) await db.leads.update(lead.id, { status: 'joined', memberId: m.id, updatedAt: Date.now() });
    toast(`${m.name} added · ${m.code}`);
    nav(`/members/${m.id}?welcome=1`, { replace: true });
  }

  if (id && !existing) return <><Header title="Member" back /><Page><p className="text-muted">This member no longer exists.</p></Page></>;
  return (
    <>
      <Header title={existing ? 'Edit member' : 'New member'} back />
      <Page className="pb-28">
        <Card className="space-y-4 p-4">
          <Field label="Full name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></Field>
          <Field label="Mobile (WhatsApp)"><input className={inputCls} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" /></Field>
          {dup && <p className="text-sm text-amber-500">{dup.name} ({dup.code}) already uses this number. You can still save, e.g. for family members.</p>}
          <div><span className="mb-1 block text-sm text-muted">Gender (optional)</span><Segmented value={gender} onChange={setGender} options={[{ value: '', label: '—' }, { value: 'm', label: 'Male' }, { value: 'f', label: 'Female' }, { value: 'o', label: 'Other' }]} /></div>
          <Field label="Notes (optional)"><input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Injury, goal, PT client…" /></Field>
        </Card>
        {existing ? (
          <Card className="mt-4 space-y-3 p-4">
            <Field label="Membership end date" hint="Use Renew on the member page for renewals. Change this only to correct a date or extend after a freeze."><input type="date" className={inputCls} value={endDate} onChange={(e) => setEndDate(e.target.value)} /></Field>
            <Toggle checked={archived} onChange={setArchived} label="Archived" desc="Left the gym. Hidden from lists and reminders; history is kept." />
          </Card>
        ) : (
          <Card className="mt-4 space-y-4 p-4">
            <div className="font-semibold">Membership</div>
            {plans.length === 0 ? <p className="text-sm text-danger">No active plans. Add one in Settings.</p> : (
              <div className="grid grid-cols-2 gap-2">{plans.map((p) => (
                <button key={p.id} type="button" aria-pressed={p.id === planId} onClick={() => pickPlan(p.id)} className={`rounded-xl border p-3 text-left ${p.id === planId ? 'border-accent bg-accent/10' : 'border-line bg-elevated'}`}>
                  <div className="font-semibold">{p.name}</div><div className="text-xs text-muted">{p.days} days · {inr(p.price)}</div>
                </button>
              ))}</div>
            )}
            <Field label="Start date" hint={plan ? `Valid till ${fmtDate(periodEnd(start, plan.days))}` : undefined}><input type="date" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Plan price (₹)" hint="Edit for a discount"><input className={inputCls} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} /></Field>
              <Field label="Joining fee (₹)"><input className={inputCls} inputMode="decimal" value={joining} placeholder="0" onChange={(e) => setJoining(e.target.value.replace(/[^\d.]/g, ''))} /></Field>
            </div>
            <PayFields paid={paid} setPaid={setPaid} mode={mode} setMode={setMode} />
            <p className="text-sm text-muted">Total {inr(total)} · {total - (parseAmount(paid || '0') ?? 0) > 0 ? <span className="text-danger">{inr(total - (parseAmount(paid || '0') ?? 0))} will be pending</span> : 'fully paid'}</p>
          </Card>
        )}
        {err && <p role="alert" className="mt-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">{err}</p>}
      </Page>
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 p-3 backdrop-blur"><div className="mx-auto max-w-3xl"><Button variant="primary" size="lg" className="w-full" onClick={() => void save()}>{existing ? 'Save changes' : 'Add member'}</Button></div></div>
    </>
  );
}
