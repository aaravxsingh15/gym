import { Link } from 'react-router';
import { BellOff, Check } from 'lucide-react';
import { Card, Empty, Header, Page, Section } from '../components/ui';
import { CallButton, WaButton } from '../components/bits';
import type { GymData } from '../lib/hooks';
import { db } from '../lib/db';
import { uid } from '../lib/dates';
import { inr } from '../lib/money';
import { daysLeftLabel } from '../lib/membership';
import { buildReminders, KIND_LABEL, messageFor, type Reminder } from '../lib/reminders';
import { payLinkFor } from '../lib/messages';
import type { ReminderKind } from '../lib/types';

export default function Reminders({ d }: { d: GymData }) {
  const list = buildReminders(d.members, d.dues, d.reminders, d.leads, d.settings);
  const groups = new Map<ReminderKind, Reminder[]>();
  for (const r of list) groups.set(r.kind, [...(groups.get(r.kind) ?? []), r]);
  const mark = (r: Reminder) => db.reminders.add({ id: uid(), memberId: r.member?.id ?? r.lead!.id, kind: r.kind, key: r.key, at: Date.now() });

  return (
    <>
      <Header title="Reminders" sub={list.length ? `${list.length} to send` : 'All caught up'} />
      <Page>
        <p className="mb-4 text-sm text-muted">Tap <b>WhatsApp</b> to open the chat with the message typed in, then press Send. The reminder moves off this list; it comes back at the next stage (for example, on the last day).</p>
        {list.length === 0 && <Empty icon={<BellOff />} title="Nothing to send" body="Members show up here 7 days before expiry, on the last day, after expiry, when payment is pending, or when they stop coming." />}
        {[...groups].map(([kind, rs]) => (
          <Section key={kind} title={`${KIND_LABEL[kind]} (${rs.length})`}>
            <Card className="divide-y divide-line">
              {rs.map((r) => {
                const who = r.member ?? r.lead!;
                const text = messageFor(r, d.settings, (amt) => payLinkFor(d.settings, amt, r.member ? `${r.member.code} ${r.member.name}`.slice(0, 40) : ''));
                return (
                  <div key={`${who.id}|${r.key}`} className="flex items-center gap-2 p-3">
                    <Link to={r.member ? `/members/${r.member.id}` : '/leads'} className="min-w-0 flex-1">
                      <div className="truncate font-medium">{who.name}</div>
                      <div className="truncate text-xs text-muted">
                        {r.kind === 'lead' ? `Follow-up ${r.days === 0 ? 'today' : `${r.days}d overdue`} · ${r.lead!.interest || r.lead!.source}` : r.kind === 'absent' ? `No visit for ${r.days} days` : daysLeftLabel(r.days)}
                        {r.due > 0 && <span className="text-danger"> · {inr(r.due)} due</span>}
                      </div>
                    </Link>
                    <CallButton phone={who.phone} />
                    <WaButton phone={who.phone} text={text} onSent={() => void mark(r)} />
                    <button type="button" aria-label={`Mark ${who.name} done without sending`} title="Mark done" onClick={() => void mark(r)} className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line text-muted"><Check size={16} /></button>
                  </div>
                );
              })}
            </Card>
          </Section>
        ))}
      </Page>
    </>
  );
}
