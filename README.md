<div align="center">

# Clinic WhatsApp Booking Demo

**24/7 Bilingual WhatsApp AI Receptionist & Live Clinic Calendar Sync**  
*Turn missed WhatsApp patient messages into confirmed appointments in under 2 seconds — running at €0/month.*

[![Next.js 16](https://img.shields.io/badge/Next.js-16-090E0D?style=for-the-badge&logo=nextdotjs&logoColor=F6F4EE)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-090E0D?style=for-the-badge&logo=typescript&logoColor=10B981)](https://www.typescriptlang.org)
[![WhatsApp Cloud API](https://img.shields.io/badge/Meta_WhatsApp-Cloud_API-10B981?style=for-the-badge&logo=whatsapp&logoColor=090E0D)](https://developers.facebook.com/docs/whatsapp/cloud-api)
[![Bilingual SQ/EN](https://img.shields.io/badge/Bilingual-Shqip_%2F_English-D9B97E?style=for-the-badge&labelColor=090E0D)](#bilingual-flows)

**[Launch Live Demo (`/demo/eds`)](https://clinic-whatsapp-demo-chi.vercel.app/demo/eds)** · **[Second Clinic Preset (`/demo/vita-smile`)](https://clinic-whatsapp-demo-chi.vercel.app/demo/vita-smile)** · **[Architecture](#architecture)** · **[30s Clinic Setup](#customize-for-any-clinic-in-30-seconds)**

</div>

---

## Visual Showcase

### 1. Live Message-to-Chair Stage (Desktop)
A clinic owner opens one link and immediately sees the entire workflow above the fold: a **3D-tilting WhatsApp phone** on the left, a **60 fps Signal Fibre Canvas** pulsing in real time across `WhatsApp In → AI Intent → Slot Check → Calendar Lock` in the center, and a **live morphing Reception Desk** on the right.

![EDS Dental Clinic — Live WhatsApp Booking Demo Overview](docs/assets/demo-overview.png)

### 2. Real-Time Booking & Atomic Conflict Protection
Tap **"Rezervo pastrim"** (or type naturally in Albanian or English), choose an open time slot, and enter a patient name. The booking locks onto the live calendar with a surgical-emerald highlight, updates KPI counters, and blocks overlapping or double-booked slots server-side.

![Live WhatsApp Booking Locked onto Reception Calendar](docs/assets/demo-live-booking.png)

### 3. Urgent Clinical Safety & Instant Receptionist Handoff
If a patient reports acute dental pain, swelling, or bleeding (*"Kam dhimbje të fortë dhëmbi dhe ënjtje"* / *"Severe toothache and swelling"*), the engine **never diagnoses or prescribes medication**—instead, it switches the signal pipeline to urgent coral and raises a priority alert on the reception desk with one-click acknowledgement.

![Urgent Dental Symptom Escalated to Reception Queue](docs/assets/demo-urgent-handoff.png)

### 4. Responsive Mobile Experience (`390×844`)
Works smoothly from any cold DM link on a clinic owner's phone with a live unread badge switching between **WhatsApp Chat** and **Clinic Desk**.

<p align="center">
  <img src="docs/assets/demo-mobile-chat.png" alt="Mobile WhatsApp Chat Simulator" width="320" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="docs/assets/demo-mobile-desk.png" alt="Mobile Live Clinic Reception Desk" width="320" />
</p>

---

## Why This Exists

Dental and medical clinics lose high-value bookings every evening and weekend when patients message on WhatsApp and wait hours for a reply. This repository delivers a **Dual-Door WhatsApp Booking System**:

- **Door A — Zero-Friction Interactive Browser Demo (`/demo/[slug]`):** Prospects experience a realistic 2-minute WhatsApp booking, reschedule, price FAQ, urgent handoff, and **Auto-Play 30s Tour** immediately from a single link—no phone number whitelisting or setup required.
- **Door B — Official Meta WhatsApp Cloud API (`/api/webhooks/whatsapp`):** The exact same backend orchestrator, booking tools, and database accept live signed webhooks from Meta's official WhatsApp Business Cloud API (`X-Hub-Signature-256` HMAC verified + atomic `wamid` deduplication + interactive quick-reply buttons).

---

## Key Capabilities

| Feature | How It Works |
|---|---|
| **Bilingual Shqip (`sq`) & English (`en`)** | Automatically matches the patient's language across both Gemini AI and the zero-cost deterministic engine, with instant `SQ \| EN` UI toggle. |
| **Atomic Slot Conflict & Duration Guard** | Server-side tools enforce clinic hours and `[start, start + duration)` overlap checks (e.g., a 45-min filling at `09:30` won't collide with `10:00`) and return the nearest open slots. |
| **Hybrid AI + Guaranteed Fallback** | Uses `gemini-2.5-flash` function calling when `GEMINI_API_KEY` is set, and transparently falls back to a bilingual deterministic state machine on missing key, timeout, or API error—zero downtime. |
| **Hard Clinical Safety Escalation** | Urgent dental symptoms (`dhimbje`, `ënjtje`, `gjak`, `toothache`, `swollen`, `bleeding`) bypass free-form LLM generation, never give medical advice, and alert reception immediately. |
| **Multi-Clinic Presets** | Switch live between **EDS Dental Clinic** (`/demo/eds`) and **Vita Smile Dental Studio** (`/demo/vita-smile`), or add a new clinic in 30 seconds. |
| **€0/Month Operating Stack** | Vercel Hobby + Neon Postgres free tier (with built-in seeded memory fallback) + Gemini free tier + Meta WhatsApp Cloud API free service tier. |

---

## Architecture

```text
  Door A: Browser WhatsApp Simulator          Door B: Real WhatsApp (Meta Cloud API)
     POST /api/chat                             GET/POST /api/webhooks/whatsapp
     (Zod validated + IP rate-limited)          (HMAC-SHA256 + atomic wamid dedupe)
            │                                       │
            └───────────────────┬───────────────────┘
                                ▼
              src/lib/orchestrator/handle-turn.ts
                ├── Clinic Registry (src/config/clinics.ts)
                ├── Hard Clinical Safety Guard (urgent pain → reception)
                ├── Primary: Gemini 2.5 Flash (tool calling, 5.8s deadline)
                ├── Fallback: Bilingual Deterministic Engine (SQ / EN)
                └── 6 Strict Server-Side Tools (src/lib/booking/tools.ts)
                       ├── list_services
                       ├── get_available_slots
                       ├── book_appointment      (overlap + conflict check)
                       ├── reschedule_appointment
                       ├── cancel_appointment
                       └── escalate_to_receptionist
                                │
                                ▼
              ClinicStore (Prisma + Neon Postgres  |  Seeded Dev Store)
                                │
                                ▼
                Live Reception Dashboard (GET /api/session)
```

---

## Quick Local Run (60 Seconds)

```bash
git clone https://github.com/Lindidevv/clinic-whatsapp-demo.git
cd clinic-whatsapp-demo
npm install
npm run dev
```

Open [http://localhost:3055/demo/eds](http://localhost:3055/demo/eds).

No database or API keys are required locally:
- Without `DATABASE_URL`, the app uses a seeded in-memory store with realistic sample appointments.
- Without `GEMINI_API_KEY`, the built-in bilingual Albanian/English booking engine handles every scenario reliably.

---

## Customize for Any Clinic in 30 Seconds

Open [`src/config/clinics.ts`](src/config/clinics.ts) and add a new entry inside `CLINICS` with the clinic's `slug`, `name`, `doctors`, `workingDays`, `openHour`/`closeHour`, and `services`. Your tailored demo is immediately live at `/demo/<slug>`.

> **Note:** All default prices, doctor names, and schedules shown in `/demo/eds` and `/demo/vita-smile` are clearly labeled sample defaults customizable per clinic in 15 minutes.

---

## Connect a Real WhatsApp Number (Meta Cloud API — €0/mo)

1. Create a free app at [developers.facebook.com](https://developers.facebook.com) and add the **WhatsApp** product.
2. Point the Webhook Callback URL to `https://<your-vercel-domain>/api/webhooks/whatsapp` and subscribe to `messages`.
3. Add these environment variables in Vercel (see [`.env.example`](.env.example)):
   - `META_VERIFY_TOKEN`
   - `META_APP_SECRET` *(verified via `X-Hub-Signature-256`; fails closed in production)*
   - `META_ACCESS_TOKEN`
   - `META_PHONE_NUMBER_ID`
4. *(Optional)* Add `DATABASE_URL` (Neon Postgres free tier, then run `npx prisma db push`) and `GEMINI_API_KEY` (Google AI Studio free tier).

---

## Verification & Quality Gates

```bash
npm run typecheck   # Strict TypeScript check
npm test            # 36 automated Vitest unit & API integration tests
npm run build       # Prisma client generate + Next.js 16 production build
```
