import { z } from 'zod';
import { db, ALL_TABLES, saveSettings } from './db';
import { localDate } from './dates';
import { saveFile } from './native';
import type { Member, Payment, Charge } from './types';

export const BACKUP_FORMAT = 'repform-desk-backup';
const Backup = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(1),
  exportedAt: z.number(),
  data: z.object(Object.fromEntries(ALL_TABLES.map((t) => [t, z.array(z.record(z.string(), z.unknown()))])) as Record<(typeof ALL_TABLES)[number], z.ZodArray<z.ZodRecord<z.ZodString, z.ZodUnknown>>>),
});
export type BackupFile = z.infer<typeof Backup>;

export async function createBackup(): Promise<BackupFile> {
  const data = {} as BackupFile['data'];
  await db.transaction('r', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) data[t] = (await db.table(t).toArray()) as Record<string, unknown>[];
  });
  return { format: BACKUP_FORMAT, version: 1, exportedAt: Date.now(), data };
}

export function parseBackup(text: string): BackupFile {
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new Error('This file is not valid JSON.'); }
  const r = Backup.safeParse(json);
  if (!r.success) throw new Error('This is not a REPFORM Desk backup file.');
  for (const m of r.data.data.members) if (typeof m.id !== 'string' || typeof m.endDate !== 'string') throw new Error('Backup contains a damaged member record.');
  return r.data;
}

/** Replaces everything on this device with the backup, in one transaction (all or nothing). */
export async function restoreBackup(b: BackupFile) {
  await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) { await db.table(t).clear(); await db.table(t).bulkAdd(b.data[t]); }
  });
}

export function download(name: string, text: string, type = 'application/json') {
  // BOM so Excel opens Indian names and ₹ correctly in CSVs.
  return saveFile(name, new Blob([type === 'text/csv' ? '\uFEFF' + text : text], { type }));
}

export async function downloadBackup() {
  const b = await createBackup();
  await download(`gym-backup-${localDate()}.json`, JSON.stringify(b));
  await saveSettings({ lastBackupAt: Date.now() });
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  // Prefix formula-looking cells so spreadsheets don't execute them.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
export const toCsv = (rows: unknown[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\n');

export function membersCsv(members: Member[], dues: Map<string, number>, planName: (id?: string) => string) {
  return toCsv([['Code', 'Name', 'Mobile', 'Plan', 'Start', 'End', 'Pending (INR)', 'Joined', 'Archived', 'Notes'],
    ...members.map((m) => [m.code, m.name, m.phone, planName(m.planId), m.startDate, m.endDate, dues.get(m.id) ?? 0, m.joinedOn, m.archived ? 'yes' : 'no', m.notes])]);
}
export function paymentsCsv(payments: Payment[], byId: Map<string, Member>) {
  return toCsv([['Date', 'Code', 'Name', 'Amount (INR)', 'Mode', 'Note'],
    ...payments.map((p) => [p.date, byId.get(p.memberId)?.code ?? '', byId.get(p.memberId)?.name ?? '(deleted)', p.amount, p.mode.toUpperCase(), p.note ?? ''])]);
}
export function chargesCsv(charges: Charge[], byId: Map<string, Member>) {
  return toCsv([['Date', 'Code', 'Name', 'Amount (INR)', 'Type', 'Period start', 'Period end', 'Note'],
    ...charges.map((c) => [c.date, byId.get(c.memberId)?.code ?? '', byId.get(c.memberId)?.name ?? '', c.amount, c.kind, c.periodStart ?? '', c.periodEnd ?? '', c.note ?? ''])]);
}

export async function deleteAllData() {
  await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => { for (const t of ALL_TABLES) await db.table(t).clear(); });
}
