/** Normalises an Indian mobile number to 10 digits, or returns null if it is not one. */
export function normalizeMobile(input: string): string | null {
  let d = input.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}
export const fmtMobile = (d: string) => (d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : d);
/** wa.me link that opens WhatsApp with the message typed in; the user still presses Send. */
export const waLink = (mobile10: string, text: string) => `https://wa.me/91${mobile10}?text=${encodeURIComponent(text)}`;
export const telLink = (mobile10: string) => `tel:+91${mobile10}`;
