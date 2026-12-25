import { Plus, Trash2 } from 'lucide-react';
import { Button, IconButton, inputCls } from './ui';

export interface PlanDraft { id: string; name: string; days: string; price: string; active: boolean; createdAt: number }

export function PlanEditor({ plans, onChange }: { plans: PlanDraft[]; onChange: (p: PlanDraft[]) => void }) {
  const set = (i: number, patch: Partial<PlanDraft>) => onChange(plans.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_64px_88px_40px] gap-2 px-1 text-xs text-muted"><span>Plan name</span><span>Days</span><span>Price ₹</span><span /></div>
      {plans.map((p, i) => (
        <div key={p.id} className={`grid grid-cols-[1fr_64px_88px_40px] items-center gap-2 ${p.active ? '' : 'opacity-50'}`}>
          <input aria-label="Plan name" className={inputCls} value={p.name} onChange={(e) => set(i, { name: e.target.value })} />
          <input aria-label={`${p.name || 'Plan'} days`} className={inputCls + ' px-2'} inputMode="numeric" value={p.days} onChange={(e) => set(i, { days: e.target.value.replace(/\D/g, '') })} />
          <input aria-label={`${p.name || 'Plan'} price`} className={inputCls + ' px-2'} inputMode="decimal" placeholder="0" value={p.price} onChange={(e) => set(i, { price: e.target.value.replace(/[^\d.]/g, '') })} />
          <IconButton label={`Remove ${p.name || 'plan'}`} className="h-10 w-10" onClick={() => onChange(plans.filter((_, j) => j !== i))}><Trash2 size={18} /></IconButton>
        </div>
      ))}
      <Button size="sm" onClick={() => onChange([...plans, { id: crypto.randomUUID(), name: '', days: '30', price: '', active: true, createdAt: Date.now() }])}><Plus size={16} />Add plan</Button>
    </div>
  );
}

export function validatePlans(plans: PlanDraft[]): string | null {
  const live = plans.filter((p) => p.active);
  if (!live.length) return 'Add at least one plan.';
  for (const p of live) {
    if (!p.name.trim()) return 'Every plan needs a name.';
    const d = Number(p.days);
    if (!Number.isInteger(d) || d < 1 || d > 3650) return `"${p.name}": days must be between 1 and 3650.`;
    const pr = Number(p.price);
    if (p.price === '' || !Number.isFinite(pr) || pr < 0) return `"${p.name}": enter a price (0 is allowed).`;
  }
  return null;
}
export const toPlan = (p: PlanDraft) => ({ id: p.id, name: p.name.trim(), days: Number(p.days), price: Number(p.price), active: p.active, createdAt: p.createdAt });
