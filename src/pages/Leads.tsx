import { useState } from 'react';
import { Link } from 'react-router';
import { Plus, UserPlus } from 'lucide-react';
import { Button, Card, Chip, Empty, Field, Header, Page, Segmented, Sheet, inputCls, toast } from '../components/ui';
import { CallButton, WaButton } from '../components/bits';
import type { GymData } from '../lib/hooks';
import { db } from '../lib/db';
import { addDays, fmtDateShort, localDate, uid } from '../lib/dates';
import { normalizeMobile, fmtMobile } from '../lib/phone';
import { fillTemplate } from '../lib/reminders';
import type { Lead, LeadStatus } from '../lib/types';

const ST: { value: LeadStatus; label: string }[] = [{ value: 'new', label: 'New' }, { value: 'trial', label: 'Trial' }, { value: 'joined', label: 'Joined' }, { value: 'lost', label: 'Lost' }];
const SOURCES = ['Walk-in', 'Instagram', 'Referral', 'Google', 'Flyer', 'Other'];

export default function Leads({ d }: { d: GymData }) {
  const [f, setF] = useState<LeadStatus | 'open'>('open');
  const [edit, setEdit] = useState<Lead | 'new' | null>(null);
  const list = d.leads.filter((l) => (f === 'open' ? l.status === 'new' || l.status === 'trial' : l.status === f)).sort((a, b) => (a.followUp || '9').localeCompare(b.followUp || '9'));
  const joined = d.leads.filter((l) => l.status === 'joined').length;
  const closed = joined + d.leads.filter((l) => l.status === 'lost').length;
  return (
    <>
      <Header title="Enquiries" back="/more" sub={closed ? `${Math.round((joined / closed) * 100)}% joined (${joined} of ${closed} closed)` : 'Walk-ins and calls'} right={<Button size="sm" variant="primary" onClick={() => setEdit('new')}><Plus size={16} />Add</Button>} />
      <Page>
        <div className="scroll-x -mx-4 mb-3 flex gap-2 px-4">{[{ value: 'open' as const, label: 'Open' }, ...ST].map((s) => <Chip key={s.value} active={f === s.value} onClick={() => setF(s.value)}>{s.label}</Chip>)}</div>
        {list.length === 0 ? <Empty icon={<UserPlus />} title="No enquiries here" body="Log every walk-in and Instagram enquiry with a follow-up date. Due follow-ups appear in Reminders." /> : (
          <Card className="divide-y divide-line">{list.map((l) => (
            <div key={l.id} className="flex items-center gap-2 p-3">
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setEdit(l)}>
                <div className="truncate font-medium">{l.name} <span className="text-xs font-normal text-muted">{l.status}</span></div>
                <div className="truncate text-xs text-muted">{fmtMobile(l.phone)} · {l.source}{l.followUp ? ` · follow up ${fmtDateShort(l.followUp)}` : ''}{l.interest ? ` · ${l.interest}` : ''}</div>
              </button>
              <CallButton phone={l.phone} />
              <WaButton phone={l.phone} text={fillTemplate(d.settings.tplLead, { name: l.name.split(' ')[0], gym: d.settings.gymName })}>Chat</WaButton>
            </div>
          ))}</Card>
        )}
      </Page>
      {edit && <LeadSheet lead={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function LeadSheet({ lead, onClose }: { lead: Lead | null; onClose: () => void }) {
  const [l, setL] = useState({ name: lead?.name ?? '', phone: lead?.phone ?? '', source: lead?.source ?? 'Walk-in', interest: lead?.interest ?? '', note: lead?.note ?? '', followUp: lead?.followUp ?? addDays(localDate(), 1), status: lead?.status ?? 'new' as LeadStatus });
  const [err, setErr] = useState('');
  async function save() {
    const p = normalizeMobile(l.phone);
    if (!l.name.trim()) return setErr('Enter a name.');
    if (!p) return setErr('Enter a valid 10-digit mobile.');
    const now = Date.now();
    await db.leads.put({ id: lead?.id ?? uid(), createdAt: lead?.createdAt ?? now, updatedAt: now, memberId: lead?.memberId, ...l, name: l.name.trim(), phone: p });
    toast('Saved'); onClose();
  }
  return (
    <Sheet open onClose={onClose} title={lead ? 'Enquiry' : 'New enquiry'} footer={<div className="flex gap-2">{lead && <Button variant="danger" onClick={() => void db.leads.delete(lead.id).then(onClose)}>Delete</Button>}<Button variant="primary" className="flex-1" onClick={() => void save()}>Save</Button></div>}>
      <div className="space-y-3">
        <Field label="Name"><input className={inputCls} value={l.name} onChange={(e) => setL({ ...l, name: e.target.value })} /></Field>
        <Field label="Mobile"><input className={inputCls} inputMode="tel" value={l.phone} onChange={(e) => setL({ ...l, phone: e.target.value })} /></Field>
        <div><span className="mb-1 block text-sm text-muted">Source</span><div className="flex flex-wrap gap-2">{SOURCES.map((s) => <Chip key={s} active={l.source === s} onClick={() => setL({ ...l, source: s })}>{s}</Chip>)}</div></div>
        <Field label="Interested in"><input className={inputCls} value={l.interest} onChange={(e) => setL({ ...l, interest: e.target.value })} placeholder="Weight loss, PT, quarterly plan…" /></Field>
        <Field label="Follow up on"><input type="date" className={inputCls} value={l.followUp} onChange={(e) => setL({ ...l, followUp: e.target.value })} /></Field>
        <div><span className="mb-1 block text-sm text-muted">Status</span><Segmented value={l.status} onChange={(s) => setL({ ...l, status: s })} options={ST} /></div>
        <Field label="Note"><input className={inputCls} value={l.note} onChange={(e) => setL({ ...l, note: e.target.value })} /></Field>
        {lead && !lead.memberId && <Link to={`/members/new?lead=${lead.id}`} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-accent text-sm font-semibold text-accent"><UserPlus size={16} />Convert to member</Link>}
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      </div>
    </Sheet>
  );
}
