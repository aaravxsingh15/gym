import { daysBetween, fmtDate, localDate } from './dates';
import { inr } from './money';
import { daysLeft, daysLeftLabel } from './membership';
import type { Lead, Member, ReminderKind, ReminderLog, Settings } from './types';

export interface Reminder { kind: ReminderKind; key: string; member?: Member; lead?: Lead; due: number; days: number }

/**
 * The key ties a reminder to one membership period or one due amount, so marking it sent hides it
 * until the situation changes (next stage of expiry, a renewal, a new due amount).
 */
export function expiryKind(d: number): ReminderKind | null {
  if (d >= 4 && d <= 7) return 'exp7';
  if (d >= 1 && d <= 3) return 'exp3';
  if (d === 0) return 'exp0';
  if (d < 0 && d >= -30) return 'expired';
  return null;
}

export function buildReminders(members: Member[], dues: Map<string, number>, logs: ReminderLog[], leads: Lead[], s: Pick<Settings, 'absentDays'>, today = localDate()): Reminder[] {
  const sent = new Set(logs.map((l) => `${l.memberId}|${l.key}`));
  const out: Reminder[] = [];
  for (const m of members) {
    if (m.archived) continue;
    const d = daysLeft(m, today);
    const due = dues.get(m.id) ?? 0;
    const k = expiryKind(d);
    const before = out.length;
    if (k) { const key = `${k}|${m.endDate}`; if (!sent.has(`${m.id}|${key}`)) out.push({ kind: k, key, member: m, due, days: d }); }
    else if (due > 0) { const key = `due|${due}`; if (!sent.has(`${m.id}|${key}`)) out.push({ kind: 'due', key, member: m, due, days: d }); }
    // One message per member at a time: an expiry or dues reminder already covers a "we miss you".
    if (d >= 0 && out.length === before) {
      const last = m.lastCheckIn ? localDate(m.lastCheckIn) : m.startDate;
      const gap = daysBetween(last, today);
      if (gap >= s.absentDays) { const key = `absent|${last}`; if (!sent.has(`${m.id}|${key}`)) out.push({ kind: 'absent', key, member: m, due, days: gap }); }
    }
  }
  for (const l of leads) {
    if ((l.status === 'new' || l.status === 'trial') && l.followUp && l.followUp <= today) {
      const key = `lead|${l.followUp}`;
      if (!sent.has(`${l.id}|${key}`)) out.push({ kind: 'lead', key, lead: l, due: 0, days: daysBetween(l.followUp, today) });
    }
  }
  const order: ReminderKind[] = ['exp0', 'exp3', 'expired', 'exp7', 'due', 'absent', 'lead'];
  return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.days - b.days);
}

export const KIND_LABEL: Record<ReminderKind, string> = {
  exp0: 'Ends today', exp3: 'Ends in 1–3 days', exp7: 'Ends in 4–7 days', expired: 'Expired (last 30 days)', due: 'Payment pending', absent: 'Not coming', lead: 'Enquiry follow-up',
};

export function fillTemplate(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? vars[k] : all)).replace(/[ \t]+\n/g, '\n').trim();
}

export function messageFor(r: Reminder, s: Settings, payUrl: (amount: number) => string | null, today = localDate()) {
  const name = (r.member?.name ?? r.lead?.name ?? '').split(' ')[0];
  if (r.kind === 'lead') return fillTemplate(s.tplLead, { name, gym: s.gymName });
  const m = r.member!;
  const link = r.due > 0 ? payUrl(r.due) : payUrl(0);
  const vars = {
    name, gym: s.gymName, date: fmtDate(m.endDate), days: daysLeftLabel(daysLeft(m, today)), amount: inr(Math.max(0, r.due)),
    absent: String(r.days), today: fmtDate(today), pay: link ? `\n\nPay by UPI: ${link}` : '',
  };
  const tpl = r.kind === 'due' ? s.tplDue : r.kind === 'expired' ? s.tplExpired : r.kind === 'absent' ? s.tplAbsent : s.tplExpiring;
  return fillTemplate(tpl, vars);
}
