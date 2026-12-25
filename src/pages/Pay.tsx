import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Smartphone } from 'lucide-react';
import { parsePayParams, upiUri } from '../lib/upi';
import { inr } from '../lib/money';

/** Public page opened from a WhatsApp reminder. Needs no gym data: everything comes from the URL. */
export default function Pay() {
  const req = parsePayParams(location.search);
  const [qr, setQr] = useState('');
  const uri = req ? upiUri(req) : '';
  useEffect(() => { if (uri) void QRCode.toDataURL(uri, { width: 320, margin: 1 }).then(setQr); }, [uri]);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (!req) return <main className="mx-auto max-w-md p-6 text-center"><h1 className="text-xl font-bold">Invalid payment link</h1><p className="mt-2 text-muted">Ask your gym to send the link again.</p></main>;
  return (
    <main className="safe-top mx-auto max-w-md px-5 pb-12 pt-10 text-center">
      <div className="text-sm uppercase tracking-wider text-muted">Pay to</div>
      <h1 className="mt-1 text-2xl font-black">{req.pn}</h1>
      {req.am && <div className="tnum mt-4 text-5xl font-black">{inr(req.am)}</div>}
      {req.tn && <div className="mt-1 text-sm text-muted">{req.tn}</div>}
      <a href={uri} className="mt-8 flex h-14 items-center justify-center gap-2 rounded-2xl bg-accent text-lg font-bold text-accent-ink"><Smartphone />Pay with UPI app</a>
      <p className="mt-2 text-xs text-muted">Opens Google Pay, PhonePe, Paytm, BHIM or your bank app.{ios ? ' On iPhone, if nothing opens, scan the QR below from another phone or copy the UPI ID.' : ''}</p>
      {qr && <div className="mx-auto mt-8 w-fit rounded-3xl bg-white p-3"><img src={qr} width={240} height={240} alt={`UPI QR code for ${req.pa}`} /></div>}
      <button type="button" onClick={() => void navigator.clipboard?.writeText(req.pa)} className="mx-auto mt-4 flex items-center gap-2 rounded-xl border border-line px-4 py-2 text-sm"><Copy size={14} />{req.pa}</button>
      <p className="mt-8 rounded-2xl bg-elevated p-4 text-sm text-muted">After paying, send the payment screenshot to the gym on WhatsApp so they can mark it received. Check the payee name in your UPI app before you pay.</p>
    </main>
  );
}
