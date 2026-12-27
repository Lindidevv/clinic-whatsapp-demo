# Clinic WhatsApp Booking Demo — Design Specification

**Date:** 2026-12-27
**Target Repository:** `clinic-whatsapp-demo/` (standalone Git repo, isolated from `383ks.com`, ready for GitHub + Vercel Hobby)
**Primary Audience:** Dental & medical clinic owners in Kosovo (starting with **EDS Dental Clinic** around Jan 5, then 10 clinics)

---

## 1. Purpose, Constraints & Success Criteria

### Intended Outcome
Deliver **one** live, 24/7 interactive WhatsApp booking demo that convinces a clinic owner in a **2-minute walkthrough** that missed WhatsApp messages can be turned into confirmed appointments automatically—without hiring extra front-desk staff.

### Hard Constraints
- **€0/month operating cost (no credit card required):**
  - Hosting: Vercel Hobby (`*.vercel.app`).
  - Database: Neon Postgres free tier in production; SQLite (or in-memory demo store when `DATABASE_URL` is unset) in local development so `npm run dev` works out of the box.
  - AI: Google Gemini API free tier (`gemini-2.5-flash`) with an automatic zero-cost bilingual deterministic fallback.
  - Real WhatsApp: Meta WhatsApp Cloud API (free test number today; unlimited free user-initiated service replies when connected to a clinic's real number).
- **No spare SIM available on Day 1:** Cold prospects must be able to experience the full interactive booking flow in 10 seconds from a single link with zero phone-number whitelisting friction, while the exact same backend accepts live Meta WhatsApp Cloud API webhooks whenever configured.
- **Clean ownership:** Written from scratch for the user's personal GitHub—no code copied from employer (`flamurxhafa/*`) repositories.
- **Honest demo data:** Clinic prices, working hours, and doctor schedules for EDS are realistic, clearly labelled demo defaults in `config/clinics.ts` so they can be swapped in 30 seconds per clinic.

### Success Criteria
1. A clinic owner opens `/demo/eds` (desktop or mobile), taps a scenario or types in **Shqip** or **English**, and watches a real appointment lock onto the live clinic schedule in under 2 seconds.
2. Double-booking the same slot is impossible (enforced in server-side booking tools, not only in prompts).
3. Rescheduling, cancelling, answering prices/hours, and escalating urgent dental pain to a receptionist all work reliably both with `GEMINI_API_KEY` set and without it (deterministic fallback).
4. `GET/POST /api/webhooks/whatsapp` passes Meta verification, verifies `X-Hub-Signature-256` HMAC, deduplicates by `wamid`, and routes messages through the exact same orchestrator and database.
5. Visual polish meets award-grade studio craft (60 fps animations, crisp clinical luxury palette, `prefers-reduced-motion` compliant, zero console errors on desktop `1440×900` and mobile `390×844`).

---

## 2. Visual Direction & Interactive Motion Choreography

Mode: **Experience + Operate hybrid** (the live demo *is* the pitch—visitors should understand the entire product within 3 seconds without reading a manual).

### Art Direction ("Porcelain & Surgical Emerald")
- **Stage background:** Deep obsidian-slate `#090E0D` with subtle radial ambient glow (never generic purple/indigo AI gradients).
- **Elevated surfaces:** Smoked clinical charcoal `#111917` cards with crisp `1px` borders (`rgba(236, 245, 241, 0.09)`) and warm enamel porcelain `#F6F4EE` accents inside the interactive phone/cards for effortless daylight contrast.
- **Signal accent:** Surgical emerald `#10B981` (WhatsApp live pulse, confirmed slot lock, active pipeline flow).
- **Secondary accent:** Warm enamel champagne `#D9B97E` (highlight badges, doctor tags, subtle shimmer).
- **Alert accent:** Clinical coral `#F43F5E` (urgent toothache / receptionist escalation).
- **Typography:** `Plus Jakarta Sans` (headings & UI, tight display tracking) + `JetBrains Mono` (tabular timestamps, slot times, response latency counters).

### Signature Interactive Visuals (Inspired by MotionSites `Ambrel` + `Facet Glass` + `3D Jack` & React Bits)
1. **Left — 3D-Responsive Interactive WhatsApp Phone Stage:**
   - Sculpted dark-ceramic phone bezel with subtle pointer-reactive 3D tilt (`max ±4°`, disabled on touch and `prefers-reduced-motion`).
   - Authentic WhatsApp header (EDS Dental Clinic avatar, verified green dot, live status *"online · përgjigjet në ~1s"*).
   - Spring-physics message entrance animations (`framer-motion` / `motion`), typing indicator dots, read checkmarks (`✓✓`), and interactive tap-to-send quick-reply pills matching native WhatsApp interactive buttons.
2. **Center — Live "Message-to-Chair" Signal Fibre Canvas (`Ambrel`-inspired):**
   - Lightweight HTML5 Canvas / WebGL2 luminous strand bundle connecting the right edge of the phone directly to the left edge of the clinic calendar.
   - At rest: calm, breathing emerald-and-champagne strands moving slowly at 60 fps.
   - On every message turn: an animated light pulse fires sequentially across 4 micro-nodes—`1. WhatsApp In` → `2. AI Intent` → `3. Slot Check` → `4. Calendar Lock`—driven by the actual `pipelineTrace` returned by `/api/chat`.
   - On mobile (`< 1024px`): collapses cleanly into a compact horizontal live-pipeline strip between the chat and the schedule tab.
3. **Right — Morphing Clinic Reception Dashboard:**
   - **KPI Ribbon:** Animated count-up numbers (`Response Time`, `Booked Today`, `24/7 Coverage`, `Mode: Gemini AI | Instant Engine`).
   - **Interactive Day Tabs & Slot Grid:** Today + next 3 working days; when an appointment is booked, rescheduled, or cancelled, the matching slot card animates via shared layout spring transition (`layoutId`) with an emerald ripple highlight and immediately displays patient name, service, and doctor.
   - **Live Receptionist Handoff Queue:** When a patient mentions acute pain/bleeding or asks for a human, a coral-accented urgent alert card slides smoothly into the desk queue with an *"Acknowledge"* action.
   - **Meta WhatsApp Status Drawer:** A subtle header pill showing live connection status (`Web Sandbox Active · Meta Cloud API Ready`) that opens a 1-screen setup status card showing the webhook endpoint and whether live Meta credentials are configured.
4. **Zero-Friction 2-Minute Pitch Controls:**
   - Floating bottom/top scenario dock with 4 magnetic 1-click buttons (labels adapt to the active language toggle `SQ | EN`):
     1. **Rezervo pastrim** (*Book teeth cleaning*)
     2. **Ndrysho terminin** (*Reschedule appointment*)
     3. **Çmimet & Orari** (*Prices & working hours*)
     4. **Dhimbje urgjente** (*Urgent pain → human handoff*)
   - **"Auto-Play 30s Tour"** button: runs a realistic 3-step live booking conversation automatically so a busy clinic owner can simply watch—clicking or typing at any moment immediately pauses the tour and hands full control to them.
   - **Reset Demo** button: wipes the current browser sandbox session cleanly and restores fresh open slots.

---

## 3. System Architecture & Dual-Door Data Flow

```text
  Door A: Browser WhatsApp Simulator          Door B: Real WhatsApp (Meta Cloud API)
     POST /api/chat                             GET/POST /api/webhooks/whatsapp
            │                                       (HMAC verify + wamid dedupe)
            └───────────────────┬───────────────────────────────┘
                                ▼
                  lib/orchestrator/handleTurn.ts
                    ├── Loads ClinicConfig (config/clinics.ts)
                    ├── Loads Session, Messages, Appointments (lib/store/)
                    ├── Primary: Gemini 2.5 Flash (tool calling, timeout 6s)
                    ├── Fallback: Bilingual Deterministic Engine (SQ / EN)
                    └── Shared Server-Side Tools (lib/booking/tools.ts)
                           ├── list_services
                           ├── get_available_slots
                           ├── book_appointment      (atomic conflict check)
                           ├── reschedule_appointment
                           ├── cancel_appointment
                           └── escalate_to_receptionist
                                │
                                ▼
                 Persisted State (Prisma / Neon Postgres | Dev Store)
                                │
                                ▼
              Live Clinic Reception Dashboard (GET /api/session)
```

### API Routes
| Route | Method | Responsibility |
|---|---|---|
| `/api/session` | `GET` | Returns or initializes a clinic demo session (`clinicSlug`, `sessionKey`), including clinic config, messages, appointments, open slots, handoff alerts, and Meta webhook readiness. |
| `/api/session` | `DELETE` | Resets a browser demo session (`web:*` only) to clean seed slots and welcome message. |
| `/api/chat` | `POST` | Accepts `{ clinicSlug, sessionKey, text, lang? }`, runs `handleInboundMessage()`, persists turn + booking mutations, and returns `{ reply, quickReplies, pipelineTrace, engineUsed, state }`. |
| `/api/handoffs/[id]` | `PATCH` | Allows the reception dashboard to mark a `HandoffAlert` as `acknowledged`. |
| `/api/webhooks/whatsapp` | `GET` | Handles Meta webhook verification (`hub.mode`, `hub.verify_token`, `hub.challenge`). |
| `/api/webhooks/whatsapp` | `POST` | Validates `X-Hub-Signature-256`, extracts incoming WhatsApp messages, deduplicates by `wamid`, runs `handleInboundMessage()`, and sends reply + interactive buttons via Meta Graph API. |
| `/api/health` | `GET` | Health check returning `{ ok, storage, llmMode, whatsappConfigured }`. |

---

## 4. Data Model & Storage Abstraction

To guarantee zero-friction local startup *and* durable production persistence on Vercel + Neon:
- **`lib/store/types.ts`** defines one narrow `ClinicStore` interface.
- **`lib/store/prisma-store.ts`** implements `ClinicStore` over **Prisma + PostgreSQL** (used automatically whenever `DATABASE_URL` is configured, e.g., Neon on Vercel).
- **`lib/store/memory-store.ts`** implements the exact same `ClinicStore` in memory (seeded identically per `(clinicSlug, sessionKey)`) for unit tests and zero-config local dev before Neon is linked.

### Core Entities (Prisma Schema)
- **`ClinicSession`**: `id`, `clinicSlug`, `sessionKey` (`web:<id>` or `wa:<E164>`), `lang` (`sq | en`), `patientName?`, `pendingIntentJson?` (used by deterministic fallback across multi-turn booking), `createdAt`, `updatedAt`. Unique `(clinicSlug, sessionKey)`.
- **`Message`**: `id`, `sessionId`, `role` (`patient | assistant`), `channel` (`web | whatsapp`), `externalMessageId?` (unique when present for `wamid` dedupe), `text`, `quickRepliesJson`, `pipelineTraceJson`, `createdAt`.
- **`Appointment`**: `id`, `sessionId`, `clinicSlug`, `patientName`, `patientPhone`, `serviceId`, `serviceLabel`, `doctorName`, `dateKey` (`YYYY-MM-DD`), `timeSlot` (`HH:mm`), `durationMin`, `status` (`confirmed | rescheduled | cancelled`), `notes?`, `createdAt`, `updatedAt`.
- **`HandoffAlert`**: `id`, `sessionId`, `clinicSlug`, `patientName`, `patientPhone`, `reason`, `severity` (`urgent | normal`), `status` (`open | acknowledged`), `createdAt`.

### Seeded Realism
Each new demo session starts with **2 realistic pre-booked appointments** on today/tomorrow (fictional Albanian names like *Arben Krasniqi*, *Fjolla Berisha*) so the reception calendar immediately looks alive and demonstrates real slot conflict avoidance (e.g., `10:00` is already taken, so the bot offers `10:30`, `11:30`, `14:00`).

---

## 5. Clinic Configuration (`config/clinics.ts`)

Adding a new clinic takes under 30 seconds by appending one typed entry to `CLINICS`:
- **`eds` (default — EDS Dental Clinic, Prishtinë):**
  - Bilingual greeting & persona (Albanian primary, English seamless).
  - Services with duration & sample demo pricing: *Pastrim & Polirim / Scaling & Polishing (30 min, €35)*, *Kontrollë Stomatologjike / Dental Checkup (20 min, €15)*, *Mbushje Estetike / Composite Filling (45 min, €45)*, *Zbardhim Dhëmbësh / Teeth Whitening (60 min, €120)*, *Konsultë Implantologjike / Implant Consult (30 min, €25)*.
  - Doctors: *Dr. Arbër Hoxha*, *Dr. Elira Gashi*.
  - Working hours: Mon–Fri `09:00–19:00`, Sat `09:00–14:00`, Sun closed.
  - Clearly marked banner/footer note: *"Sample demo schedule & prices — customizable to your clinic in 15 minutes."*
- **`demo-clinic` (second preset — Vita Smile Clinic):** Proves multi-clinic switching right inside the header dropdown so you can show EDS how tailored each clinic instance is.

---

## 6. Hybrid Orchestrator & Reliability Guarantees

### Server-Side Booking Tools (`lib/booking/tools.ts`)
1. `list_services(clinicSlug, lang)` — returns catalog + sample prices + hours + address.
2. `get_available_slots(sessionId, clinicSlug, dateKey?, serviceId?)` — returns only unbooked slots within clinic hours (excluding already-booked slots in the session).
3. `book_appointment(sessionId, clinicSlug, { serviceId, dateKey, timeSlot, patientName, patientPhone })` — atomically checks slot availability; rejects conflicts and returns nearest open alternatives.
4. `reschedule_appointment(sessionId, appointmentId?, newDateKey, newTimeSlot)` — moves active appointment to a verified open slot and marks status `rescheduled`.
5. `cancel_appointment(sessionId, appointmentId?)` — marks active appointment `cancelled` and frees the slot immediately on the calendar.
6. `escalate_to_receptionist(sessionId, clinicSlug, { reason, severity })` — logs a `HandoffAlert`, never gives medical diagnosis/prescriptions, and reassures the patient that reception has been notified.

### Primary LLM + Deterministic Fallback
- **Primary (`lib/orchestrator/gemini.ts`):** Uses `gemini-2.5-flash` via REST `generateContent` with function declarations matching the 6 tools above (max 3 tool rounds, 6-second timeout). System prompt enforces: short natural WhatsApp replies (2–4 lines), never invent times/prices, never diagnose medical conditions, always match user's language (`sq` or `en`), emit 2–4 concise quick replies.
- **Fallback (`lib/orchestrator/deterministic.ts`):** If `GEMINI_API_KEY` is absent, errors, or times out, a clean bilingual state machine runs:
  - Detects language (`sq` vs `en`).
  - Checks urgent dental pain/bleeding/swelling keywords first → triggers `escalate_to_receptionist` immediately.
  - Handles prices/hours/location questions → calls `list_services`.
  - Handles reschedule/cancel intents against existing active appointment → calls `reschedule_appointment` / `cancel_appointment`.
  - Handles multi-step booking flow (`choose service → pick day/time slot → confirm patient name → book_appointment`) using `pendingIntentJson` on `ClinicSession` and quick-reply buttons for 1-tap progression.
- Both paths emit the exact same `pipelineTrace` events (`received → intent → tool_exec → calendar_sync`) so the visual Signal Beam always animates identically.

---

## 7. Security, Rate Limiting & Error Handling

- **Meta Webhook Security:**
  - `GET /api/webhooks/whatsapp` verifies `hub.verify_token === process.env.META_VERIFY_TOKEN`.
  - `POST /api/webhooks/whatsapp` verifies `X-Hub-Signature-256` using `crypto.timingSafeEqual` against `META_APP_SECRET` (required in production; explicit dev bypass only when `NODE_ENV !== "production"` and secret unset).
  - Ignores status-only Meta callbacks (delivery/read receipts) with HTTP `200` so Meta never retries unnecessarily.
  - Deduplicates inbound messages by unique `externalMessageId` (`wamid`).
- **Public Demo Protection:**
  - In-memory sliding-window rate limiter on `POST /api/chat` (e.g., 30 requests / 5 minutes per IP) returning a friendly bilingual message if exceeded.
  - Input length capped at 600 chars and sanitized via Zod schemas.
- **Graceful Degradation:**
  - Any LLM failure transparently falls back to the deterministic engine without showing an error to the clinic owner.
  - WebGL/Canvas Signal Beam checks `prefers-reduced-motion` and falls back to crisp static SVG/CSS signal lines if Canvas/WebGL is unavailable.

---

## 8. Testing & Verification Strategy

1. **Automated Tests (`vitest`):**
   - Booking tools: slot listing excludes occupied times, booking locks slot, double-booking returns conflict + alternatives, reschedule frees old slot and locks new slot, cancel frees slot.
   - Orchestrator (deterministic mode): full Albanian booking flow, full English booking flow, reschedule flow, price/hours FAQ, urgent toothache escalation.
   - Meta webhook: valid `GET` challenge, rejected invalid token, valid HMAC `POST` creates booking & deduplicates repeated `wamid`, invalid HMAC returns `401`.
2. **Production Build & Typecheck:**
   - `npm run typecheck`, `npm test`, `npm run build` must all pass cleanly with zero errors.
3. **Playwright Visual & Interactive QA:**
   - Launch app locally, render `/demo/eds` at desktop (`1440×900`) and mobile (`390×844`), execute a real booking + urgent handoff + reset flow, inspect screenshots visually, and confirm zero console/page errors.
