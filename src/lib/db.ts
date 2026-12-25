import Dexie, { type Table } from 'dexie';
import type { Charge, CheckIn, Lead, Member, Payment, Plan, ReminderLog, Settings } from './types';

export class DeskDB extends Dexie {
  settings!: Table<Settings, string>;
  plans!: Table<Plan, string>;
  members!: Table<Member, string>;
  charges!: Table<Charge, string>;
  payments!: Table<Payment, string>;
  checkins!: Table<CheckIn, string>;
  leads!: Table<Lead, string>;
  reminders!: Table<ReminderLog, string>;
  constructor() {
    super('repform-desk');
    this.version(1).stores({
      settings: 'id',
      plans: 'id',
      members: 'id, &code, phone, endDate, archived',
      charges: 'id, memberId, date',
      payments: 'id, memberId, date',
      checkins: 'id, memberId, date, at',
      leads: 'id, status, followUp',
      reminders: 'id, memberId, [memberId+key]',
    });
  }
}
export const db = new DeskDB();
export const ALL_TABLES = ['settings', 'plans', 'members', 'charges', 'payments', 'checkins', 'leads', 'reminders'] as const;

export const DEFAULT_SETTINGS: Settings = {
  id: 'gym', setupDone: false, gymName: '', ownerName: '', phone: '', address: '', upiId: '', upiName: '', absentDays: 10, nextCode: 1,
  tplExpiring: 'Hi {name}, your {gym} membership ends on {date} ({days}). Renew to keep training without a break.{pay}',
  tplExpired: 'Hi {name}, your {gym} membership ended on {date}. We miss you at the gym! Renew today and get back on track.{pay}',
  tplDue: 'Hi {name}, a friendly reminder from {gym}: {amount} is pending on your membership.{pay}',
  tplAbsent: 'Hi {name}, we haven\'t seen you at {gym} for {absent} days. Everything okay? Your membership is active till {date}. See you soon!',
  tplReceipt: 'Hi {name}, thank you! {gym} received {paid} on {today}. Membership valid till {date}. Pending: {amount}.',
  tplLead: 'Hi {name}, thanks for your interest in {gym}! Would you like to come in for a free trial session this week?',
};

export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...((await db.settings.get('gym')) ?? {}) };
}
export async function saveSettings(patch: Partial<Settings>) {
  const cur = await getSettings();
  await db.settings.put({ ...cur, ...patch, id: 'gym' });
}
