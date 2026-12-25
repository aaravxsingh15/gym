/** Basic VPA shape check: handle@psp. */
export const isUpiId = (s: string) => /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/.test(s.trim());

export interface UpiReq { pa: string; pn: string; am?: number; tn?: string }

/** NPCI UPI deep link. Opens any UPI app on Android; on iOS the payer scans the QR instead. */
export function upiUri({ pa, pn, am, tn }: UpiReq) {
  const q = new URLSearchParams({ pa: pa.trim(), pn: pn.trim(), cu: 'INR' });
  if (am && am > 0) q.set('am', am.toFixed(2));
  if (tn) q.set('tn', tn.slice(0, 80));
  return `upi://pay?${q.toString().replace(/\+/g, '%20')}`;
}

/** Link to this app's public /pay page, which needs no gym data: everything is in the URL. */
export function payPageUrl(origin: string, r: UpiReq) {
  const q = new URLSearchParams({ pa: r.pa.trim(), pn: r.pn.trim() });
  if (r.am && r.am > 0) q.set('am', String(r.am));
  if (r.tn) q.set('tn', r.tn.slice(0, 80));
  return `${origin}/pay?${q.toString()}`;
}

export function parsePayParams(search: string): UpiReq | null {
  const q = new URLSearchParams(search);
  const pa = q.get('pa') ?? ''; const pn = q.get('pn') ?? '';
  if (!isUpiId(pa) || !pn.trim()) return null;
  const am = Number(q.get('am'));
  return { pa, pn: pn.slice(0, 60), am: Number.isFinite(am) && am > 0 && am < 10_000_000 ? am : undefined, tn: q.get('tn')?.slice(0, 80) || undefined };
}
