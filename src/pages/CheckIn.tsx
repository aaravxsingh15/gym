import { lazy, Suspense, useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Camera, CheckCircle2, Search, XCircle } from 'lucide-react';
import { Button, Card, Header, Page, Section, inputCls } from '../components/ui';
import { Avatar } from '../components/bits';
import type { GymData } from '../lib/hooks';
import { db } from '../lib/db';
import { fmtTime, localDate } from '../lib/dates';
import { inr } from '../lib/money';
import { checkIn, daysLeft, daysLeftLabel, type CheckInResult } from '../lib/membership';
import { parseMemberQr } from '../lib/qr';

const QrScanner = lazy(() => import('../components/QrScanner').then((m) => ({ default: m.QrScanner })));

function beep(ok: boolean) {
  try {
    const a = new AudioContext(); const o = a.createOscillator(); const g = a.createGain();
    o.frequency.value = ok ? 880 : 220; g.gain.value = 0.15; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + (ok ? 0.12 : 0.35));
    navigator.vibrate?.(ok ? 60 : [80, 60, 80]);
  } catch { /* no audio */ }
}

export default function CheckInPage({ d }: { d: GymData }) {
  const [camera, setCamera] = useState(false);
  const [q, setQ] = useState('');
  const [res, setRes] = useState<CheckInResult | null>(null);
  const lastScan = useRef({ text: '', at: 0 });
  const today = localDate();
  const todays = useLiveQuery(() => db.checkins.where('date').equals(today).reverse().sortBy('at'), [today]) ?? [];

  const doCheckIn = useCallback(async (id: string) => {
    const r = await checkIn(id);
    setRes(r); setQ('');
    beep(r.ok && r.status !== 'expired');
  }, []);
  const onCode = useCallback((text: string) => {
    const now = Date.now();
    if (text === lastScan.current.text && now - lastScan.current.at < 4000) return; // same card held in view
    lastScan.current = { text, at: now };
    const id = parseMemberQr(text);
    if (!id) { setRes({ ok: false, reason: 'not-found' }); beep(false); return; }
    void doCheckIn(id);
  }, [doCheckIn]);

  const matches = useMemo(() => {
    const t = q.trim().toLowerCase(); if (!t) return [];
    const dg = t.replace(/\D/g, '');
    return d.members.filter((m) => !m.archived && (m.name.toLowerCase().includes(t) || m.code.toLowerCase() === t || (dg.length >= 3 && m.phone.includes(dg)))).slice(0, 8);
  }, [q, d.members]);

  const r = res;
  const due = r?.ok ? d.dues.get(r.member.id) ?? 0 : 0;
  return (
    <>
      <Header title="Check in" sub={`${todays.length} today`} />
      <Page>
        {camera ? <Suspense fallback={<div className="aspect-[4/3] rounded-2xl bg-black" />}><QrScanner onCode={onCode} /></Suspense> : <Button variant="primary" size="lg" className="w-full" onClick={() => setCamera(true)}><Camera />Scan member QR card</Button>}
        {camera && <Button variant="ghost" size="sm" className="mt-1 w-full" onClick={() => setCamera(false)}>Turn camera off</Button>}

        {r && (
          <Card role="status" className={`mt-4 p-4 ${!r.ok || r.status === 'expired' ? 'border-danger bg-danger/10' : r.status === 'expiring' || due > 0 ? 'border-amber-400 bg-amber-400/10' : 'border-accent bg-accent/10'}`}>
            {!r.ok ? (
              <div className="flex items-center gap-3"><XCircle className="text-danger" size={36} /><div><div className="text-lg font-bold">{r.reason === 'archived' ? 'Member is archived' : 'Not a member card'}</div><div className="text-sm text-muted">Search by name or mobile instead.</div></div></div>
            ) : (
              <div className="flex items-center gap-3">
                {r.status === 'expired' ? <XCircle className="shrink-0 text-danger" size={36} /> : <CheckCircle2 className="shrink-0 text-accent" size={36} />}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-lg font-bold">{r.member.name}</div>
                  <div className="text-sm">{r.status === 'expired' ? <b className="text-danger">Membership {daysLeftLabel(daysLeft(r.member))}</b> : daysLeftLabel(daysLeft(r.member))}{due > 0 && <b className="text-danger"> · {inr(due)} pending</b>}</div>
                  <div className="text-xs text-muted">{r.already ? 'Already checked in today' : 'Checked in'}</div>
                </div>
                <Link to={`/members/${r.member.id}`} className="text-sm text-accent">Open</Link>
              </div>
            )}
          </Card>
        )}

        <div className="relative mb-6 mt-4"><Search size={18} className="absolute left-3 top-3 text-muted" /><input type="search" aria-label="Find member to check in" className={inputCls + ' pl-10'} placeholder="Or search name, mobile, code" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {matches.length > 0 && (
          <Card className="mt-2 divide-y divide-line">
            {matches.map((m) => (
              <button key={m.id} type="button" className="flex w-full items-center gap-3 p-3 text-left" onClick={() => void doCheckIn(m.id)}>
                <Avatar name={m.name} /><div className="min-w-0 flex-1"><div className="truncate font-medium">{m.name}</div><div className="text-xs text-muted">{m.code} · {daysLeftLabel(daysLeft(m))}</div></div>
                <span className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-accent-ink">Check in</span>
              </button>
            ))}
          </Card>
        )}

        <Section title={`Today (${todays.length})`}>
          {todays.length === 0 ? <Card className="p-3 text-sm text-muted">No check-ins yet today.</Card> : (
            <Card className="divide-y divide-line">{todays.map((c) => { const m = d.byId.get(c.memberId); return (
              <Link key={c.id} to={m ? `/members/${m.id}` : '#'} className="flex items-center justify-between p-3 text-sm"><span className="truncate">{m?.name ?? 'Deleted member'}</span><span className="tnum text-muted">{fmtTime(c.at)}</span></Link>
            ); })}</Card>
          )}
        </Section>
      </Page>
    </>
  );
}
