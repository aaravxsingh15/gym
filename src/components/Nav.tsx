import { NavLink } from 'react-router';
import { Bell, Home, Menu, ScanLine, Users } from 'lucide-react';
import { buildReminders } from '../lib/reminders';
import type { GymData } from '../lib/hooks';

export function Nav({ d }: { d: GymData }) {
  const count = buildReminders(d.members, d.dues, d.reminders, d.leads, d.settings).length;
  const items = [
    { to: '/', label: 'Home', icon: <Home size={22} />, end: true },
    { to: '/members', label: 'Members', icon: <Users size={22} /> },
    { to: '/checkin', label: 'Check in', icon: <ScanLine size={24} />, big: true },
    { to: '/reminders', label: 'Reminders', icon: <Bell size={22} />, badge: count },
    { to: '/more', label: 'More', icon: <Menu size={22} /> },
  ];
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 backdrop-blur" aria-label="Main">
      <div className="mx-auto grid h-16 max-w-3xl grid-cols-5">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${isActive ? 'text-text' : 'text-muted'}`}>
            {({ isActive }) => (
              <>
                {i.big ? <span className={`flex h-10 w-14 items-center justify-center rounded-2xl ${isActive ? 'bg-accent text-accent-ink' : 'bg-elevated text-text'}`}>{i.icon}</span> : i.icon}
                {!i.big && <span>{i.label}</span>}
                {!!i.badge && <span className="absolute left-1/2 top-1.5 ml-2 min-w-5 rounded-full bg-danger px-1.5 text-center text-[10px] font-bold leading-5 text-white">{i.badge > 99 ? '99+' : i.badge}</span>}
                {isActive && !i.big && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-accent" />}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
