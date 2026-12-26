# MEDORA CLINICS development log

Status words: **Tested** (implemented and covered by automated tests), **Implemented** (works, checked by hand, no automated test yet), **Awaiting credentials** (code path exists, external service not connected), **Planned** (later release).

## 2026-12-26 · New dashboard home

rami wanted the first screen to look like a modern card dashboard he saw (dark green header, big number tiles, a weekly bar chart, the team with round photos, soft motion). Only the dashboard home changes; the other pages keep their look.

| Item | Status |
|---|---|
| `/dashboard/summary` also returns today's no-shows, bookings per day this week (Monday first, workspace time zone), money received this week in USD with the same days last week (only for people with `finance.view` or `payment.register`; row-level security keeps a doctor to their own), and the workspace's doctors with today's hours, appointments, "with a patient" and "off" (leave, holiday or a public holiday that is on) | Tested (API) |
| Dark green header with the day's progress bar; glass only on the header, so cards people read all day stay solid white | Implemented, not yet checked by hand |
| Tiles: today's appointments, waiting now (with the next appointment), no-shows today, income this week (or new patients / pending confirmations for people who do not handle money); numbers count up | Implemented |
| Bookings this week chart (today in solid green) and Team today (initials in coloured circles, green dot in today, amber with a patient) | Implemented |
| Motion is plain CSS (no new package) and stops for people who ask their phone for less motion; English, French and Arabic, right to left in Arabic | Implemented |

Decisions:
- Staff have no profile photos yet, so the team row shows initials. Photos would need an upload on the profile page.
- Income counts payments received, not invoices, the same way the Finance page does.

## 2026-12-25 · Lebanese public holidays from caldays

Clinics typed every public holiday in by hand, one doctor at a time. The list now comes from caldays (free, no key, data under CC BY 4.0) and applies to the whole workspace.

| Item | Status |
|---|---|
| 019 migration: public holidays per workspace (day, name, on or off), readable by members, changed by people with `org.manage` | Tested (API) |
| Settings → Availability: "Get holidays from caldays" / "Update from caldays", a switch per holiday, the caldays credit and licence link | Implemented, not yet checked by hand |
| A holiday that is on removes every doctor's free slots that day (workspace time zone); one turned off leaves the day open | Tested |
| Holidays typed in by hand (breaks, holidays, leave) are never changed by a fetch | Tested |
| A fetch keeps what staff turned off or on; a future date caldays no longer lists (a moved Eid) is removed unless staff changed it | Tested |
| caldays down or sending something unexpected: nothing changes, the page says to try later | Tested (stand-in server) |

Decisions:
- caldays leaves out Armenian Christmas (6 January), the Annunciation (25 March) and Orthodox Good Friday and Easter; the page says so, and clinics add them by hand. Islamic dates follow the moon sighting and can move by a day; the page says to check them.
- caldays serves the current year only, so the list is fetched when someone presses the button. Nothing fetches on a schedule yet.
- Lebanon only for now (`HOLIDAY_COUNTRY`, default `lb`). Names come as caldays sends them.

## 2026-12-22 · Paid extras per clinic, and stock management

rami sells MEDORA as a monthly subscription with extras ($25 per feature, $100 for the patient app), so each extra needs its own switch, and stock is a new extra.

| Item | Status |
|---|---|
| 018 migration: feature switches per workspace over the plan, monthly price per extra, three new features (laboratory, session packages, stock); "advanced analytics" is now "Reports and Excel export" and really controls the Reports screen | Tested |
| Admin console: switches on each workspace's page (audited, in the history), prices of extras on the Plans page | Tested (API), screens checked by hand |
| Subscription price = plan + extras the plan does not include (12 months when yearly); a negotiated price replaces all of it | Tested |
| Clinic's Subscription page lists extras and prices, with a link to ask MEDORA | Implemented |
| Stock: items, batches with lot and expiry, deliveries, use, write-offs, counts, full history; first-expiring first; never below zero; expired batches are not used | Tested |
| Low-stock notification (once per crossing) to people who manage stock; "Stock to check" on the dashboard | Tested (notification), dashboard checked by hand |
| Permissions `stock.use` and `stock.manage`, given to current staff by role | Tested |
| English, French and Arabic screens; synthetic stock in the demo | Implemented |

