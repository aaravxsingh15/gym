import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, daysBetween, localDate } from './dates';
import { normalizeMobile, waLink } from './phone';
import { isUpiId, parsePayParams, payPageUrl, upiUri } from './upi';
import { parseAmount } from './money';
import { balance, checkIn, createMember, daysLeft, duesMap, periodEnd, recordPayment, renewMember, renewalStart, statusOf } from './membership';
import { buildReminders, expiryKind, fillTemplate, messageFor } from './reminders';
import { DEFAULT_SETTINGS, db, saveSettings } from './db';
import { createBackup, deleteAllData, parseBackup, restoreBackup, toCsv } from './backup';
import { memberQr, parseMemberQr } from './qr';
import type { Member, Plan } from './types';

const plan: Plan = { id: 'p1', name: 'Monthly', days: 30, price: 1500, active: true, createdAt: 0 };
const mk = (p: Partial<Member>): Member => ({ id: 'x', code: 'M0001', name: 'Ravi Kumar', phone: '9876543210', joinedOn: '2026-01-01', startDate: '2026-01-01', endDate: '2026-01-30', notes: '', archived: false, createdAt: 0, updatedAt: 0, ...p });

describe('dates', () => {
  it('counts calendar days across month/year ends', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(periodEnd('2026-01-01', 30)).toBe('2026-01-30');
  });
});

