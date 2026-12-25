import { Link } from 'react-router';
import { BarChart3, ChevronRight, Download, Settings, UserPlus } from 'lucide-react';
import { Card, Header, Page } from '../components/ui';

export default function More() {
  const items = [
    { to: '/leads', icon: <UserPlus />, t: 'Enquiries', s: 'Walk-ins, trials and follow-ups' },
    { to: '/reports', icon: <BarChart3 />, t: 'Reports', s: 'Collections, dues, exports' },
    { to: '/settings', icon: <Settings />, t: 'Settings', s: 'Gym details, plans, messages, backup' },
    { to: '/download', icon: <Download />, t: 'Install the app', s: 'Android APK, iPhone, other devices' },
  ];
  return (
    <>
      <Header title="More" />
      <Page>
        <Card className="divide-y divide-line">{items.map((i) => (
          <Link key={i.to} to={i.to} className="flex items-center gap-3 p-4"><span className="text-muted">{i.icon}</span><div className="flex-1"><div className="font-medium">{i.t}</div><div className="text-sm text-muted">{i.s}</div></div><ChevronRight className="text-muted" /></Link>
        ))}</Card>
        <p className="mt-6 text-center text-xs text-muted">REPFORM Desk v{__APP_VERSION__}</p>
      </Page>
    </>
  );
}
