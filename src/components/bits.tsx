import type { ReactNode } from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import type { Status } from '../lib/membership';
import { telLink, waLink } from '../lib/phone';

export function Logo({ size = 28 }: { size?: number }) {
  return <img src="/favicon.svg" width={size} height={size} alt="" className="rounded-lg" />;
}

const STATUS: Record<Status, [string, string]> = {
  active: ['Active', 'bg-accent/15 text-accent'],
  expiring: ['Expiring', 'bg-amber-400/15 text-amber-500'],
  expired: ['Expired', 'bg-danger/15 text-danger'],
  archived: ['Archived', 'bg-elevated text-muted'],
};
export function StatusPill({ s }: { s: Status }) {
  const [t, c] = STATUS[s];
  return <span className={`inline-flex h-6 items-center rounded-full px-2 text-xs font-semibold ${c}`}>{t}</span>;
}

export function Avatar({ name }: { name: string }) {
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  return <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-elevated text-sm font-bold text-muted">{ini || '?'}</div>;
}

export function WaButton({ phone, text, onSent, children = 'WhatsApp', className = '' }: { phone: string; text: string; onSent?: () => void; children?: ReactNode; className?: string }) {
  return (
    <a href={waLink(phone, text)} target="_blank" rel="noopener noreferrer" onClick={() => onSent?.()}
      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 text-sm font-semibold text-[#062d14] active:scale-[0.98] ${className}`}>
      <MessageCircle size={16} />{children}
    </a>
  );
}
export function CallButton({ phone }: { phone: string }) {
  return <a href={telLink(phone)} aria-label="Call" title="Call" className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-elevated"><Phone size={16} /></a>;
}
