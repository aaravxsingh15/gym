import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { Button, Card, Field, inputCls, toast } from '../components/ui';
import { Logo } from '../components/bits';
import { PlanEditor, type PlanDraft, toPlan, validatePlans } from '../components/PlanEditor';
import { db, saveSettings } from '../lib/db';
import { normalizeMobile } from '../lib/phone';
import { isUpiId } from '../lib/upi';
import { parseBackup, restoreBackup } from '../lib/backup';

const START: [string, string][] = [['Monthly', '30'], ['Quarterly', '90'], ['Half-yearly', '180'], ['Yearly', '365']];

export default function Setup() {
  const [f, setF] = useState({ gymName: '', ownerName: '', phone: '', address: '', upiId: '', upiName: '' });
  const [plans, setPlans] = useState<PlanDraft[]>(START.map(([name, days]) => ({ id: crypto.randomUUID(), name, days, price: '', active: true, createdAt: Date.now() })));
  const [err, setErr] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function save() {
    const phone = normalizeMobile(f.phone);
    if (!f.gymName.trim()) return setErr('Enter your gym name.');
    if (!phone) return setErr('Enter a valid 10-digit Indian mobile number for the gym.');
    if (f.upiId && !isUpiId(f.upiId)) return setErr('That UPI ID doesn\'t look right. It should look like name@bank.');
    const pe = validatePlans(plans); if (pe) return setErr(pe);
    await db.transaction('rw', [db.settings, db.plans], async () => {
      await db.plans.bulkPut(plans.map(toPlan));
      await saveSettings({ setupDone: true, gymName: f.gymName.trim(), ownerName: f.ownerName.trim(), phone, address: f.address.trim(), upiId: f.upiId.trim(), upiName: (f.upiName || f.gymName).trim() });
    });
  }
  async function restore(fl: File) {
    try { await restoreBackup(parseBackup(await fl.text())); toast('Backup restored'); }
    catch (e) { setErr((e as Error).message); }
  }

  return (
    <main className="safe-top mx-auto max-w-lg px-4 pb-16 pt-8">
      <div className="flex items-center gap-2 text-lg font-bold"><Logo />REPFORM Desk</div>
      <h1 className="mt-6 text-3xl font-black tracking-tight">Set up your gym</h1>
      <p className="mt-2 text-muted">Takes two minutes. Everything is saved on this device. You can change it later in Settings.</p>
      <Card className="mt-6 space-y-4 p-4">
        <Field label="Gym name"><input className={inputCls} value={f.gymName} onChange={set('gymName')} placeholder="Iron Paradise Gym" /></Field>
        <Field label="Owner name (optional)"><input className={inputCls} value={f.ownerName} onChange={set('ownerName')} /></Field>
        <Field label="Gym WhatsApp number" hint="Shown on receipts and member cards."><input className={inputCls} inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="98765 43210" /></Field>
        <Field label="Address (optional)"><input className={inputCls} value={f.address} onChange={set('address')} /></Field>
      </Card>
      <Card className="mt-4 space-y-4 p-4">
        <div><div className="font-semibold">UPI for payments</div><p className="text-sm text-muted">Reminders include a link where members can pay you directly by UPI. Money goes straight to your account.</p></div>
        <Field label="UPI ID (optional)"><input className={inputCls} value={f.upiId} onChange={set('upiId')} placeholder="yourgym@okaxis" autoCapitalize="none" /></Field>
        <Field label="Name shown to payer"><input className={inputCls} value={f.upiName} onChange={set('upiName')} placeholder={f.gymName || 'Gym name'} /></Field>
      </Card>
      <Card className="mt-4 space-y-3 p-4">
        <div><div className="font-semibold">Membership plans</div><p className="text-sm text-muted">Enter your prices. You can still give a discount for any member.</p></div>
        <PlanEditor plans={plans} onChange={setPlans} />
      </Card>
      {err && <p role="alert" className="mt-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">{err}</p>}
      <Button variant="primary" size="lg" className="mt-6 w-full" onClick={() => void save()}>Start using REPFORM Desk</Button>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const fl = e.target.files?.[0]; if (fl) void restore(fl); e.target.value = ''; }} />
      <Button variant="ghost" className="mt-2 w-full" onClick={() => file.current?.click()}><Upload size={16} />Restore from a backup file</Button>
    </main>
  );
}