Decisions:
- Existing Solo workspaces lose reports, new laboratory results, new session packages at the upgrade until the extra is switched on. Records already on file stay visible, and sold packages can still be used.
- Plan prices are unchanged ($19, $49, $149). They do not match the $70 and $139 offer yet; rami decides.
- Stock is one list per workspace: no per-location stock, no link to patients, and deliveries do not create an expense.

## 2026-12-22 · Agreement before the public demo opens

| Item | Status |
|---|---|
| Confidentiality and privacy agreement for demo visitors, in English, French and Arabic (`packages/shared/src/demo-terms.ts`) | Implemented. Not reviewed by a lawyer yet |
| Pop-up on every page of a demo server until the visitor gives a name and agrees; can be reopened from the demo strip | Implemented |
| The API and the live channel refuse everything on a demo server without the signed agreement cookie (30 days, tied to the agreement version) | Tested |
| Each agreement is stored in `demo_access.agreements` and survives "Reset demo" | Tested |

## 2026-11-26 · Release 8c: clinic functions matched to ITIG Clinic (part 3 of 4)

rami chose to build the inbox handover and WhatsApp refill requests first, and to leave the AI receptionist for later. Test run at end of session: all suites passing (tenant isolation 126 of 126, shared package 13 of 13, API end-to-end 88 of 88 with 3 new). Web production build passes. Browser check on the demo clinic with simulated incoming WhatsApp messages: inbox flags, take over, renewal request card, renew; no console errors.

| Item | Status |
|---|---|
| 014 migration: conversation handover (automatic or handled by the team, "needs a person" flag with the reason), refill requests with row-level security, inbound handling | Tested |
| Inbox: "Needs a person" filter and badge (unknown number, asked for a person, message the clinic cannot answer automatically, renewal without a prescription); Take over (assigns to me, stops automatic handling); Hand back to automatic; replying also takes the conversation over | Tested |
| Refill requests: a WhatsApp message asking to renew (English, French, Arabic keywords) creates a request for the patient's latest prescription and tells its doctor; the front desk can also ask from the inbox or the patient file. The prescribing doctor renews (a new issued prescription with the same medications) or declines with a reason that stays in the file | Tested |
| Patient told by WhatsApp when a request is received, renewed or declined, with no medication names, only with consent and inside message hours; otherwise the team is told to let the patient know | Tested |
| Demo data: a renewal request waiting for Dr Karim | Implemented |

Decisions:
- Automatic handling today means recognising renewal requests and opt-outs; every other message is flagged for a person. An AI receptionist would plug into the same automatic mode later.
- A renewal copies the last issued prescription. Changing doses means declining and writing a new prescription.

## 2026-11-26 · Release 8b: clinic functions matched to ITIG Clinic (part 2 of 4)

Test run at end of session: all suites passing (schema smoke test, tenant isolation 126 of 126, shared package 13 of 13, API end-to-end 85 of 85 with 4 new). Web production build passes. Browser check with synthetic data on a demo-mode server: reset, view as owner, doctor, front desk and patient, reports (screen, print and phone width), visits, month calendar; no console errors.

| Item | Status |
|---|---|
| Month view on the calendar: appointment count and first names per day; a click opens the day | Implemented |
| Reports screen: appointments booked, completed, no-show rate, cancellations, walk-ins, new patients, patients seen; per doctor, per service, per day; most frequent diagnoses (only for those with clinical access); money figures from the finance overview for those allowed. Export to Excel (CSV with accents and Arabic kept) and print or save as PDF | Tested (API), Implemented (export) |
| Clinic-wide visits list: date, patient, doctor, complaint, diagnoses, draft or signed; search by patient, complaint, diagnosis or ICD code; filter by dates and doctor | Tested |
| Demo mode (`DEMO_MODE=true`, separate server): view the synthetic clinic as any role without a password, switch role from a strip in the app, reset the demo; reset refuses a database with any non-demo account | Tested |

## 2026-11-26 · Release 8a: clinic functions matched to ITIG Clinic (part 1 of 4)

Test run at end of session: all suites passing (schema smoke test, tenant isolation 126 of 126, shared package 7 of 7, API end-to-end 77 of 77 with 9 new). Web production build passes. Browser check with synthetic data: settings, outstanding balances, prescriptions, calendar, day sheet and emergency access screens open with no console errors.

