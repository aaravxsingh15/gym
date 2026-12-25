# REPFORM Desk

Gym management for Indian commercial and society gyms: members, renewals, dues, WhatsApp reminders with UPI pay links, QR check-in, enquiries and reports. A companion to the [REPFORM](https://repform-three.vercel.app) member workout app.

**Live:** https://repform-desk.vercel.app · **Download:** https://repform-desk.vercel.app/download

## What it does

| Feature | How it works |
|---|---|
| Members & plans | Plans with price and duration; join with discount, joining fee and part payment. Member codes (M0001…). |
| Renewals | Renewal starts the day after the current period ends (or today if lapsed). Paid periods are never shortened. |
| Dues | Pending = all charges − all payments, per member. PT and other charges can be added. |
| WhatsApp reminders | Expiring in 4–7 days, 1–3 days, today, expired (last 30 days), payment pending, not coming (N days), and enquiry follow-ups. One tap opens `wa.me` with the message typed in; the owner presses Send. A sent reminder hides until the next stage. One reminder per member at a time. |
| UPI pay links | Messages include `https://<app>/pay?pa=…&am=…`, a public page that opens the member's UPI app (`upi://pay`) or shows a QR. Money goes straight to the gym's UPI ID. **The gym marks the payment received manually after checking its UPI app**; there is no payment gateway. |
| QR check-in | Each member gets a QR card image (share on WhatsApp). The desk scans with the phone camera (BarcodeDetector, or jsQR on iPhone). One check-in per member per day; expired members and dues are flagged on scan. Search by name, mobile or code also works. |
| Enquiries | Walk-ins and Instagram leads with source, follow-up date and status; convert to a member in one tap. |
| Reports | Monthly collections (UPI/cash/card), joins, renewals, check-ins, 6-month chart, pending dues list; CSV export of members, payments and charges. |
| Backup | JSON backup/restore (validated, all-or-nothing). Dashboard nags if no backup in 7 days. |

## Important limits (beta)

- **Data is stored only on the device** (IndexedDB). Use one front-desk device and download backups weekly. No multi-device sync yet.
- No staff logins or PIN lock yet; anyone holding the unlocked device can see revenue.
- WhatsApp messages are sent manually (wa.me links), not via the WhatsApp Business API.
- Membership freeze is done by editing the end date.

## Develop

```bash
npm install
npm run dev
npm test          # unit tests (Vitest)
npm run build && npm run e2e   # end-to-end (Playwright)
```

## Android

Capacitor 9, app ID `com.repform.desk`. Signing reads `android/keystore.properties` or the `REPFORM_KEYSTORE_*` env vars (never committed). The APK on the download page is `public/downloads/repform-desk.apk`.

```bash
npm run build && npx cap sync android
cd android && ./gradlew assembleRelease bundleRelease
```

## Deploy

Vercel (static). `vercel.json` serves the APK with the Android content type. `VITE_PUBLIC_APP_URL` in `.env.production` is used for pay links and the download QR, including inside the Android app.
