import { addDays, daysBetween, localDate, uid } from './dates';
import { round2 } from './money';
import { db, getSettings, saveSettings } from './db';
import type { Charge, Member, PayMode, Payment, Plan } from './types';

export type Status = 'active' | 'expiring' | 'expired' | 'archived';
export const EXPIRING_WINDOW = 7;

export function daysLeft(m: Pick<Member, 'endDate'>, today = localDate()) { return daysBetween(today, m.endDate); }
export function statusOf(m: Pick<Member, 'endDate' | 'archived'>, today = localDate()): Status {
  if (m.archived) return 'archived';
  const d = daysLeft(m, today);
  return d < 0 ? 'expired' : d <= EXPIRING_WINDOW ? 'expiring' : 'active';
}
export function daysLeftLabel(d: number) {
  if (d < 0) return `expired ${-d} day${d === -1 ? '' : 's'} ago`;
  if (d === 0) return 'ends today';
  if (d === 1) return 'ends tomorrow';
  return `${d} days left`;
}

/** A renewal starts the day after the current period ends, or today if it has already lapsed. */
export function renewalStart(m: Pick<Member, 'endDate'>, today = localDate()) {
  return daysBetween(today, m.endDate) >= 0 ? addDays(m.endDate, 1) : today;
}
/** Inclusive period: a 30-day plan from 1 Jan ends on 30 Jan. */
export const periodEnd = (start: string, days: number) => addDays(start, Math.max(1, days) - 1);

export function balance(charges: Pick<Charge, 'amount'>[], payments: Pick<Payment, 'amount'>[]) {
  return round2(charges.reduce((s, c) => s + c.amount, 0) - payments.reduce((s, p) => s + p.amount, 0));
}

/** Dues for every member in one pass (keyed by member id). Positive = member owes the gym. */
export function duesMap(charges: Charge[], payments: Payment[]) {
  const m = new Map<string, number>();
  for (const c of charges) m.set(c.memberId, (m.get(c.memberId) ?? 0) + c.amount);
  for (const p of payments) m.set(p.memberId, (m.get(p.memberId) ?? 0) - p.amount);
  for (const [k, v] of m) m.set(k, round2(v));
  return m;
}

async function nextCode() {
  const s = await getSettings();
  let n = s.nextCode;
  // Skip codes already used (e.g. after a merge or manual edits).
  while (await db.members.where('code').equals(`M${String(n).padStart(4, '0')}`).count()) n++;
  await saveSettings({ nextCode: n + 1 });
  return `M${String(n).padStart(4, '0')}`;
}

export interface NewMemberInput {
  name: string; phone: string; gender?: Member['gender']; notes?: string;
  plan: Plan; startDate: string; price: number; joiningFee: number; paid: number; mode: PayMode;
}

export async function createMember(i: NewMemberInput): Promise<Member> {
  const now = Date.now();
  return db.transaction('rw', [db.members, db.charges, db.payments, db.settings], async () => {
    const m: Member = {
      id: uid(), code: await nextCode(), name: i.name.trim(), phone: i.phone, gender: i.gender, notes: i.notes?.trim() ?? '',
      joinedOn: i.startDate, planId: i.plan.id, startDate: i.startDate, endDate: periodEnd(i.startDate, i.plan.days),
      archived: false, createdAt: now, updatedAt: now,
    };
    await db.members.add(m);
    await db.charges.add({ id: uid(), memberId: m.id, amount: round2(i.price), kind: 'membership', date: i.startDate, planId: i.plan.id, periodStart: m.startDate, periodEnd: m.endDate, note: i.plan.name, createdAt: now });
    if (i.joiningFee > 0) await db.charges.add({ id: uid(), memberId: m.id, amount: round2(i.joiningFee), kind: 'joining', date: i.startDate, note: 'Joining fee', createdAt: now });
    if (i.paid > 0) await db.payments.add({ id: uid(), memberId: m.id, amount: round2(i.paid), mode: i.mode, date: localDate(), createdAt: now });
    return m;
  });
}

export async function renewMember(memberId: string, plan: Plan, startDate: string, price: number, paid: number, mode: PayMode) {
  const now = Date.now();
  return db.transaction('rw', [db.members, db.charges, db.payments], async () => {
    const m = await db.members.get(memberId);
    if (!m) throw new Error('Member not found');
    const end = periodEnd(startDate, plan.days);
    // Never shorten an existing paid period by renewing with an earlier start.
    const newEnd = daysBetween(m.endDate, end) > 0 ? end : m.endDate;
    // While the current period is running, the membership stays continuous from its original start.
    const stillActive = daysBetween(localDate(), m.endDate) >= 0;
    await db.members.update(memberId, { planId: plan.id, startDate: stillActive ? m.startDate : startDate, endDate: newEnd, archived: false, updatedAt: now });
    await db.charges.add({ id: uid(), memberId, amount: round2(price), kind: 'membership', date: localDate(), planId: plan.id, periodStart: startDate, periodEnd: end, note: plan.name, createdAt: now });
    if (paid > 0) await db.payments.add({ id: uid(), memberId, amount: round2(paid), mode, date: localDate(), createdAt: now });
    return newEnd;
  });
}

export async function recordPayment(memberId: string, amount: number, mode: PayMode, date = localDate(), note?: string) {
  if (!(amount > 0)) throw new Error('Amount must be positive');
  await db.payments.add({ id: uid(), memberId, amount: round2(amount), mode, date, note, createdAt: Date.now() });
}
export async function addCharge(memberId: string, amount: number, kind: Charge['kind'], note: string) {
  if (!(amount > 0)) throw new Error('Amount must be positive');
  await db.charges.add({ id: uid(), memberId, amount: round2(amount), kind, date: localDate(), note, createdAt: Date.now() });
}

export type CheckInResult = { ok: true; member: Member; already: boolean; status: Status } | { ok: false; reason: 'not-found' | 'archived' };
/** One check-in per member per day; a second scan the same day is reported, not double-counted. */
export async function checkIn(memberId: string, at = Date.now()): Promise<CheckInResult> {
  return db.transaction('rw', [db.members, db.checkins], async () => {
    const m = await db.members.get(memberId);
    if (!m) return { ok: false as const, reason: 'not-found' as const };
    if (m.archived) return { ok: false as const, reason: 'archived' as const };
    const date = localDate(at);
    const already = (await db.checkins.where('memberId').equals(memberId).and((c) => c.date === date).count()) > 0;
    if (!already) {
      await db.checkins.add({ id: uid(), memberId, at, date });
      await db.members.update(memberId, { lastCheckIn: at });
    }
    return { ok: true as const, member: m, already, status: statusOf(m, date) };
  });
}

export async function deleteMember(id: string) {
  await db.transaction('rw', [db.members, db.charges, db.payments, db.checkins, db.reminders], async () => {
    await db.charges.where('memberId').equals(id).delete();
    await db.payments.where('memberId').equals(id).delete();
    await db.checkins.where('memberId').equals(id).delete();
    await db.reminders.where('memberId').equals(id).delete();
    await db.members.delete(id);
  });
}
