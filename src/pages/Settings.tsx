import { useEffect, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { Button, Card, Confirm, Field, Header, Page, Section, inputCls, toast } from '../components/ui';
import { PlanEditor, type PlanDraft, toPlan, validatePlans } from '../components/PlanEditor';
import type { GymData } from '../lib/hooks';
import { db, DEFAULT_SETTINGS, saveSettings } from '../lib/db';
import { normalizeMobile } from '../lib/phone';
import { isUpiId } from '../lib/upi';
import { deleteAllData, downloadBackup, parseBackup, restoreBackup, type BackupFile } from '../lib/backup';
import type { Settings as S } from '../lib/types';

const TPL: [keyof S, string, string][] = [
  ['tplExpiring', 'Expiring soon', '{name} {gym} {date} {days} {pay}'],
  ['tplExpired', 'Expired', '{name} {gym} {date} {pay}'],
  ['tplDue', 'Payment pending', '{name} {gym} {amount} {date} {pay}'],
  ['tplAbsent', 'Not coming', '{name} {gym} {absent} {date}'],
  ['tplReceipt', 'Receipt', '{name} {gym} {paid} {today} {date} {amount}'],
  ['tplLead', 'Enquiry follow-up', '{name} {gym}'],
];

export default function Settings({ d }: { d: GymData }) {
  const s = d.settings;
  const [f, setF] = useState({ gymName: s.gymName, ownerName: s.ownerName, phone: s.phone, address: s.address, upiId: s.upiId, upiName: s.upiName, absentDays: String(s.absentDays) });
  const [tpl, setTpl] = useState(Object.fromEntries(TPL.map(([k]) => [k, s[k] as string])) as Record<string, string>);
  const [plans, setPlans] = useState<PlanDraft[]>(d.plans.map((p) => ({ ...p, days: String(p.days), price: String(p.price) })));
  const [msg, setMsg] = useState('');
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [wipe, setWipe] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { if (location.hash === '#backup') document.getElementById('backup')?.scrollIntoView(); }, []);

  async function saveGym() {
    const phone = normalizeMobile(f.phone);
    if (!f.gymName.trim()) return setMsg('Gym name is required.');
    if (!phone) return setMsg('Enter a valid 10-digit mobile.');
    if (f.upiId && !isUpiId(f.upiId)) return setMsg('UPI ID should look like name@bank.');
    const ad = Number(f.absentDays); if (!Number.isInteger(ad) || ad < 3 || ad > 60) return setMsg('"Not coming" days must be 3–60.');
    await saveSettings({ gymName: f.gymName.trim(), ownerName: f.ownerName.trim(), phone, address: f.address.trim(), upiId: f.upiId.trim(), upiName: f.upiName.trim() || f.gymName.trim(), absentDays: ad });
    setMsg(''); toast('Saved');
  }
  async function savePlans() {
    // Removing a plan that members use would orphan them, so it is deactivated instead.
    const used = new Set(d.members.map((m) => m.planId));
    const kept = new Set(plans.map((p) => p.id));
    const removed = d.plans.filter((p) => !kept.has(p.id));
    const next = [...plans, ...removed.filter((p) => used.has(p.id)).map((p) => ({ ...p, days: String(p.days), price: String(p.price), active: false }))];
    const e = validatePlans(next); if (e) return setMsg(e);
    await db.transaction('rw', db.plans, async () => { await db.plans.clear(); await db.plans.bulkPut(next.map(toPlan)); });
    setPlans(next); setMsg(""); toast("Plans saved");
  }

  return (
    <>
      <Header title="Settings" back="/more" />
      <Page>
        {msg && <p role="alert" className="mb-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">{msg}</p>}
        <Section title="Gym">
          <Card className="space-y-3 p-4">
            <Field label="Gym name"><input className={inputCls} value={f.gymName} onChange={(e) => setF({ ...f, gymName: e.target.value })} /></Field>
            <Field label="Owner name"><input className={inputCls} value={f.ownerName} onChange={(e) => setF({ ...f, ownerName: e.target.value })} /></Field>
            <Field label="Gym WhatsApp number"><input className={inputCls} inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <Field label="Address"><input className={inputCls} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
            <Field label="UPI ID" hint="Members pay this UPI ID from reminder links. Leave empty to send reminders without a pay link."><input className={inputCls} autoCapitalize="none" value={f.upiId} onChange={(e) => setF({ ...f, upiId: e.target.value })} /></Field>
            <Field label="Name shown to payer"><input className={inputCls} value={f.upiName} onChange={(e) => setF({ ...f, upiName: e.target.value })} /></Field>
            <Field label={'"Not coming" after (days)'}><input className={inputCls} inputMode="numeric" value={f.absentDays} onChange={(e) => setF({ ...f, absentDays: e.target.value.replace(/\D/g, '') })} /></Field>
            <Button variant="primary" onClick={() => void saveGym()}>Save gym details</Button>
          </Card>
        </Section>
        <Section title="Plans">
          <Card className="space-y-3 p-4"><PlanEditor plans={plans.filter((p) => p.active)} onChange={(p) => setPlans([...p, ...plans.filter((x) => !x.active)])} /><Button variant="primary" onClick={() => void savePlans()}>Save plans</Button><p className="text-xs text-muted">Price changes apply to new joins and renewals, not to past payments.</p></Card>
        </Section>
        <Section title="WhatsApp messages">
          <Card className="space-y-4 p-4">
            {TPL.map(([k, label, vars]) => (
              <Field key={k} label={label} hint={`Placeholders: ${vars}`}><textarea className={inputCls + ' h-24 py-2'} value={tpl[k]} onChange={(e) => setTpl({ ...tpl, [k]: e.target.value })} /></Field>
            ))}
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => void saveSettings(tpl as Partial<S>).then(() => toast('Messages saved'))}>Save messages</Button>
              <Button onClick={() => setTpl(Object.fromEntries(TPL.map(([k]) => [k, DEFAULT_SETTINGS[k] as string])))}>Reset to default</Button>
            </div>
          </Card>
        </Section>
        <Section title="Backup">
          <Card id="backup" className="space-y-3 p-4">
            <p className="text-sm text-muted">All data is stored only on this device. If the phone is lost, reset or the browser data is cleared, it's gone. Download a backup at least once a week and keep it in Google Drive or email it to yourself.</p>
            <p className="text-sm">{s.lastBackupAt ? `Last backup: ${new Date(s.lastBackupAt).toLocaleString('en-IN')}` : 'No backup downloaded yet.'}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button variant="primary" onClick={() => void downloadBackup().then(() => toast('Backup downloaded'))}><Download size={16} />Download backup</Button>
              <Button onClick={() => file.current?.click()}><Upload size={16} />Restore backup</Button>
            </div>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => { const fl = e.target.files?.[0]; e.target.value = ''; if (!fl) return; try { setPending(parseBackup(await fl.text())); } catch (er) { setMsg((er as Error).message); } }} />
          </Card>
        </Section>
        <Section title="Danger zone">
          <Button variant="danger" className="w-full" onClick={() => setWipe(true)}>Delete all data on this device</Button>
        </Section>
      </Page>
      <Confirm open={!!pending} danger title="Replace all data?" body={pending ? `The backup from ${new Date(pending.exportedAt).toLocaleString('en-IN')} has ${pending.data.members.length} members and ${pending.data.payments.length} payments. Everything currently on this device will be replaced.` : ''} confirmLabel="Restore" onClose={() => setPending(null)} onConfirm={() => { if (pending) void restoreBackup(pending).then(() => { toast('Backup restored'); location.assign('/'); }); }} />
      <Confirm open={wipe} danger title="Delete everything?" body="All members, payments, check-ins, enquiries and settings on this device will be erased. Download a backup first if you might need it." confirmLabel="Delete everything" onClose={() => setWipe(false)} onConfirm={() => void deleteAllData().then(() => location.assign('/'))} />
    </>
  );
}