| Item | Status |
|---|---|
| 013 migration: clinic rules on the workspace (patient sharing between doctors, overbooking, doctors manage absences, phones on the day sheet, message hours), legal name and tax ID, doctor Order and NSSF numbers, note template | Tested |
| Outstanding balances: list of patients who owe, since when, collected and forgiven this month; forgive a balance (all or part) with a reason, shown on the invoice | Tested |
| Clinic-wide prescription list with search and status tabs; each prescription prints in English, French or Arabic; Order and NSSF numbers on the printout | Tested |
| Emergency access: a doctor opens one patient they cannot normally see, by exact patient number or phone, with a reason; access lasts 12 hours, is audited and listed for the owner | Tested |
| Message hours: reminders and other automatic WhatsApp messages leave only inside the clinic's hours, in its time zone | Tested |
| Deliberate overbooking with a reason, when the clinic allows it; marked on the calendar | Tested |
| Printed day sheet per doctor, for working through an outage | Tested |
| SOAP note template per doctor | Implemented |

## 2026-11-26 · Specialty packs: cardiology, endocrinology, gynecology and obstetrics

The first three specialty packs from the per-specialty feature plan, in the order rami chose. Test run: shared package 13 of 13 (6 new), API end-to-end 72 of 72 (4 new in `specialty-packs.test.ts`). The web production build passes. Screens were checked by hand with synthetic patients (`docs/screenshots/7` to `10`).

| Item | Status |
|---|---|
| Trend charts in the specialty engine: a section can declare `chart: { rows, series }` and gets one small chart per value, with a default target band and the out-of-range points in red | Tested (schema check), screens checked by hand |
| Cardiology: blood pressure, heart rate and weight log with trends; CHA₂DS₂-VASc and HAS-BLED calculated from the risk questions and the patient's age and sex; anticoagulant and INR log with the patient's own INR target; ejection fraction trend; devices and procedures with next check | Tested |
| Endocrinology now has its own full preset: diabetes type and treatment, lab results with trends (HbA1c, fasting glucose, LDL, triglycerides, TSH, free T4, creatinine, urine albumin), eGFR by CKD-EPI 2021, insulin regimen with total daily dose and units/kg, complication screening with recalls, thyroid; new endocrine examination form (diabetic foot, thyroid, glucose today) | Tested |
| Obstetrics: pregnancy timeline (week, trimester, due date), routine tests and vaccines by week with done / due / overdue status (anti-D only when Rh negative), next prenatal visit by the 4 / 2 / 1-week rule, risk flags, BP, weight and fundal height trends; gynecology: next Pap smear after 3 years | Tested |
| Dashboard follow-up cards per specialty: high BP at last reading, INR tests due, device checks, diabetes recalls, prenatal follow-ups, Pap smear recalls | Tested |
| Widget, recall and schedule wording in English, French and Arabic | Implemented |

Decisions:
- Target ranges are general defaults (for example HbA1c ≤ 7%, BP 90–140 / 60–90); only INR uses a per-patient target so far. Per-patient or per-doctor targets for the other values are a follow-up.
- The prenatal schedule follows common international practice. It is not yet checked against the Lebanese Ministry of Public Health protocol.
- Calculated scores support the doctor's decision and are labelled as such; nothing is prescribed automatically.

## 2026-11-25 · Release 7: launch readiness (security, performance, backups, packaging)

Test run at end of session: all suites passing (schema smoke test, tenant isolation 126 of 126, shared package 7 of 7, API end-to-end 68 of 68 with 12 new security and permission tests). Web production build passes. Browser smoke test: 170 checks passed on the development servers and 140 on the Docker stack (desktop, Android and iPhone screen sizes, English and Arabic, every role).

**Nothing is deployed.** The hosting decision is still open. Everything needed to run MEDORA on one server is in `deploy/`, and that stack was built and run end to end inside the development container.

