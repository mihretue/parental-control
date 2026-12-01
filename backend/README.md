# Backend: NestJS API

The API behind the parent app, the child-phone app and the admin panel.
Stack: NestJS 11, TypeORM, PostgreSQL 16, Firebase Cloud Messaging and RevenueCat.

## Run it

```bash
cp .env.example .env          # adjust DB settings
npm install
npm run migration:run         # also runs automatically on start
npm run start:dev             # http://localhost:3000
```

- API base: `http://localhost:3000/api/v1`
- Swagger docs: `http://localhost:3000/docs`
- Health: `http://localhost:3000/health`

You can also run the whole stack with `docker compose up --build` from the repo root.

In development, `POST /auth/otp/request` returns the code as `devCode` and logs it, so no SMS
provider is needed. In production the code is never returned.

## Tests

```bash
npm test             # unit tests: rules, plans, alert grouping, time zones, domains
npm run test:e2e     # full flow against PostgreSQL (DB_NAME=guardian_test by default; the DB is wiped)
npm run typecheck
```

## How it fits together

| Area | What it does |
| --- | --- |
| `auth` | Phone/email OTP sign-in for parents; the first sign-in creates the family. Parent JWT and device JWT guards. |
| `families` | `/me`, `/family`, parent push tokens, quiet hours, timezone; co-parent invites and members. |
| `children` | Children, pairing codes, dashboard, usage reports, browsing history, blocked log, rules, lock / unlock / +time. |
| `rules` | Per-child rules, validation, plan limits, and the **effective rules** the phone enforces. |
| `commands` | Lock, unlock, add-time and sync commands, stored until the phone acknowledges them. |
| `device-api` | Everything the child phone calls: pair, config, heartbeat, events, usage, requests, blocklists. |
| `alerts` | Turns phone events into parent alerts, with grouping and quiet hours. |
| `requests` | "More time" and "unblock" requests from the child; parent approves or denies. |
| `blocklists` | Category domain lists (adult, gambling, …) with versions for phone downloads. |
| `billing` | Free/Premium plans, 7-day trial, activation codes, RevenueCat webhook, Chapa web payments. |
| `admin` | Stats, blocklist management, activation codes, manual Premium grants (admin role only). |

### Plans

Defined in `src/billing/entitlements.ts`. Adult and gambling **blocking** is free on every plan.

| | Free | Premium |
| --- | --- | --- |
| Children / devices per child | 1 / 1 | 5 / 3 |
| Schedules | 1 | 20 |
| Blocked apps | 3 | 500 |
| Per-app and category limits | – | ✓ |
| Adult/gambling **alerts**, tamper alerts | – | ✓ |
| Browsing history, blocked-attempts log | – | ✓ |
| Usage reports | today | 90 days |

Endpoints that need Premium answer **402** with `{"code": "PREMIUM_REQUIRED", "feature": "…"}` so
the app can show the upgrade screen. When Premium expires, settings above the Free limits are kept
but not enforced (`effectiveRules`), so they come back if the family renews.

### Alerts

- A blocked attempt in an alerting category (adult and gambling by default) sends a push right away.
- Repeated attempts within 10 minutes are grouped into **one** alert. The parent gets one more push
  when the count reaches 5 ("5 attempts in 10 minutes"), not one per attempt.
- Tamper events (web filter off, app disabled, uninstall attempt) always push, even in quiet hours.
  The filter going from on to off in a heartbeat counts as tamper even if the phone didn't report it.
- Limit-reached and child-request alerts are on all plans.
- During a parent's quiet hours the alert is saved but no push is sent.

Push messages carry `data` (`type`, `category`, `childId`, `count`, `alertId`) so the app can show
them in Amharic or English. `title` and `body` are an English fallback.

## Child-phone contract

1. **Pair:** `POST /device/pair` with `{code, platform, model, pushToken}` → `deviceToken` (no expiry; revoked when the parent unpairs).
2. **Config:** `GET /device/config` on start, on every silent push and about every 15 minutes. It returns the
   effective rules, blocklist versions and pending commands. Keep the last copy so enforcement works offline.
3. **Commands:** apply them, then `POST /device/commands/ack {ids}`. Unacknowledged commands are re-sent.
4. **Blocklists:** `GET /device/blocklists/:category` with `If-None-Match` → newline-separated domains, or 304.
   A block on `example.com` covers its subdomains. The phone's custom allow list wins over categories.
5. **Heartbeat:** `POST /device/heartbeat` about every 5 minutes (battery, locked, filterActive, rulesVersion).
6. **Events:** `POST /device/events` in batches of ≤ 500, each with a unique `clientId`, so re-sending is safe.
   - `site_blocked`: `{domain, category}`. Report every blocked attempt; the server decides whether to alert.
   - `site_visit`: `{domain}`, only when `rules.web.reportVisits` is true.
   - `tamper`: `{meta: {kind: vpn_off | app_disabled | uninstall_attempt | permission_revoked}}`.
   - `limit_reached`: `{appId?, meta: {label}}`.
7. **Usage:** `POST /device/usage {date, apps:[{appId, label, category, minutes}]}`. Send whole-day totals so far;
   the latest value replaces the earlier one.
8. **Apps:** `POST /device/apps {apps:[{appId, label, category}]}` when the installed apps change. The parent
   app reads them from `GET /children/:id/apps` to choose apps to block or limit.
9. **Requests:** `POST /device/requests {type: more_time | unblock_app | unblock_site, minutes?, target?, note?}`.

## Operations

```bash
# Load a public list into a category (check its license first)
npm run blocklist:import -- gambling https://example.org/gambling-hosts.txt hagezi-gambling
npm run blocklist:import -- adult ./lists/local-adult.txt local

# Make someone an admin (they must have signed in once)
npm run make-admin -- 0911223344

# New migration after changing entities
npm run migration:generate -- src/database/migrations/<Name>
```

- **Push:** set `FIREBASE_CREDENTIALS_JSON` to the Firebase service-account JSON. Without it, pushes are only logged.
- **RevenueCat:** in the app, log in to RevenueCat with `appUserID = familyId`. Point the webhook to
  `POST /api/v1/billing/revenuecat/webhook` with the Authorization header set to `REVENUECAT_WEBHOOK_SECRET`.
- **Cleanup:** a daily job removes browsing history older than 90 days and other events and alerts older than 180 days.

### Co-parents (Premium)

The owner creates a code with `POST /family/invites` (valid for 7 days). The second parent signs in and sends
`POST /family/invites/accept {code}`. Their own empty family is removed, and they then see and manage the
same children. Only the owner can invite, delete children or remove members. A co-parent can leave with
`DELETE /family/members/:theirUserId` and gets a new empty family.

### Web payments (Chapa)

`GET /billing/plans` lists the ETB prices. `POST /billing/chapa/checkout {period: monthly | yearly}` returns a
Chapa `checkoutUrl` (telebirr, CBE Birr, M-Pesa, cards). After payment, Premium is granted by whichever
arrives first: the webhook (`POST /billing/chapa/webhook`, signature-checked), Chapa's callback, or the app
polling `GET /billing/payments/:txRef`. Every path re-verifies the payment with Chapa, checks the amount, and
extends Premium only once.

Use this checkout from your **website**. Inside the store apps, Apple and Google require their own billing
(RevenueCat), and the app usually can't link to a cheaper outside price. Check the current store rules before launch.

### SMS login codes

Set `SMS_PROVIDER=afromessage` and the `AFROMESSAGE_*` values to send codes by SMS, in Amharic or English
depending on the parent's language. Email codes are still only logged; add an email provider before offering
email sign-in in production.
