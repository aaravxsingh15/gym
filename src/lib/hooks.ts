import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getSettings } from './db';
import { duesMap } from './membership';

/** Stack of open sheets, so the Android back button closes the top one instead of leaving the page. */
const stack: (() => void)[] = [];
export function useBackHandler(active: boolean, onBack: () => void) {
  useEffect(() => {
    if (!active) return;
    stack.push(onBack);
    return () => { const i = stack.lastIndexOf(onBack); if (i >= 0) stack.splice(i, 1); };
  }, [active, onBack]);
}
export function popBackHandler() { const fn = stack.pop(); if (fn) { fn(); return true; } return false; }

/** Everything the screens need, recomputed whenever any table changes. Fine for a few thousand members. */
export function useGym() {
  return useLiveQuery(async () => {
    const [settings, plans, members, charges, payments, leads, reminders] = await Promise.all([
      getSettings(), db.plans.toArray(), db.members.toArray(), db.charges.toArray(), db.payments.toArray(), db.leads.toArray(), db.reminders.toArray(),
    ]);
    plans.sort((a, b) => a.days - b.days);
    members.sort((a, b) => a.name.localeCompare(b.name));
    return { settings, plans, members, charges, payments, leads, reminders, dues: duesMap(charges, payments), byId: new Map(members.map((m) => [m.id, m])) };
  });
}
export type GymData = NonNullable<ReturnType<typeof useGym>>;