| Item | Status |
|---|---|
| Security test: every API route is found automatically and called without a session (401), without a workspace, with another workspace (refused) and, for admin routes, as a normal user (403). New routes are covered without editing the test | Tested |
| Permission matrix: each role's default permissions checked against real endpoints; permission changes apply at once; a user cannot grant what they do not hold | Tested |
| Rate limits per address in the database (sign-in 20 per 5 min, registration and password reset 10 per hour, invitation previews 60 per 10 min); answers 429 and fails open if the limiter itself fails | Tested |
| Security headers on the API (no caching of personal data, no framing, strict CSP, HSTS in production) and on the web app (Content Security Policy, no framing); no framework or stack details leak in errors | Tested |
| Performance with 20,000 synthetic patients: row-level security permission lookups cached per transaction (patient search 3.9 s to 0.17 s, dashboard 20 s to 0.22 s); new indexes; every screen under 1 s at p95 with 10 concurrent requests. Results in `docs/launch/performance.md` | Tested (`perf/run.mjs`) |
| Encrypted backups (`ops/backup.sh`): database dump, document files, checksums and row counts, AES-256 with a passphrase, retention; restore (`ops/restore.sh`) verifies checksums and every table's row count; monthly restore drill (`ops/restore_test.sh`) also checks a wrong passphrase is refused | Tested (drill run on the dev database and inside the Docker stack) |
| Browser and phone smoke test (`e2e/smoke.mjs`): signs in through the form as each role and opens their main screens; fails on error pages, console errors, sideways scrolling on phones or a missing right-to-left layout in Arabic. iPhone is emulated in Chromium; Safari itself was not run | Tested |
| Docker packaging: API, web (Next.js standalone) and backup images; Compose stack with PostgreSQL, one-off migrations, Caddy with automatic HTTPS, nightly backups; env template; server guide `deploy/README.md` | Tested locally (built, started, seeded, smoke test, encrypted upload, restore drill). Real server and certificate **Awaiting decision** (hosting) |
| Calendar: overlapping appointments of different doctors now sit side by side; the doctor filter's "All doctors" is translated | Implemented (found by the smoke test screenshots) |
| Live updates (WebSocket) use the same address as the site behind the reverse proxy | Implemented |
| User acceptance checklist and go-live list for rami: `docs/launch/UAT-checklist.md` | Delivered for review |

Decisions:
- The production stack is one server with Docker Compose, matching the recommended hosting option; managed database or cloud services can replace the `db` service later without code changes.
- The platform admin cannot use the admin console in production until two-factor sign-in is on; the demo seed's admin step therefore stops there in production mode, which is intended.

## 2026-11-25 · Release 6: commercial platform (plans, subscriptions, super admin)

Test run at end of session: all suites passing (schema smoke test, tenant isolation 126 of 126 with 15 new, shared package 7 of 7, API end-to-end 56 of 56 with 9 new commercial tests). Web production build passes. Browser check with synthetic data: the MEDORA admin goes through overview, workspaces, a workspace's subscription, plans, support (answers a request) and settings. The center owner sees the subscription page and the answer to their request. Dr Nour's practice on the Solo plan has no Finance, Insurance or WhatsApp menus, and the subscription page shows in Arabic. No console errors.

**No online card payments.** Taking card payments needs a payment provider account (for example Stripe or a Lebanese acquirer), so it is **Awaiting credentials**. Until then MEDORA records payments it receives (bank transfer, cash, OMT, Whish, cheque) in the admin console, and each payment renews the subscription for the months it covers.

| Item | Status |
|---|---|
| 010 migration: plans with prices, limits and features stored as data; one subscription per workspace with an event history; subscription payments; support requests; platform settings | Tested (15 new isolation checks) |
| Free trial for every new workspace (14 days by default, plan by workspace kind, both configurable) | Tested |
| Plan features enforced by the API: finance (expenses, commissions, overview), insurance, WhatsApp, patient app invitations, departments, specialty customization. Invoices, payments and exchange rates stay in every plan. The web app hides menus and tabs the plan does not include | Tested (API), Implemented (UI) |
| Plan limits (doctors, other staff, locations, patients) enforced by database triggers, whatever the caller | Tested |
| Inactive subscription (trial ended, expired after the grace days, cancelled, suspended): records stay readable, every change is refused with 402, except the subscription and support pages. A banner tells everyone why | Tested (API), Implemented (UI) |
| Workspace subscription page: plan, status, trial days left, usage against limits, plan comparison, monthly or yearly billing, upgrade, downgrade (refused when usage does not fit), cancel at period end (a trial ends at once), resume, payments and history | Tested (API), Implemented (UI) |
| Super-admin console (`/admin`): overview (workspaces, monthly recurring revenue, trials ending, active users, payments, usage, sign-ups per month), workspaces with filters, workspace detail (edit plan, status, trial end, paid-until, negotiated price; record and refund payments; suspend and reactivate), users (search, suspend, reactivate; sessions end at once), plans editor, support inbox, platform settings (trial length, grace days, trial plans, open or close sign-ups) | Tested (API), Implemented (UI). English only (internal tool) |
| The super admin never sees patient or clinical records: the console reads only through functions that return workspace metadata and counts | Tested |
| Platform admins are made only from the server (`node db/platform_admin.js grant|revoke|create`), never through the API. In production they must use two-factor sign-in (`ADMIN_REQUIRE_MFA=true` turns this on in development too) | Tested (grant), Implemented (MFA rule) |
| Support requests between users and MEDORA, private to the requester | Tested |
| Online card payments, automatic invoices for subscriptions, emailed receipts and trial reminders | Payments and email **Awaiting credentials**; invoices for subscriptions **Planned** |
| Enterprise: several branches (no location limit), dedicated configuration (negotiated price, custom plans) | Implemented. Custom integrations (API keys, webhooks for clients) **Planned** |
| Editing specialty presets from the console | **Planned** (presets stay versioned in the repository and are published with `npm run db:presets`) |

