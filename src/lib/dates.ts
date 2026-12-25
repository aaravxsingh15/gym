const pad = (n: number) => String(n).padStart(2, '0');
/** Calendar date in the device's local time zone, YYYY-MM-DD. */
export const localDate = (d: Date | number = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
export const parseDate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parseDate(s); d.setDate(d.getDate() + n); return localDate(d); };
/** Whole calendar days from a to b (b - a); DST-safe because it uses noon UTC of each date. */
export const daysBetween = (a: string, b: string) => {
  const u = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((u(b) - u(a)) / 86_400_000);
};
export const fmtDate = (s: string) => parseDate(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtDateShort = (s: string) => parseDate(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
export const fmtTime = (t: number) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
export const monthKey = (s: string) => s.slice(0, 7);
export const fmtMonth = (k: string) => parseDate(`${k}-01`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
export const uid = () => (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`);
