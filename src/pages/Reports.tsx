import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { Button, Card, Header, Page, Section, Stat } from '../components/ui';
import type { GymData } from '../lib/hooks';
import { fmtMonth, localDate, monthKey, parseDate } from '../lib/dates';
import { inr } from '../lib/money';
import { chargesCsv, download, membersCsv, paymentsCsv } from '../lib/backup';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';

const lastMonths = (n: number) => { const out: string[] = []; const d = parseDate(localDate()); d.setDate(1); for (let i = 0; i < n; i++) { out.unshift(localDate(d).slice(0, 7)); d.setMonth(d.getMonth() - 1); } return out; };

export default function Reports({ d }: { d: GymData }) {
  const months = lastMonths(6);
  const [mk, setMk] = useState(months[months.length - 1]);
  const pays = d.payments.filter((p) => monthKey(p.date) === mk);
  const total = pays.reduce((s, p) => s + p.amount, 0);
  const byMode = (['upi', 'cash', 'card', 'other'] as const).map((m) => [m, pays.filter((p) => p.mode === m).reduce((s, p) => s + p.amount, 0)] as const);
  const joins = d.members.filter((m) => monthKey(m.joinedOn) === mk).length;
  const renewals = d.charges.filter((c) => c.kind === 'membership' && monthKey(c.date) === mk && d.byId.get(c.memberId)?.joinedOn !== c.date).length;
  const visits = useLiveQuery(() => db.checkins.where('date').startsWith(mk).count(), [mk]) ?? 0;
  const series = useMemo(() => months.map((k) => ({ k, v: d.payments.filter((p) => monthKey(p.date) === k).reduce((s, p) => s + p.amount, 0) })), [d.payments, months]);
  const max = Math.max(1, ...series.map((s) => s.v));
  const dues = d.members.filter((m) => !m.archived && (d.dues.get(m.id) ?? 0) > 0).sort((a, b) => d.dues.get(b.id)! - d.dues.get(a.id)!);
  const planName = (id?: string) => d.plans.find((p) => p.id === id)?.name ?? '';

  return (
    <>
      <Header title="Reports" back="/more" />
      <Page>
        <Section title="Collections, last 6 months">
          <Card className="p-4">
            <div className="flex h-40 items-end gap-2" role="img" aria-label={series.map((s) => `${fmtMonth(s.k)} ${inr(s.v)}`).join(', ')}>
              {series.map((s) => (
                <button key={s.k} type="button" onClick={() => setMk(s.k)} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="tnum text-[10px] text-muted">{s.v ? inr(Math.round(s.v / 100) * 100).replace('₹', '') : ''}</span>
                  <span className={`w-full rounded-t-lg ${s.k === mk ? 'bg-accent' : 'bg-line'}`} style={{ height: `${Math.max(2, (s.v / max) * 100)}%` }} />
                  <span className={`text-xs ${s.k === mk ? 'font-semibold' : 'text-muted'}`}>{fmtMonth(s.k)}</span>
                </button>
              ))}
            </div>
          </Card>
        </Section>
        <Section title={fmtMonth(mk)}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Collected" value={inr(total)} sub={`${pays.length} payments`} />
            <Stat label="New members" value={joins} />
            <Stat label="Renewals" value={renewals} />
            <Stat label="Check-ins" value={visits} />
          </div>
          <Card className="mt-2 grid grid-cols-4 divide-x divide-line">{byMode.map(([m, v]) => <div key={m} className="p-3 text-center"><div className="text-xs uppercase text-muted">{m}</div><div className="tnum text-sm font-semibold">{inr(v)}</div></div>)}</Card>
        </Section>
        <Section title={`Pending dues (${dues.length})`}>
          {dues.length === 0 ? <Card className="p-3 text-sm text-muted">No pending dues.</Card> : (
            <Card className="divide-y divide-line">{dues.slice(0, 30).map((m) => <div key={m.id} className="flex justify-between p-3 text-sm"><span className="truncate">{m.name} <span className="text-muted">{m.code}</span></span><span className="tnum font-semibold text-danger">{inr(d.dues.get(m.id)!)}</span></div>)}</Card>
          )}
        </Section>
        <Section title="Export (opens in Excel / Google Sheets)">
          <div className="grid gap-2 sm:grid-cols-3">
            <Button onClick={() => download(`members-${localDate()}.csv`, membersCsv(d.members, d.dues, planName), 'text/csv')}><Download size={16} />Members</Button>
            <Button onClick={() => download(`payments-${localDate()}.csv`, paymentsCsv([...d.payments].sort((a, b) => a.date.localeCompare(b.date)), d.byId), 'text/csv')}><Download size={16} />Payments</Button>
            <Button onClick={() => download(`charges-${localDate()}.csv`, chargesCsv([...d.charges].sort((a, b) => a.date.localeCompare(b.date)), d.byId), 'text/csv')}><Download size={16} />Charges</Button>
          </div>
        </Section>
      </Page>
    </>
  );
}