Decisions:
- New practices start on Professional and centers on Medical Center during the trial so they can try everything; they choose a plan afterwards.
- A workspace whose trial or subscription lapses is never locked out of its records: medical records must stay readable. Only changes stop.
- Raising the price of a plan applies from the next payment; a negotiated price per workspace overrides the plan price.

## 2026-11-25 · Release 5: mobile app and patient portal

Test run at end of session: all suites passing (schema smoke test, tenant isolation 111 of 111 with 10 new, shared package 7 of 7, API end-to-end 47 of 47 with 9 new patient-app tests). Web production build passes. Browser check with synthetic data on an iPhone-sized screen and on desktop: the patient signs in and lands in the patient app, sees their request, switches to Arabic (right-to-left); the receptionist sees the request on the dashboard and books it; the patient then sees it booked. No console errors.

**Built as an installable web app (PWA), not as App Store / Play Store apps.** It installs from the browser to the home screen on Android and iPhone, works full screen and receives push notifications. Native store apps are Planned (they need Apple and Google developer accounts).

| Item | Status |
|---|---|
| 009 migration: patient accounts, portal invitations, appointment requests, push subscriptions; the patient side reads only through `portal_*` functions limited to the signed-in patient's own records | Tested (10 new isolation checks) |
| Inviting a patient from the patient file: a single-use link valid 7 days; sign-up must use the invited email; staff of that workspace cannot join as its patient; access can be removed | Tested (API), Implemented (UI). Email delivery of the link **Awaiting credentials**: staff copy the link and share it (for example on WhatsApp) |
| Patient app: next visit, appointments (upcoming and past), cancel online until 2 hours before, visit requests with preferred date and time, prescriptions the doctor shared, shared documents (open or download, audited), contact details, clinic message language, WhatsApp consent recorded as the patient's own choice | Tested (API), Implemented (UI) |
| Staff side: appointment requests on the dashboard; booking creates a confirmed appointment (double booking still refused) and queues the WhatsApp confirmation; declining sends the patient a note | Tested (API), Implemented (UI) |
| Installable app: manifest, icons (including maskable and Apple touch icon), service worker with an offline notice. API responses and pages are never cached on the device because they hold personal data | Implemented |
| Web Push: real VAPID-signed, encrypted pushes to the browser push services; texts are generic (never medical details) in the user's language; dead subscriptions removed; one push per notification even with several API instances | Tested against a local push service stand-in. Production needs `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY` and `WEB_PUSH_SUBJECT` (without them in production push is off) |
| Native iOS and Android apps, online payment from the app, chat with the clinic inside the app | **Planned** |

