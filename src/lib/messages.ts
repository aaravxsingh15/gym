import { APP_URL } from './config';
import { fmtDate, localDate } from './dates';
import { inr } from './money';
import { fillTemplate } from './reminders';
import { payPageUrl } from './upi';
import type { Member, Settings } from './types';

export const payLinkFor = (s: Settings, amount: number, note: string) =>
  s.upiId ? payPageUrl(APP_URL, { pa: s.upiId, pn: s.upiName || s.gymName, am: amount > 0 ? amount : undefined, tn: note }) : null;

export function receiptText(s: Settings, m: Member, paid: number, pending: number) {
  return fillTemplate(s.tplReceipt, { name: m.name.split(' ')[0], gym: s.gymName, paid: inr(paid), today: fmtDate(localDate()), date: fmtDate(m.endDate), amount: inr(Math.max(0, pending)) });
}
