/** Indian-grouped rupees, whole rupees unless paise are present. */
export const inr = (n: number) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: Number.isInteger(n) ? 0 : 2 });
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const parseAmount = (s: string): number | null => {
  const t = s.replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return round2(Number(t));
};