Decisions:
- One account can be both staff somewhere and a patient elsewhere. Staff land on their workspace (the patient app has a link back); accounts with only patient records land on `/portal`.
- A patient linked to several clinics sees each clinic's records side by side; nothing is merged between clinics.
- In development the API derives fixed VAPID keys so push works without setup; production refuses to push until real keys are set.
- iPhone receives web push only when the app was added to the home screen (Apple's rule); the app says so.

## 2026-11-25 · Release 4: communication (WhatsApp, reminders, inbox, live notifications)

Test run at end of session: all suites passing (schema smoke test, tenant isolation 101 of 101, shared package 7 of 7, API end-to-end 38 of 38 of which 11 are new messaging tests). Web production build passes. Browser click-through with synthetic data: owner connects a number (refused by Meta, shown as awaiting credentials), automatic messages, outbox; receptionist records consent and sends from the patient file. No console errors.

**WhatsApp is not connected to Meta in this build.** Everything on our side is built and tested against a local stand-in that answers like the Cloud API (same URLs, bearer token, request and response shapes, webhook signatures). Real sending needs, per clinic, a Meta WhatsApp Business number (phone number ID and a system-user access token) and, for the platform, a Meta app (`WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`) with the webhook pointed at `/api/webhooks/whatsapp`. Until a number passes the connection test it stays "awaiting credentials" and nothing is sent.

| Item | Status |
|---|---|
| 008 migration: WhatsApp numbers (per doctor or per workspace), templates, automation settings, consent with history, scheduled-message queue, conversations and messages, all with workspace-pinned row-level security | Tested (17 new isolation checks) |
| Connecting a number: token stored encrypted (AES-256-GCM), never readable by the API role or returned; "connected" only after Meta accepts the id and token | Tested against the stand-in. **Awaiting credentials** for real Meta numbers |
| Sending through the Cloud API: approved templates with variables in a fixed order per purpose, free text only inside Meta's 24-hour window | Tested against the stand-in. **Awaiting credentials** |
| Webhook: URL verification, X-Hub-Signature-256 check, incoming messages, delivery statuses (sent, delivered, read, failed; never backwards), Meta retries ignored | Tested against signed synthetic payloads. **Awaiting credentials** (app secret and verify token) |
| Automatic messages: confirmation, reminder before the visit (24 h by default), reminder on the day (2 h), rescheduling and cancellation notices, follow-up reminder from the follow-up date in a signed consultation. All off until the workspace switches them on | Tested |
| Manual messages from the patient file: follow-up, vaccination (with due date), treatment, payment reminder (from an invoice, skipped once paid), and clinic announcements to every consenting patient | Tested (API), Implemented (UI) |
| Automatic vaccination schedules and treatment reminders computed from prescriptions | **Planned**. Sent by hand from the patient file for now |
| Patient consent: off by default, recorded by staff with history; a reply of STOP (or ARRET, إلغاء) switches it off and cancels waiting messages | Tested |
| Every message records why it was not sent (no consent, no number, not connected, visit changed, no approved template, already paid) | Tested |
| Default texts in English, French and Arabic with no medical details; each workspace can edit them and add its approved Meta template name | Tested (API), Implemented (UI) |
| Inbox: unanswered, assigned to me, open, closed; conversation view with delivery status, reply, assign, close, link an unknown number to a patient; doctors see only their own number's conversations | Tested (API), Implemented (UI) |
| Live notifications: new notifications and inbox activity pushed over the WebSocket (ids only; data is fetched again under row-level security); bell and inbox update without reload | Tested (events), Implemented (UI) |
| Background sender in the API process (every 30 s), safe with several API instances (rows claimed with SKIP LOCKED), retries an interrupted send at most 3 times | Tested (sending), Implemented (recovery after an interrupted send) |
| SMS and email reminders | **Planned** (email **Awaiting credentials** as before) |

Decisions:
- Center owners now get the WhatsApp permission by default (they connect the center number). Receptionists and assistants get it when an administrator grants it; the demo seed grants it to the receptionist.
- Phone numbers without a country code are treated as Lebanese (961), configurable with `WHATSAPP_DEFAULT_COUNTRY_CODE` in the API. The same rule is used to match incoming numbers to patients; an incoming number matching more than one patient stays unlinked.
- Reminders whose time passed more than an hour ago (for example after downtime) are not sent late.

## 2026-11-25 · Release 3: finance and insurance

Test run at end of session: all suites passing (schema smoke test, tenant isolation 84 of 84, shared package 7 of 7, API end-to-end 27 of 27). Web production build passes. Browser click-through with synthetic data: receptionist billing list, invoice, payment and receipt; owner finance dashboard; insurance desk claim from draft to reimbursed; patient file billing and insurance tabs; Arabic layout. No console errors or failed API calls.

| Item | Status |
|---|---|
| 007 migration: invoices, items, payments, credit notes, exchange rates, expenses, commissions, insurers, policies, claims, with workspace-pinned row-level security | Tested (29 new isolation checks) |
| Invoices: draft, edit, issue (gap-free number at issue), void only when unpaid, from an appointment (fills the service or consultation fee, one invoice per visit) or from the patient file | Tested (API), Implemented (UI) |
| Issued invoices and payments cannot be changed or deleted (database triggers); corrections by credit note (CN- numbers) and refunds (negative payments linked to the original) | Tested |
| Payments in USD or LBP by cash, card, bank transfer, Whish or OMT, converted at the rate saved on the invoice; overpayment refused; each payment gets a receipt number | Tested. No payment gateway is connected: card, Whish and OMT are recorded by hand, not charged online |
| Exchange rate history per workspace, never rewritten; each invoice and payment keeps the rate it used | Tested |
| Printable invoice (A4) with insurance share and patient share, and receipt (A5); PDF via the browser | Implemented |
| Finance dashboard: day, week, month, year; received by method and by source, invoiced, outstanding, expenses, net; per doctor (doctor share and center share from the commission % frozen on each invoice) and per department | Tested (API), Implemented (UI) |
| Doctors in a center see only their own invoices and figures; center finance staff see the whole workspace | Tested |
| Expenses with categories, shared (center) or per doctor, soft delete only | Tested |
| Doctor commission % per center doctor, applied to invoices issued afterwards | Tested |
| Insurers: platform directory (NSSF) plus each workspace's own; policies on the patient file with coverage %, ceiling, covered and excluded services, validity | Tested (API), Implemented (UI) |
| Claims: prepared from an issued invoice (default amount = coverage % of the lines marked for insurance), submitted, approved / partially approved / rejected, reimbursed (records an insurance payment and receipt) | Tested. Attaching supporting documents from the patient file: Implemented |
| Electronic claim submission to NSSF or private insurers | **Planned**. No insurer API is connected; claims are tracked here and sent by the clinic, and the screen says so |
| Tax engine / e-invoicing to the Ministry of Finance | **Planned**. Tax is a manual amount per invoice for now |

Decisions:
- Numbers are assigned at issue, not at draft, so there are no gaps from deleted drafts. A voided invoice keeps its number.
- Amounts in reports are converted to USD at each transaction's own saved rate, so past figures never move when today's rate changes.
- Center owners do not get insurance or payment permissions by default; the demo seed adds an insurance desk account (sami@demo.medora) for that.

## 2026-11-25 · Release 2: consultations, prescriptions, medical documents

Test run at end of session: 94 of 94 passing (schema 9, tenant isolation 55, shared package 7, API end-to-end 23). Web production build passes. Browser click-through with synthetic data as Dr Nour: start consultation from the waiting room, vitals, pediatric examination form, diagnosis, prescription from the catalog, issue, upload a PDF, sign, addendum, print page; Arabic layout; assistant view. No console errors.

| Item | Status |
|---|---|
| 006 migration: workspace-pinned row-level security for consultations, addenda, diagnoses, prescriptions, items, templates, medication catalog and documents; cross-workspace composite foreign keys | Tested (20 new isolation checks) |
| Consultations: start from an appointment (one per visit, moves the patient out of the queue) or from the patient file; chief complaint, vitals, notes, examination text, treatment plan, follow-up | Tested (API), Implemented (UI) |
| Specialty examination forms for the 7 specialties, versioned like the profile templates; data validated against the version the consultation opened with | Tested |
| Diagnoses with optional ICD-10 code and a primary diagnosis | Tested |
| Signing: signed consultations, their diagnoses and issued prescriptions cannot be changed or deleted (enforced by database triggers, not only the API); corrections as append-only addenda; signing completes the appointment; discarding a draft returns the patient to the queue | Tested |
| Medication catalog: 48 generic entries shared by all, plus each workspace's own entries, fuzzy search | Tested. A licensed national drug database is **Planned** |
| Prescriptions: draft, edit, issue, cancel with reason, delete drafts, templates per doctor, doctors only | Tested |
| Printable prescription (A5) with letterhead, allergies, watermark on drafts and cancelled ones; PDF via the browser's "Save as PDF" | Implemented |
| Sharing a prescription or document with the patient: flag and audit | Tested. WhatsApp sending **Planned** (Release 4), email **Awaiting credentials**, patient portal **Planned** |
| Medical documents: PDF/JPEG/PNG/WebP/HEIC up to 15 MB, checked by content, encrypted with AES-256-GCM on disk, audited view/download, soft delete only | Tested. S3-compatible storage **Awaiting credentials** (local encrypted storage until then) |
| Document visibility: needs the medical-history permission; an assistant sees only what they uploaded | Tested |
| Patient file tabs (consultations, prescriptions, documents) and a timeline with clinical events | Tested (API), Implemented (UI) |

Decisions:
- Only the treating doctor writes and signs a consultation; assistants prepare the visit (vitals by the doctor for now, an assistant "intake" step can come later).
- `FILE_ENC_KEY` (64 hex characters) is required in production; development uses a derived key. Losing the key makes stored files unreadable, so it must be backed up with the database.
- The appointment status machine now allows "in consultation" back to "waiting" (used when a draft is discarded).

## 2026-11-25 · Architecture and Release 1 foundation

Test run at end of session: 69 of 69 passing (schema 9, tenant isolation 35, shared package 6, API end-to-end 19). Web production build passes. Browser click-through with synthetic data: assistant marks arrival, doctor's waiting room updates live in another browser, Arabic switches the layout to right-to-left, no console errors.

### Architecture (section 20)
| Item | Status |
|---|---|
| 10 deliverables in `architecture/MEDORA-architecture.md`, logo and tokens in `architecture/brand/` | Delivered for review |

### Database
| Item | Status |
|---|---|
| Schema 001/002 (49 tables, earlier thread) moved into `db/migrations/`, migration runner with history table | Tested |
| 003 foundation: sessions, MFA fields, password resets, invitations, role default permissions, 16 specialties with en/fr/ar names, patient numbering, specialty profiles, cross-tenant composite foreign keys | Tested |
| 004 tenant isolation: row-level security on 44 tables, API role without bypass, secrets hidden by column grants, clinical-notes confidentiality inside a center, assistant scoping to assigned doctors, safe patient linking, duplicate detection with masked names | Tested (`db/rls_test.js`, 35 checks) |
| 005 API helpers, walk-ins exempt from double-booking, room double-booking prevention | Tested |

### Release 1 (section 19)
| Item | Status |
|---|---|
| Brand identity and design system (tokens, light/dark, components) | Implemented |
| Authentication: scrypt passwords, opaque server sessions (httpOnly cookie or bearer), lockout after 5 failures, logout, session list and revoke | Tested |
| Multi-factor authentication (TOTP, secret encrypted with AES-256-GCM) | Tested |
| Account recovery | Tested; email delivery **Awaiting credentials** (dev build shows the reset link) |
| Doctor registration (practice, location, default service and hours) | Tested |
| Medical center registration, locations, rooms, departments | Tested (API), Implemented (UI) |
| Organization memberships: one account across workplaces, workspace switcher, extra practice | Tested |
| Invitations (accept by link, single use, email must match) | Tested; email delivery **Awaiting credentials** (link is shown to the inviter to share) |
| Assistant accounts and assignment to doctors | Tested |
| Permissions: role defaults, individual switches, no self-change, no escalation, doctor manages own assistants only, prescriptions doctors-only | Tested |
| Specialty engine: presets for 7 specialties, 9 prepared, workspace adapts per doctor, custom fields and hidden fields as immutable versions, shared validator, growth chart and FDI dental chart widgets | Tested (engine), Implemented (widgets) |
| Patient management: register, search by name/phone/ID, duplicates, edit, controlled linking, specialty profile, timeline | Tested |
| Appointments: create, edit, reschedule, cancel, recurring, walk-in, services, working hours, breaks/holidays, free slots, double-booking prevention, day and week calendar | Tested (API), Implemented (calendar UI) |
| Live waiting room: arrival notifies doctor, per-doctor and per-department queues, WebSocket updates, call in, complete | Tested |
| Doctor and assistant dashboards (specialty widgets: vaccinations due, expected deliveries) | Tested (API), Implemented (UI) |
| English, French, Arabic with right-to-left layout, per-user language | Implemented. Specialty field labels are English only so far; section titles are translated |
| PWA manifest | Implemented; service worker **Planned** (Release 5) |
| Audit log of every important action, viewable by staff managers | Tested |

### Known gaps and decisions
- In a medical center, inviting staff needs `staff.manage` (center owner/admin). A center doctor manages permissions of assistants assigned to them but does not invite them.
- Month calendar view: **Planned**. Day and week are implemented.
- WHO growth percentile curves need licensed reference data: **Planned**. The chart shows the child's own measurements.
- Email and SMS providers: **Awaiting credentials**. WhatsApp: **Planned** (Release 4).
- Finance and insurance (Release 3): schema exists, API and UI **Planned**.
- Not production-ready yet: no hosting and no backups configured (backups and server packaging added in Release 7). CI (GitHub Actions) runs every test suite and the web build on each push and pull request.
