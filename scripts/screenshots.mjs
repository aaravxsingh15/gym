// Store/download-page screenshots from a fictional demo gym. Run after `npm run build` with `npm run preview` serving.
import { chromium, devices } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const pad = (n) => String(n).padStart(2, '0');
const day = (off) => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const names = ['Aarav Mehta', 'Priya Sharma', 'Rohan Gupta', 'Sneha Iyer', 'Vikram Singh', 'Ananya Reddy', 'Karthik Nair', 'Isha Kapoor', 'Arjun Patel', 'Meera Joshi', 'Rahul Verma', 'Divya Menon', 'Siddharth Rao', 'Pooja Desai', 'Aditya Kulkarni', 'Neha Bansal', 'Manish Yadav', 'Kavya Pillai', 'Harsh Agarwal', 'Ritika Malhotra', 'Nikhil Chauhan', 'Tanvi Shah', 'Varun Sethi', 'Shreya Das'];
const plans = [['p1', 'Monthly', 30, 1500], ['p2', 'Quarterly', 90, 4000], ['p3', 'Half-yearly', 180, 7000], ['p4', 'Yearly', 365, 12000]].map(([id, name, days, price]) => ({ id, name, days, price, active: true, createdAt: 0 }));
const ends = [22, 3, 1, 0, 45, -4, 60, 6, 12, -12, 80, 2, 150, 33, -2, 18, 5, 90, 27, 40, -20, 70, 14, 200];
const members = [], charges = [], payments = [], checkins = [];
const now = Date.now();
names.forEach((name, i) => {
  const plan = plans[i % 4]; const end = day(ends[i]); const start = day(ends[i] - plan.days + 1);
  const id = `m${i}`; const last = ends[i] >= 0 ? (i % 7 === 3 ? now - 14 * 864e5 : now - (i % 3) * 864e5) : undefined;
  members.push({ id, code: `M${pad(i + 1).padStart(4, '0')}`, name, phone: `98${String(10000000 + i * 734521).slice(0, 8)}`, joinedOn: start, planId: plan.id, startDate: start, endDate: end, notes: i === 0 ? 'Shoulder rehab, avoid overhead press. PT client.' : '', archived: false, lastCheckIn: last, createdAt: now, updatedAt: now });
  charges.push({ id: `c${i}`, memberId: id, amount: plan.price, kind: 'membership', date: start, planId: plan.id, periodStart: start, periodEnd: end, note: plan.name, createdAt: now });
  const short = [1, 5, 9, 16].includes(i) ? 1000 : 0;
  payments.push({ id: `p${i}`, memberId: id, amount: plan.price - short, mode: ['upi', 'cash', 'upi', 'card'][i % 4], date: start, createdAt: now });
  for (let k = 0; k < 18; k++) if (ends[i] >= 0 && (k + i) % 3 !== 0) checkins.push({ id: `k${i}-${k}`, memberId: id, at: now - k * 864e5 - (i * 1.7e6) % 3.6e7, date: day(-k) });
});
// Some collections in previous months for the report chart.
[[-30, 18500], [-60, 22000], [-90, 16500], [-120, 25500], [-150, 19000]].forEach(([o, a], j) => payments.push({ id: `h${j}`, memberId: 'm4', amount: a, mode: 'upi', date: day(o), createdAt: now }));
const leads = [{ id: 'l1', name: 'Gaurav Thakur', phone: '9811122233', source: 'Instagram', interest: 'Weight loss', note: '', followUp: day(0), status: 'new', createdAt: now, updatedAt: now }];
const settings = { id: 'gym', setupDone: true, gymName: 'Iron Paradise Gym', ownerName: 'Demo Owner', phone: '9876543210', address: '', upiId: 'ironparadise@okaxis', upiName: 'Iron Paradise Gym', absentDays: 10, nextCode: 25, lastBackupAt: now,
  tplExpiring: 'Hi {name}, your {gym} membership ends on {date} ({days}). Renew to keep training without a break.{pay}', tplExpired: 'Hi {name}, your {gym} membership ended on {date}. We miss you at the gym! Renew today and get back on track.{pay}', tplDue: 'Hi {name}, a friendly reminder from {gym}: {amount} is pending on your membership.{pay}', tplAbsent: "Hi {name}, we haven't seen you at {gym} for {absent} days. Everything okay? Your membership is active till {date}. See you soon!", tplReceipt: 'Hi {name}, thank you! {gym} received {paid} on {today}. Membership valid till {date}. Pending: {amount}.', tplLead: 'Hi {name}, thanks for your interest in {gym}! Would you like to come in for a free trial session this week?' };
const backup = { format: 'repform-desk-backup', version: 1, exportedAt: now, data: { settings: [settings], plans, members, charges, payments, checkins, leads, reminders: [] } };
mkdirSync('/tmp/claude-0/s/813581875990/scratchpad', { recursive: true });
const file = '/tmp/claude-0/s/813581875990/scratchpad/demo-backup.json';
writeFileSync(file, JSON.stringify(backup));

mkdirSync('public/screenshots', { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ ...devices['Pixel 7'], locale: 'en-IN' });
await p.goto('http://localhost:4173/');
await p.locator('input[type=file]').setInputFiles(file);
await p.getByRole('heading', { name: 'Iron Paradise Gym' }).waitFor();
const shot = async (path, name, act) => { await p.goto(`http://localhost:4173${path}`); await p.waitForLoadState('networkidle'); if (act) await act(); await p.waitForTimeout(300); await p.screenshot({ path: `public/screenshots/${name}.png` }); };
await shot('/', 'dashboard');
await shot('/members/m0', 'member');
await shot('/reminders', 'reminders');
await shot('/checkin', 'checkin', async () => { await p.getByLabel('Find member to check in').fill('sneha'); await p.getByRole('button', { name: /Sneha Iyer/ }).click(); });
await b.close();
console.log('screenshots done');
