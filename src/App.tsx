import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import { useGym, popBackHandler } from './lib/hooks';
import { exitApp, onNativeBack } from './lib/native';
import { Nav } from './components/Nav';
import { UpdatePrompt } from './components/UpdatePrompt';
import Dashboard from './pages/Dashboard';
import Members from './pages/Members';
import MemberDetail from './pages/MemberDetail';
import MemberForm from './pages/MemberForm';
import CheckInPage from './pages/CheckIn';
import Reminders from './pages/Reminders';
import Setup from './pages/Setup';
import More from './pages/More';

const Leads = lazy(() => import('./pages/Leads'));
const Reports = lazy(() => import('./pages/Reports'));
const Settings = lazy(() => import('./pages/Settings'));
const MemberCard = lazy(() => import('./pages/MemberCard'));
const Pay = lazy(() => import('./pages/Pay'));
const Download = lazy(() => import('./pages/Download'));
const Legal = lazy(() => import('./pages/Legal'));

/** Public pages work without any gym data on the device (members open /pay from WhatsApp). */
const PUBLIC = ['/pay', '/download', '/legal'];

export default function App() {
  const loc = useLocation();
  const nav = useNavigate();
  const data = useGym();
  const isPublic = PUBLIC.some((p) => loc.pathname.startsWith(p));

  // Android back button: close an open sheet first, then go back, and leave the app from Home.
  useEffect(() => onNativeBack(() => { if (popBackHandler()) return; if (loc.pathname === '/') void exitApp(); else nav(-1); }), [loc.pathname, nav]);

  if (isPublic) {
    return (
      <Suspense fallback={null}>
        <Routes>
          <Route path="/pay" element={<Pay />} />
          <Route path="/download" element={<Download />} />
          <Route path="/legal/:doc" element={<Legal />} />
        </Routes>
      </Suspense>
    );
  }
  if (!data) return null;
  if (!data.settings.setupDone) return <Setup />;

  const hideNav = /^\/members\/(new|[^/]+\/(edit|card))/.test(loc.pathname);
  return (
    <>
      <UpdatePrompt />
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Dashboard d={data} />} />
          <Route path="/members" element={<Members d={data} />} />
          <Route path="/members/new" element={<MemberForm d={data} />} />
          <Route path="/members/:id" element={<MemberDetail d={data} />} />
          <Route path="/members/:id/edit" element={<MemberForm d={data} />} />
          <Route path="/members/:id/card" element={<MemberCard d={data} />} />
          <Route path="/checkin" element={<CheckInPage d={data} />} />
          <Route path="/reminders" element={<Reminders d={data} />} />
          <Route path="/leads" element={<Leads d={data} />} />
          <Route path="/reports" element={<Reports d={data} />} />
          <Route path="/settings" element={<Settings d={data} />} />
          <Route path="/more" element={<More />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {!hideNav && <Nav d={data} />}
    </>
  );
}
