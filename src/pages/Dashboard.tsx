import { Link } from 'react-router';
import { AlertTriangle, Bell, ChevronRight, IndianRupee, ScanLine, UserPlus } from 'lucide-react';
import { Card, Header, Page, Section, Stat } from '../components/ui';
import { Avatar, StatusPill } from '../components/bits';
import type { GymData } from '../lib/hooks';
import { localDate, monthKey } from '../lib/dates';
import { inr } from '../lib/money';
import { daysLeft, daysLeftLabel, statusOf } from '../lib/membership';
import { buildReminders } from '../lib/reminders';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';

export default function Dashboard({ d }: { d: GymData }) {
  const today = localDate();
  const live = d.members.filter((m) => !m.archived);
  const st = live.map((m) => ({ m, s: statusOf(m, today), left: daysLeft(m, today) }));
  const active = st.filter((x) => x.s !== 'expired').length;
  const expiring = st.filter((x) => x.s === 'expiring').sort((a, b) => a.left - b.left);
  const lapsed = st.filter((x) => x.s === 'expired' && x.left >= -30).length;
  const pending = live.reduce((s, m) => s + Math.max(0, d.dues.get(m.id) ?? 0), 0);
  const todayPaid = d.payments.filter((p) => p.date === today).reduce((s, p) => s + p.amount, 0);
  const monthPaid = d.payments.filter((p) => monthKey(p.date) === monthKey(today)).reduce((s, p) => s + p.amount, 0);
  const checkins = useLiveQuery(() => db.checkins.where('date').equals(today).count(), [today]) ?? 0;
  const reminders = buildReminders(d.members, d.dues, d.reminders, d.leads, d.settings, today).length;
  const backupDue = d.members.length > 0 && (!d.settings.lastBackupAt || Date.now() - d.settings.lastBackupAt > 7 * 86_400_000);

  return (
    <>
      <Header title={d.settings.gymName} sub={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} />
      <Page>
        {backupDue && (
          <Link to="/settings#backup" className="mb-4 flex items-center gap-3 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm">
            <AlertTriangle size={18} className="shrink-0 text-amber-500" />
            <span className="flex-1">Your data lives only on this device. <b>Download a backup</b> {d.settings.lastBackupAt ? '(last one over a week ago)' : 'now'}.</span><ChevronRight size={18} />
          </Link>
        )}
        <div className="mb-6 grid grid-cols-3 gap-2">
          <Link to="/checkin" className="flex flex-col items-center gap-1 rounded-2xl bg-accent p-3 text-sm font-semibold text-accent-ink"><ScanLine />Check in</Link>
          <Link to="/members/new" className="flex flex-col items-center gap-1 rounded-2xl border border-line bg-surface p-3 text-sm font-semibold"><UserPlus />Add member</Link>
          <Link to="/reminders" className="relative flex flex-col items-center gap-1 rounded-2xl border border-line bg-surface p-3 text-sm font-semibold"><Bell />Reminders{reminders > 0 && <span className="absolute right-2 top-2 rounded-full bg-danger px-1.5 text-xs text-white">{reminders}</span>}</Link>
        </div>

        <Section title="Today">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Check-ins" value={checkins} />
            <Stat label="Collected today" value={inr(todayPaid)} />
            <Stat label="This month" value={inr(monthPaid)} />
            <Stat label="Pending dues" value={<span className={pending > 0 ? 'text-danger' : ''}>{inr(pending)}</span>} />
          </div>
        </Section>
        <div className="-mt-3 mb-6 grid grid-cols-3 gap-2">
          <Link to="/members?f=active"><Stat label="Active members" value={active} /></Link>
          <Link to="/members?f=expiring"><Stat label="Expiring ≤7d" value={<span className={expiring.length ? 'text-amber-500' : ''}>{expiring.length}</span>} /></Link>
          <Link to="/members?f=expired"><Stat label="Lapsed ≤30 days" value={<span className={lapsed ? 'text-danger' : ''}>{lapsed}</span>} /></Link>
        </div>

        <Section title="Expiring soon" action={expiring.length > 0 && <Link to="/reminders" className="text-sm text-accent">Send reminders</Link>}>
          {expiring.length === 0 ? <Card className="p-4 text-sm text-muted">No memberships end in the next 7 days.</Card> : (
            <Card className="divide-y divide-line">
              {expiring.slice(0, 8).map(({ m, s, left }) => (
                <Link key={m.id} to={`/members/${m.id}`} className="flex items-center gap-3 p-3">
                  <Avatar name={m.name} />
                  <div className="min-w-0 flex-1"><div className="truncate font-medium">{m.name}</div><div className="text-xs text-muted">{daysLeftLabel(left)}{(d.dues.get(m.id) ?? 0) > 0 ? ` · ${inr(d.dues.get(m.id)!)} pending` : ''}</div></div>
                  <StatusPill s={s} />
                </Link>
              ))}
            </Card>
          )}
        </Section>
        {d.members.length === 0 && (
          <Card className="p-5 text-center"><IndianRupee className="mx-auto text-muted" /><div className="mt-2 font-semibold">Add your first member</div><p className="mt-1 text-sm text-muted">Then every renewal, payment and check-in is tracked here.</p><Link to="/members/new" className="mt-3 inline-flex h-11 items-center rounded-xl bg-accent px-4 font-semibold text-accent-ink">Add member</Link></Card>
        )}
      </Page>
    </>
  );
}
