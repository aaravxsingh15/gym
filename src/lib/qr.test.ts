import { describe, expect, it } from 'vitest';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { memberQr, parseMemberQr } from './qr';

describe('member card QR', () => {
  it('decodes with the same library the scanner uses on iPhone', () => {
    const text = memberQr('3f2b6c1e-8a4d-4b7e-9c2a-1d5e6f7a8b9c');
    const q = QRCode.create(text, { errorCorrectionLevel: 'M' });
    const n = q.modules.size, scale = 8, margin = 4, size = (n + margin * 2) * scale;
    const px = new Uint8ClampedArray(size * size * 4).fill(255);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.modules.get(x, y)) {
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
        const i = (((y + margin) * scale + dy) * size + (x + margin) * scale + dx) * 4; px[i] = px[i + 1] = px[i + 2] = 0;
      }
    }
    const out = jsQR(px, size, size);
    expect(parseMemberQr(out!.data)).toBe('3f2b6c1e-8a4d-4b7e-9c2a-1d5e6f7a8b9c');
  });
});
