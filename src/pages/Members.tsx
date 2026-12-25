import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Plus, Search, Users } from 'lucide-react';
import { Card, Chip, Empty, Header, Page, inputCls } from '../components/ui';
import { Avatar, StatusPill } from '../components/bits';
import type { GymData } from '../lib/hooks';
import { localDate } from '../lib/dates';
import { inr } from '../lib/money';
import { daysLeft, daysLeftLabel, statusOf } from '../lib/membership';
import { fmtMobile } from '../lib/phone';

type F = 'all' | 'active' | 'expiring' | 'expired' | 'dues' | 'archived';
const FILTERS: [F, string][] = [['all', 'All'], ['active', 'Active'], ['expiring', 'Expiring'], ['expired', 'Expired'], ['dues', 'Dues'], ['archived', 'Archived']];

export default function Members({ d }: { d: GymData }) {
  const [sp, setSp] = useSearchParams();
  const f = (sp.get('f') as F) || 'all';
  const [q, setQ] = useState('');
  const today = localDate();
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase(); const digits = t.replace(/\D/g, '');
    return d.members.map((m) => ({ m, s: statusOf(m, today), left: daysLeft(m, today), due: d.dues.get(m.id) ?? 0 })).filter(({ m, s, due }) => {
      if (t && !(m.name.toLowerCase().includes(t) || m.code.toLowerCase() === t || (digits.length >= 3 && m.phone.includes(digits)))) return false;
      if (f === 'all') return s !== 'archived';
      if (f === 'active') return s === 'active' || s === 'expiring';
      if (f === 'dues') return s !== 'archived' && due > 0;
      return s === f;
    });
  }, [d, q, f, today]);

  return (
    <>
      <Header title="Members" sub={`${d.members.filter((m) => !m.archived).length} members`} right={<Link to="/members/new" aria-label="Add member" className="inline-flex h-10 items-center gap-1 rounded-xl bg-accent px-3 text-sm font-semibold text-accent-ink"><Plus size={18} />Add</Link>} />
      <Page>
        <div className="relative"><Search size={18} className="absolute left-3 top-3 text-muted" /><input type="search" aria-label="Search members" className={inputCls + ' pl-10'} placeholder="Name, mobile or member code" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="scroll-x -mx-4 my-3 flex gap-2 px-4">{FILTERS.map(([k, l]) => <Chip key={k} active={f === k} onClick={() => setSp(k === 'all' ? {} : { f: k }, { replace: true })}>{l}</Chip>)}</div>
        {rows.length === 0 ? <Empty icon={<Users />} title={d.members.length ? 'No matching members' : 'No members yet'} body={d.members.length ? 'Try a different search or filter.' : 'Add members to track renewals, dues and attendance.'} /> : (
          <Card className="divide-y divide-line">
            {rows.map(({ m, s, left, due }) => (
              <Link key={m.id} to={`/members/${m.id}`} className="flex items-center gap-3 p-3">
                <Avatar name={m.name} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{m.name} <span className="text-xs font-normal text-muted">{m.code}</span></div>
                  <div className="truncate text-xs text-muted">{fmtMobile(m.phone)} · {daysLeftLabel(left)}</div>
                </div>
                <div className="flex flex-col items-end gap-1"><StatusPill s={s} />{due > 0 && <span className="tnum text-xs font-semibold text-danger">{inr(due)} due</span>}</div>
              </Link>
            ))}
          </Card>
        )}
      </Page>
    </>
  );
}