describe('phone, upi, money', () => {
  it('normalises Indian mobiles', () => {
    expect(normalizeMobile('+91 98765-43210')).toBe('9876543210');
    expect(normalizeMobile('09876543210')).toBe('9876543210');
    expect(normalizeMobile('12345')).toBeNull();
    expect(normalizeMobile('5876543210')).toBeNull();
    expect(waLink('9876543210', 'Hi & bye')).toBe('https://wa.me/919876543210?text=Hi%20%26%20bye');
  });
  it('builds UPI links and validates pay params', () => {
    expect(isUpiId('gym@okaxis')).toBe(true);
    expect(isUpiId('not an id')).toBe(false);
    expect(upiUri({ pa: 'gym@okaxis', pn: 'Iron Gym', am: 1500, tn: 'Renewal' })).toBe('upi://pay?pa=gym%40okaxis&pn=Iron%20Gym&cu=INR&am=1500.00&tn=Renewal');
    const url = payPageUrl('https://x.app', { pa: 'gym@okaxis', pn: 'Iron Gym', am: 1500 });
    expect(parsePayParams(new URL(url).search)).toEqual({ pa: 'gym@okaxis', pn: 'Iron Gym', am: 1500, tn: undefined });
    expect(parsePayParams('?pa=bad&pn=x')).toBeNull();
    expect(parsePayParams('?pa=a@ok&pn=x&am=-5')?.am).toBeUndefined();
  });
  it('parses rupee amounts', () => {
    expect(parseAmount('₹1,500')).toBe(1500);
    expect(parseAmount('99.5')).toBe(99.5);
    expect(parseAmount('1.234')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
  });
  it('round-trips member QR and ignores other codes', () => {
    expect(parseMemberQr(memberQr('abc'))).toBe('abc');
    expect(parseMemberQr('upi://pay?pa=x@y')).toBeNull();
  });
  it('neutralises CSV formulas', () => {
    expect(toCsv([['=SUM(A1)', 'a,b', 'q"t']])).toBe(`'=SUM(A1),"a,b","q""t"`);
  });
});

describe('status and renewal rules', () => {
  it('classifies status by days left', () => {
    const t = '2026-01-20';
    expect(statusOf(mk({ endDate: '2026-02-20' }), t)).toBe('active');
    expect(statusOf(mk({ endDate: '2026-01-27' }), t)).toBe('expiring');
    expect(statusOf(mk({ endDate: '2026-01-20' }), t)).toBe('expiring');
    expect(statusOf(mk({ endDate: '2026-01-19' }), t)).toBe('expired');
    expect(statusOf(mk({ archived: true }), t)).toBe('archived');
    expect(daysLeft(mk({ endDate: '2026-01-25' }), t)).toBe(5);
  });
  it('renews from the day after expiry, or today if lapsed', () => {
    expect(renewalStart(mk({ endDate: '2026-01-30' }), '2026-01-25')).toBe('2026-01-31');
    expect(renewalStart(mk({ endDate: '2026-01-30' }), '2026-01-30')).toBe('2026-01-31');
    expect(renewalStart(mk({ endDate: '2026-01-10' }), '2026-01-25')).toBe('2026-01-25');
  });
  it('computes dues from charges minus payments', () => {
    expect(balance([{ amount: 1500 }, { amount: 500 }], [{ amount: 1200.1 }])).toBe(799.9);
    const d = duesMap([{ id: '1', memberId: 'a', amount: 100, kind: 'membership', date: '', createdAt: 0 }], [{ id: '2', memberId: 'a', amount: 40, mode: 'cash', date: '', createdAt: 0 }]);
    expect(d.get('a')).toBe(60);
  });
});

describe('reminders', () => {
  it('maps days left to reminder stages', () => {
    expect([8, 7, 4, 3, 1, 0, -1, -30, -31].map(expiryKind)).toEqual([null, 'exp7', 'exp7', 'exp3', 'exp3', 'exp0', 'expired', 'expired', null]);
  });
  it('hides a sent reminder until the stage, period or amount changes', () => {
    const t = '2026-01-27';
    const m = mk({ id: 'a', endDate: '2026-01-30', lastCheckIn: new Date(2026, 0, 26).getTime() });
    let r = buildReminders([m], new Map(), [], [], { absentDays: 10 }, t);
    expect(r.map((x) => x.kind)).toEqual(['exp3']);
    const logs = [{ id: '1', memberId: 'a', kind: r[0].kind, key: r[0].key, at: 0 }];
    expect(buildReminders([m], new Map(), logs, [], { absentDays: 10 }, t)).toHaveLength(0);
    r = buildReminders([m], new Map(), logs, [], { absentDays: 10 }, '2026-01-30');
    expect(r.map((x) => x.kind)).toEqual(['exp0']);
    r = buildReminders([{ ...m, endDate: '2026-03-01' }], new Map([['a', 300]]), logs, [], { absentDays: 10 }, t);
    expect(r.map((x) => x.kind)).toEqual(['due']);
  });
  it('flags active members who stopped coming, but not expired ones', () => {
    const t = '2026-01-27';
    const m = mk({ id: 'a', endDate: '2026-03-01', lastCheckIn: new Date(2026, 0, 10).getTime() });
    expect(buildReminders([m], new Map(), [], [], { absentDays: 10 }, t)[0]).toMatchObject({ kind: 'absent', days: 17 });
    expect(buildReminders([{ ...m, endDate: '2026-01-01' }], new Map(), [], [], { absentDays: 10 }, t).map((x) => x.kind)).toEqual(['expired']);
  });
  it('sends only one reminder per member at a time', () => {
    const m = mk({ id: 'a', endDate: '2026-01-29', startDate: '2026-01-01' });
    expect(buildReminders([m], new Map(), [], [], { absentDays: 10 }, '2026-01-27').map((x) => x.kind)).toEqual(['exp3']);
  });
  it('fills message templates', () => {
    expect(fillTemplate('Hi {name}, {unknown} {gym}', { name: 'Ravi', gym: 'Iron' })).toBe('Hi Ravi, {unknown} Iron');
    const s = { ...DEFAULT_SETTINGS, gymName: 'Iron Gym' };
    const msg = messageFor({ kind: 'due', key: 'due|500', member: mk({ endDate: '2026-02-20' }), due: 500, days: 0 }, s, (a) => `https://x/pay?am=${a}`, '2026-01-20');
    expect(msg).toContain('Hi Ravi');
    expect(msg).toContain('₹500');
    expect(msg).toContain('https://x/pay?am=500');
  });
});

describe('database flows', () => {
  beforeEach(async () => { await deleteAllData(); await saveSettings({ setupDone: true, gymName: 'Iron' }); });
  it('creates, checks in once a day, renews and collects', async () => {
    const today = localDate();
    const m = await createMember({ name: ' Asha ', phone: '9876543210', plan, startDate: today, price: 1500, joiningFee: 500, paid: 1000, mode: 'upi' });
    expect(m.code).toBe('M0001');
    expect(m.endDate).toBe(addDays(today, 29));
    const dues = async () => duesMap(await db.charges.toArray(), await db.payments.toArray()).get(m.id);
    expect(await dues()).toBe(1000);
    const a = await checkIn(m.id); const b = await checkIn(m.id);
    expect(a.ok && !a.already).toBe(true);
    expect(b.ok && b.already).toBe(true);
    expect(await db.checkins.count()).toBe(1);
    const end = await renewMember(m.id, plan, addDays(m.endDate, 1), 1500, 1500, 'cash');
    expect(end).toBe(addDays(today, 59));
    expect((await db.members.get(m.id))!.startDate).toBe(today);
    await recordPayment(m.id, 1000, 'cash');
    expect(await dues()).toBe(0);
    const m2 = await createMember({ name: 'B', phone: '9876543211', plan, startDate: today, price: 1, joiningFee: 0, paid: 0, mode: 'cash' });
    expect(m2.code).toBe('M0002');
  });
  it('backs up and restores everything', async () => {
    await createMember({ name: 'Asha', phone: '9876543210', plan, startDate: localDate(), price: 1500, joiningFee: 0, paid: 1500, mode: 'upi' });
    const b = parseBackup(JSON.stringify(await createBackup()));
    await deleteAllData();
    expect(await db.members.count()).toBe(0);
    await restoreBackup(b);
    expect(await db.members.count()).toBe(1);
    expect(await db.payments.count()).toBe(1);
    expect(() => parseBackup('{"format":"other"}')).toThrow(/not a REPFORM Desk backup/);
  });
});
