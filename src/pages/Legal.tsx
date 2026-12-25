import { Link, useParams } from 'react-router';

const DOCS: Record<string, { title: string; body: string[] }> = {
  privacy: { title: 'Privacy policy', body: [
    'REPFORM Desk stores all gym data (members, phone numbers, payments, check-ins, enquiries) only on the device where you use it, in the browser\'s or app\'s local storage. We do not run servers that receive this data.',
    'When you tap WhatsApp, the app opens WhatsApp with a message you can review before sending. When a member opens a payment link, the UPI ID, payee name and amount are in the link itself; the payment happens in their UPI app, not in REPFORM Desk.',
    'The app has no ads, analytics or trackers. The website is hosted on Vercel, which keeps standard server logs (such as IP address and time of request) for security.',
    'As the gym, you are responsible for your members\' data on your device: get their consent to store their phone number and message them, keep the device locked, and delete members who ask you to.',
    'Uninstalling the app or clearing browser data deletes everything on the device. Keep your own backups.',
  ] },
  terms: { title: 'Terms of use', body: [
    'REPFORM Desk is provided free during the public beta, as is, without warranty. Keep regular backups; we cannot recover data from your device.',
    'Payment links and reminders are a convenience. Always confirm money has arrived in your bank or UPI app before marking a payment received. You are responsible for the messages you send and for following WhatsApp\'s and your payment provider\'s terms.',
    'Do not use the app to send spam or messages people have not agreed to receive.',
  ] },
};

export default function Legal() {
  const { doc = '' } = useParams();
  const d = DOCS[doc] ?? DOCS.privacy;
  return (
    <main className="safe-top mx-auto max-w-2xl px-5 py-10">
      <Link to="/download" className="text-sm text-accent">← REPFORM Desk</Link>
      <h1 className="mt-4 text-3xl font-black">{d.title}</h1>
      <p className="mt-1 text-sm text-muted">Last updated 25 December 2026</p>
      {d.body.map((p) => <p key={p} className="mt-4 leading-relaxed">{p}</p>)}
    </main>
  );
}
