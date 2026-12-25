import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router';
import QRCode from 'qrcode';
import { Download, Printer, Share2 } from 'lucide-react';
import { Button, Header, Page } from '../components/ui';
import type { GymData } from '../lib/hooks';
import { fmtDate } from '../lib/dates';
import { memberQr } from '../lib/qr';
import { fmtMobile } from '../lib/phone';
import { isNative, saveFile } from '../lib/native';

/** Draws the card onto a canvas so it can be shared as an image on WhatsApp or printed. */
async function drawCard(c: HTMLCanvasElement, gym: string, gymPhone: string, name: string, code: string, valid: string, qrText: string) {
  const W = 1000, H = 600; c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  x.fillStyle = '#0d0f0e'; x.beginPath(); x.roundRect(0, 0, W, H, 40); x.fill();
  x.fillStyle = '#C4F84C'; x.fillRect(0, 0, W, 14);
  x.fillStyle = '#9CA3A0'; x.font = '600 30px system-ui, sans-serif'; x.fillText(gym.toUpperCase().slice(0, 34), 56, 90);
  x.fillStyle = '#F5F7F6'; x.font = '800 60px system-ui, sans-serif';
  const nm = name.length > 18 ? name.slice(0, 17) + '…' : name; x.fillText(nm, 56, 220);
  x.fillStyle = '#C4F84C'; x.font = '700 44px ui-monospace, monospace'; x.fillText(code, 56, 290);
  x.fillStyle = '#9CA3A0'; x.font = '500 30px system-ui, sans-serif'; x.fillText(`Valid till ${valid}`, 56, 380);
  if (gymPhone) x.fillText(`Gym: ${gymPhone}`, 56, 430);
  x.font = '500 24px system-ui, sans-serif'; x.fillText('Show this QR at the front desk to check in', 56, 540);
  const q = document.createElement('canvas');
  await QRCode.toCanvas(q, qrText, { width: 340, margin: 2, errorCorrectionLevel: 'M' });
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(W - 400, 130, 350, 350, 24); x.fill(); x.drawImage(q, W - 395, 135, 340, 340);
}

export default function MemberCard({ d }: { d: GymData }) {
  const { id = '' } = useParams();
  const m = d.byId.get(id);
  const ref = useRef<HTMLCanvasElement>(null);
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!m || !ref.current) return;
    void drawCard(ref.current, d.settings.gymName, d.settings.phone ? fmtMobile(d.settings.phone) : '', m.name, m.code, fmtDate(m.endDate), memberQr(m.id)).then(() => setUrl(ref.current!.toDataURL('image/png')));
  }, [m, d.settings]);
  if (!m) return <><Header title="Card" back /><Page><p className="text-muted">Member not found.</p></Page></>;
  const fname = `${m.code}-${m.name.replace(/\W+/g, '-')}.png`;
  async function share() {
    const blob = await (await fetch(url)).blob();
    const file = new File([blob], fname, { type: 'image/png' });
    if (!isNative() && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: `${d.settings.gymName} member card`, text: `Your ${d.settings.gymName} check-in card. Show this QR at the front desk.` }).catch(() => undefined);
    else await saveFile(fname, blob, `${m!.name} member card`);
  }
  async function download() { await saveFile(fname, await (await fetch(url)).blob()); }
  const canShareFiles = isNative() || typeof navigator.canShare === 'function';
  return (
    <>
      <Header title="Member QR card" sub={m.name} back />
      <Page>
        <canvas ref={ref} className="w-full rounded-2xl" aria-label={`QR check-in card for ${m.name}`} />
        <p className="mt-3 text-sm text-muted">Send this to the member on WhatsApp. They show it at the desk and you scan it in <b>Check in</b>. The card stays valid after renewals.</p>
        <div className="mt-4 grid gap-2">
          {canShareFiles && <Button variant="primary" size="lg" onClick={() => void share()} disabled={!url}><Share2 size={18} />Share (WhatsApp, etc.)</Button>}
          {!isNative() && <><Button onClick={() => void download()} disabled={!url}><Download size={18} />Download image</Button>
          <Button onClick={() => window.print()}><Printer size={18} />Print</Button></>}
        </div>
      </Page>
    </>
  );
}
