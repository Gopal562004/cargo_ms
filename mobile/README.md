# CargoMS Mobile (React Native / Expo)

Complete mobile companion for **CargoMS** with full multi-portal synchronization across:
- **Cloud Web Portal** (Render API + Neon PostgreSQL)
- **Local Server / Office Wi-Fi** (`http://<LAN-IP>:5000/api`)
- **Desktop Embedded Server** (CargoMS Electron LAN sync)
- **Offline-First Mode** (cached reads + automatic mutation sync queue when back online)

## Quick Start

```bash
cd mobile
npm install
npx expo start
```

Scan the QR code with **Expo Go** on Android or iOS, or press `a` / `i` / `w`.

## Switching / Syncing Portals

1. On the **Login** screen, tap **Change** on the **SYNC PORTAL** pill (or go to **Sync & Settings** after signing in).
2. Choose **Cloud Portal**, **Local Server**, **Desktop Embedded Server**, or enter any custom API URL.
3. Tap **Test & Save** to verify `/api/health` latency.
4. Pull down on any list or tap **Sync All Now** to flush pending offline changes and refresh documents, contacts, templates, and subscription status.

## Included Modules

- **Auth**: Email/Username + Password login, License Key (`CRGO-...`) login, Account Registration, SecureStore token persistence with auto refresh.
- **Dashboard**: Live KPIs (Total Docs, Sales Revenue, Air Freight, Sea Freight), Quick Actions, Recent Documents, Sync Status Banner.
- **Documents**: Search, category filter tabs (Air, EDI, Sea, Commercial), create/edit/duplicate/delete, workflow status transitions, status history, PDF share & print.
- **Tax Invoices & Purchase Bills**: Dynamic line items, HSN/SAC codes, live CGST+SGST / IGST calculations, Sales vs Purchase tabs.
- **Accounting Ledgers**: Tally-style computed balances from synced Sales Invoices and Purchase Bills.
- **Templates & Parties**: Directory synced with `/api/contacts` and `/api/templates`.
- **Master Administration** (`ADMIN` role only): List/create users, assign service permissions, extend subscriptions, regenerate license keys.
- **Settings & Portal Sync**: Dark/Light theme, profile editing, portal URL switcher, offline queue monitor, subscription refresh.

## Backend Note

`server/src/controllers/auth.controller.js` returns `refreshToken` in the JSON response body when the request includes header `x-client-platform: mobile`, enabling persistent mobile token refresh without altering Web cookie security.
