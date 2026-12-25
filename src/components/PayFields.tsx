import { Segmented, Field, inputCls } from './ui';
import type { PayMode } from '../lib/types';

export const MODES: { value: PayMode; label: string }[] = [{ value: 'upi', label: 'UPI' }, { value: 'cash', label: 'Cash' }, { value: 'card', label: 'Card' }, { value: 'other', label: 'Other' }];

export function PayFields({ paid, setPaid, mode, setMode, label = 'Paid now (₹)' }: { paid: string; setPaid: (v: string) => void; mode: PayMode; setMode: (m: PayMode) => void; label?: string }) {
  return (
    <>
      <Field label={label}><input className={inputCls} inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value.replace(/[^\d.]/g, ''))} /></Field>
      <div><span className="mb-1 block text-sm text-muted">Payment mode</span><Segmented value={mode} onChange={setMode} options={MODES} /></div>
    </>
  );
}
