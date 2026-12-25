/** Member QR payload. The prefix lets the scanner ignore unrelated QR codes (e.g. UPI stickers). */
export const QR_PREFIX = 'RFDESK:';
export const memberQr = (id: string) => `${QR_PREFIX}${id}`;
export const parseMemberQr = (text: string) => (text.startsWith(QR_PREFIX) ? text.slice(QR_PREFIX.length).trim() || null : null);
