# Clinic WhatsApp Booking Demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and verify a standalone, live 24/7 interactive WhatsApp booking demo for dental clinics (starting with EDS Dental Clinic) with a MotionSites/Awwwards-grade live "Message-to-Chair" visual demo, a real Meta WhatsApp Cloud API webhook, and a €0/month free-tier stack.

**Architecture:** One Next.js 16 (App Router, TypeScript) repository (`clinic-whatsapp-demo/`) with two inbound doors (`POST /api/chat` for the browser WhatsApp simulator and `GET/POST /api/webhooks/whatsapp` for Meta WhatsApp Cloud API) converging on one server-side booking orchestrator (`gemini-2.5-flash` primary + bilingual Albanian/English deterministic fallback) and six strict server-side booking tools backed by a `ClinicStore` abstraction (Prisma + Neon Postgres in production, seeded in-memory store for zero-config local development and tests). The frontend presents a 3D-responsive WhatsApp phone stage, a real-time luminous Signal Fibre Canvas linking messages to clinic slots, a morphing Live Clinic Reception Dashboard, and a 1-click Auto-Play 30s Tour.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS v4, Framer Motion (`motion/react`), Lucide React, Zod, Prisma 6 + PostgreSQL (Neon free tier), Vitest, Playwright (for live visual QA).

**Spec:** [2026-12-27-clinic-whatsapp-booking-demo-design.md](file:///C:/Users/PC1/Desktop/claude/383/clinic-whatsapp-demo/docs/superpowers/specs/2026-12-27-clinic-whatsapp-booking-demo-design.md)

## Global Constraints

- Standalone Git repository at `clinic-whatsapp-demo/` completely isolated from `383ks.com` (never commit clinic demo files to the parent `383` repo).
- €0/month operating cost with no credit card required: Vercel Hobby, Neon Postgres free tier, Gemini 2.5 Flash free tier + deterministic fallback, Meta WhatsApp Cloud API free test/service tier.
- No employer (`flamurxhafa/*`) code copied; clean greenfield implementation.
- Bilingual **Shqip (`sq`)** and **English (`en`)** support across both the LLM and deterministic fallback.
- Atomic server-side slot conflict checks — the AI can never double-book or invent a slot.
- Meta webhook HMAC (`X-Hub-Signature-256`) fails closed when `NODE_ENV === "production"`, and inbound `wamid` deduplication prevents duplicate replies.
- All demo clinic prices/hours/schedules are clearly labeled as sample demo defaults customizable per clinic in `src/config/clinics.ts`.
- All animations run at 60 fps, respect `prefers-reduced-motion`, and degrade cleanly on mobile (`390×844`) and desktop (`1440×900`).

## Review Focus

1. **Duplicate slot race / already-booked slot request:** Patient explicitly asks for a pre-booked slot (e.g., `10:00` taken by a seeded appointment) — `book_appointment` must reject cleanly and return nearest open alternatives without mutating existing appointments. (Pinned in Task 2 & Task 3 tests.)
2. **Gemini API timeout, missing key, or malformed tool call:** `GEMINI_API_KEY` missing or fetch rejects / times out (>6s) — `handleInboundMessage` must silently fall back to the bilingual deterministic engine and still complete booking/FAQ/handoff with `engineUsed: "deterministic"`. (Pinned in Task 3 tests.)
3. **Meta webhook retries & delivery receipts:** Meta delivers duplicate `wamid` retries or status-only (`statuses`) callbacks — webhook must return `200`, ignore status updates without calling the orchestrator, and never process the same `wamid` twice. (Pinned in Task 4 tests.)
4. **Invalid clinic slug or oversized/empty chat input:** Request to `/api/chat` or `/api/session` with unknown `clinicSlug`, empty text, or >600-character message — must return structured `400`/`404` JSON without crashing. (Pinned in Task 4 tests.)
5. **Urgent clinical symptom safety:** Patient describes severe tooth pain, swelling, or bleeding in Albanian (*"kam dhimbje të fortë dhëmbi"*) or English (*"severe toothache and swelling"*) — must never give medical diagnosis or prescribe medication, and must immediately create an `urgent` `HandoffAlert` visible on the reception dashboard. (Pinned in Task 3 tests.)

---

### Task 1: Project Scaffold, Tooling & Clinic Registry

**Files:**
- Create: `clinic-whatsapp-demo/package.json`
- Create: `clinic-whatsapp-demo/tsconfig.json`
- Create: `clinic-whatsapp-demo/next.config.ts`
- Create: `clinic-whatsapp-demo/postcss.config.mjs`
- Create: `clinic-whatsapp-demo/vitest.config.ts`
- Create: `clinic-whatsapp-demo/.gitignore`
- Create: `clinic-whatsapp-demo/.env.example`
- Create: `clinic-whatsapp-demo/prisma/schema.prisma`
- Create: `clinic-whatsapp-demo/src/config/clinics.ts`
- Test: `clinic-whatsapp-demo/src/config/clinics.test.ts`

**Interfaces:**
- Produces:
  - `export type Lang = "sq" | "en"`
  - `export interface ClinicService { id: string; durationMin: number; priceEur: number; name: Record<Lang, string>; summary: Record<Lang, string>; keywords: string[] }`
  - `export interface ClinicConfig { slug: string; name: string; city: string; address: string; phoneDisplay: string; doctors: string[]; defaultLang: Lang; workingDays: number[]; openHour: number; closeHour: number; slotStepMin: number; services: ClinicService[]; hoursLabel: Record<Lang, string>; welcomeMessage: Record<Lang, string>; demoDisclaimer: Record<Lang, string> }`
  - `export function getClinicConfig(slug: string): ClinicConfig | null`
  - `export function listClinics(): ClinicConfig[]`
  - `export function getUpcomingWorkingDates(clinic: ClinicConfig, baseDate?: Date, count?: number): string[]`
  - `export function getCandidateTimeSlots(clinic: ClinicConfig, dateKey: string): string[]`

- [ ] **Step 1: Scaffold config files (`package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example`, `prisma/schema.prisma`)**

Create `package.json`:
```json
{
  "name": "clinic-whatsapp-demo",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev --port 3055",
    "build": "prisma generate && next build",
    "start": "next start --port 3055",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "prisma:generate": "prisma generate",
    "prisma:push": "prisma db push"
  },
  "dependencies": {
    "@prisma/client": "^6.19.1",
    "lucide-react": "^0.544.0",
    "motion": "^12.23.22",
    "next": "^16.1.6",
    "react": "^19.2.3",
    "react-dom": "^19.2.3",
    "zod": "^4.1.12"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "^4.1.14",
    "@types/node": "^22.18.8",
    "@types/react": "^19.2.2",
    "@types/react-dom": "^19.2.2",
    "prisma": "^6.19.1",
    "tailwindcss": "^4.1.14",
    "typescript": "^5.9.3",
    "vitest": "^3.2.4"
  }
}
```

Create `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example`, and `prisma/schema.prisma` with the 4 models (`ClinicSession`, `Message`, `Appointment`, `HandoffAlert`) matching the spec.

- [ ] **Step 2: Install dependencies and generate Prisma client**

Run in `clinic-whatsapp-demo/`:
```bash
npm install && npx prisma generate
```
Expected: `node_modules` installed cleanly and Prisma Client generated with exit code 0.

- [ ] **Step 3: Write failing test for clinic registry & slot generation (`src/config/clinics.test.ts`)**

```ts
import { describe, expect, it } from "vitest";
import {
  getCandidateTimeSlots,
  getClinicConfig,
  getUpcomingWorkingDates,
  listClinics,
} from "./clinics";

describe("clinic registry", () => {
  it("loads EDS dental clinic and a second preset clinic", () => {
    const eds = getClinicConfig("eds");
    expect(eds).not.toBeNull();
    expect(eds?.name).toContain("EDS");
    expect(eds?.services.length).toBeGreaterThanOrEqual(4);
    expect(listClinics().length).toBeGreaterThanOrEqual(2);
    expect(getClinicConfig("unknown-slug")).toBeNull();
  });

  it("generates upcoming working dates skipping Sundays", () => {
    const eds = getClinicConfig("eds")!;
    // 2026-12-27 is Sunday
    const dates = getUpcomingWorkingDates(eds, new Date("2026-12-27T10:00:00Z"), 4);
    expect(dates).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"]);
  });

  it("returns clinic slots within working hours", () => {
    const eds = getClinicConfig("eds")!;
    const slots = getCandidateTimeSlots(eds, "2026-12-28");
    expect(slots[0]).toBe("09:00");
    expect(slots).toContain("10:00");
    expect(slots).toContain("16:30");
    expect(slots).not.toContain("19:00");
  });
});
```

- [ ] **Step 4: Run test to verify it fails**

Run: `npx vitest run src/config/clinics.test.ts`
Expected: FAIL because `./clinics` does not exist yet.

- [ ] **Step 5: Implement `src/config/clinics.ts`**

Implement `CLINICS` with `eds` (EDS Dental Clinic, Prishtinë — Albanian + English services, sample prices, doctors, working hours, demo disclaimer) and `vita-smile` (second clinic preset), plus `getClinicConfig`, `listClinics`, `getUpcomingWorkingDates`, `getCandidateTimeSlots`.

- [ ] **Step 6: Run test to verify it passes**

Run: `npx vitest run src/config/clinics.test.ts`
Expected: PASS (3/3 tests).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: scaffold Next.js app, Prisma schema, and clinic registry"
```

---

### Task 2: Storage Abstraction (`ClinicStore`) & Memory/Prisma Implementations

**Files:**
- Create: `clinic-whatsapp-demo/src/lib/store/types.ts`
- Create: `clinic-whatsapp-demo/src/lib/store/seed.ts`
- Create: `clinic-whatsapp-demo/src/lib/store/memory-store.ts`
- Create: `clinic-whatsapp-demo/src/lib/store/prisma-store.ts`
- Create: `clinic-whatsapp-demo/src/lib/store/index.ts`
- Test: `clinic-whatsapp-demo/src/lib/store/memory-store.test.ts`

**Interfaces:**
- Consumes: `ClinicConfig`, `Lang`, `getClinicConfig`, `getUpcomingWorkingDates` from `src/config/clinics.ts`
- Produces:
  - `export interface PipelineStep { stage: "received" | "intent" | "tool_exec" | "calendar_sync"; label: string; detail: string; ms: number }`
  - `export interface QuickReply { id: string; title: string; payload: string }`
  - `export interface PendingIntent { action?: "book" | "reschedule"; serviceId?: string; dateKey?: string; timeSlot?: string; awaitField?: "service" | "slot" | "name" }`
  - `export interface StoredSession`, `StoredMessage`, `StoredAppointment`, `StoredHandoff`, `SessionSnapshot`
  - `export interface ClinicStore` with methods:
    - `getOrCreateSession(clinicSlug: string, sessionKey: string, defaultLang?: Lang): Promise<SessionSnapshot>`
    - `resetSession(clinicSlug: string, sessionKey: string): Promise<SessionSnapshot>`
    - `updateSession(sessionId: string, patch: { lang?: Lang; patientName?: string | null; pendingIntent?: PendingIntent | null }): Promise<StoredSession>`
    - `hasExternalMessage(externalMessageId: string): Promise<boolean>`
    - `appendMessage(input: AppendMessageInput): Promise<StoredMessage>`
    - `listAppointments(sessionId: string): Promise<StoredAppointment[]>`
    - `createAppointment(input: CreateAppointmentInput): Promise<{ ok: true; appointment: StoredAppointment } | { ok: false; reason: "slot_taken" }>`
    - `rescheduleAppointment(input: RescheduleAppointmentInput): Promise<{ ok: true; appointment: StoredAppointment } | { ok: false; reason: "not_found" | "slot_taken" }>`
    - `cancelAppointment(sessionId: string, appointmentId?: string): Promise<StoredAppointment | null>`
    - `createHandoff(input: CreateHandoffInput): Promise<StoredHandoff>`
    - `acknowledgeHandoff(handoffId: string): Promise<StoredHandoff | null>`
    - `getSnapshot(sessionId: string): Promise<SessionSnapshot>`
  - `export function getClinicStore(): ClinicStore`

- [ ] **Step 1: Write failing tests (`src/lib/store/memory-store.test.ts`)**

Test:
1. `getOrCreateSession` seeds 2 realistic appointments + welcome message, and returns idempotent state on repeat calls.
2. `createAppointment` rejects a duplicate `(dateKey, timeSlot)` with `{ ok: false, reason: "slot_taken" }` (Review Focus #1).
3. `rescheduleAppointment` frees the previous slot, locks the new slot, and sets status to `"rescheduled"`.
4. `cancelAppointment` marks status `"cancelled"` and frees the slot for new bookings.
5. `hasExternalMessage` detects duplicate `externalMessageId` (`wamid`).
6. `resetSession` clears custom messages/handoffs and restores clean seeded appointments.
7. `createHandoff` and `acknowledgeHandoff` transition `open -> acknowledged`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/store/memory-store.test.ts`
Expected: FAIL because store files do not exist yet.

- [ ] **Step 3: Implement `types.ts`, `seed.ts`, `memory-store.ts`, `prisma-store.ts`, and `index.ts`**

- `memory-store.ts` uses a `globalThis`-scoped singleton Map so Next.js dev HMR preserves demo sessions cleanly.
- `prisma-store.ts` uses `@prisma/client` transactions for atomic conflict checks on `createAppointment` and `rescheduleAppointment`.
- `index.ts` selects `PrismaClinicStore` when `process.env.DATABASE_URL` is non-empty, otherwise `MemoryClinicStore`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/store/memory-store.test.ts`
Expected: PASS (all 7 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/store
git commit -m "feat: add ClinicStore abstraction with memory and Prisma implementations"
```

---

### Task 3: Server-Side Booking Tools & Hybrid Bilingual Orchestrator

**Files:**
- Create: `clinic-whatsapp-demo/src/lib/booking/tools.ts`
- Create: `clinic-whatsapp-demo/src/lib/orchestrator/types.ts`
- Create: `clinic-whatsapp-demo/src/lib/orchestrator/deterministic.ts`
- Create: `clinic-whatsapp-demo/src/lib/orchestrator/gemini.ts`
- Create: `clinic-whatsapp-demo/src/lib/orchestrator/handle-turn.ts`
- Test: `clinic-whatsapp-demo/src/lib/orchestrator/handle-turn.test.ts`

**Interfaces:**
- Consumes: `ClinicStore`, `SessionSnapshot`, `PipelineStep`, `QuickReply`, `PendingIntent` from `src/lib/store/types.ts` and `ClinicConfig`, `getCandidateTimeSlots`, `getUpcomingWorkingDates` from `src/config/clinics.ts`
- Produces:
  - `export class BookingToolExecutor` with `listServices`, `getAvailableSlots`, `bookAppointment`, `rescheduleAppointment`, `cancelAppointment`, `escalateToReceptionist`
  - `export interface HandleTurnInput { clinicSlug: string; sessionKey: string; text: string; channel: "web" | "whatsapp"; externalMessageId?: string; preferredLang?: Lang; patientPhone?: string }`
  - `export interface HandleTurnResult { duplicate?: boolean; reply: string; lang: Lang; quickReplies: QuickReply[]; pipelineTrace: PipelineStep[]; engineUsed: "gemini" | "deterministic"; snapshot: SessionSnapshot }`
  - `export async function handleInboundMessage(input: HandleTurnInput, deps?: { store?: ClinicStore; geminiCaller?: GeminiCaller }): Promise<HandleTurnResult>`

- [ ] **Step 1: Write failing tests (`src/lib/orchestrator/handle-turn.test.ts`)**

Test all 6 core scenarios + Review Focus #1, #2, #5:
1. Full Albanian booking flow (*"Dua termin për pastrim dhëmbësh"* → select slot → provide name *"Lindi Sylqa"* → confirmed appointment persisted on calendar).
2. Full English booking flow (*"Book a dental checkup tomorrow"* → select slot → name → confirmed).
3. Requesting an already-occupied seeded slot (`10:00`) rejects the conflict and returns available alternative quick replies (Review Focus #1).
4. Reschedule and cancel flows mutate the existing appointment and update slot availability.
5. Prices & working hours FAQ returns clinic catalog & hours without inventing services.
6. Urgent tooth pain in Albanian (*"Kam dhimbje të fortë dhëmbi dhe ënjtje"*) and English (*"Severe toothache and bleeding"*) immediately creates an `urgent` `HandoffAlert` and never suggests medication/diagnosis (Review Focus #5).
7. When `geminiCaller` throws or times out, `handleInboundMessage` seamlessly falls back to `engineUsed: "deterministic"` and still returns a valid reply + `pipelineTrace` (Review Focus #2).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/orchestrator/handle-turn.test.ts`
Expected: FAIL because orchestrator modules do not exist yet.

- [ ] **Step 3: Implement `tools.ts`, `types.ts`, `deterministic.ts`, `gemini.ts`, and `handle-turn.ts`**

- `tools.ts` validates slots against `getCandidateTimeSlots` and store state; returns nearest alternatives on conflict.
- `deterministic.ts` detects Albanian vs English, prioritizes urgent pain safety check first, handles FAQs/reschedule/cancel, and walks multi-step bookings cleanly with `pendingIntent` + 1-tap `quickReplies`.
- `gemini.ts` calls `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent` with `AbortSignal.timeout(6000)`, strict function declarations for the 6 tools, max 3 tool rounds, and parses concise bilingual reply + suggested quick replies.
- `handle-turn.ts` records inbound message, runs Gemini (when configured) with catch-and-fallback to deterministic engine, records outbound reply + `pipelineTrace`, and returns full fresh `SessionSnapshot`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/orchestrator/handle-turn.test.ts`
Expected: PASS (all 7 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/booking src/lib/orchestrator
git commit -m "feat: add server-side booking tools and hybrid bilingual orchestrator"
```

---

### Task 4: Meta WhatsApp Cloud API Adapter, Security & API Routes

**Files:**
- Create: `clinic-whatsapp-demo/src/lib/whatsapp/meta.ts`
- Create: `clinic-whatsapp-demo/src/lib/security/rate-limit.ts`
- Create: `clinic-whatsapp-demo/src/app/api/session/route.ts`
- Create: `clinic-whatsapp-demo/src/app/api/chat/route.ts`
- Create: `clinic-whatsapp-demo/src/app/api/handoffs/[id]/route.ts`
- Create: `clinic-whatsapp-demo/src/app/api/webhooks/whatsapp/route.ts`
- Create: `clinic-whatsapp-demo/src/app/api/health/route.ts`
- Test: `clinic-whatsapp-demo/src/app/api/webhooks/whatsapp/route.test.ts`
- Test: `clinic-whatsapp-demo/src/app/api/chat/route.test.ts`

**Interfaces:**
- Consumes: `handleInboundMessage` from `src/lib/orchestrator/handle-turn.ts`, `getClinicStore` from `src/lib/store/index.ts`, `getClinicConfig` from `src/config/clinics.ts`
- Produces:
  - `export function verifyMetaSignature(rawBody: string, signatureHeader: string | null, appSecret: string | undefined, isProd: boolean): boolean`
  - `export function extractMetaInboundMessages(payload: unknown): MetaInboundMessage[]`
  - `export async function sendMetaWhatsAppReply(input: { to: string; text: string; quickReplies?: QuickReply[] }): Promise<{ sent: boolean; skipped?: string }>`
  - `export function getMetaStatus(): { configured: boolean; webhookPath: string; phoneNumberIdSet: boolean; verifyTokenSet: boolean; appSecretSet: boolean }`
  - HTTP routes: `GET/DELETE /api/session`, `POST /api/chat`, `PATCH /api/handoffs/[id]`, `GET/POST /api/webhooks/whatsapp`, `GET /api/health`.

- [ ] **Step 1: Write failing API tests (`route.test.ts` for webhook and chat)**

Test:
1. `GET /api/webhooks/whatsapp` returns `hub.challenge` with 200 on matching `META_VERIFY_TOKEN`, and `403` on wrong token.
2. `POST /api/webhooks/whatsapp` rejects invalid `X-Hub-Signature-256` with `401` (and fails closed when `NODE_ENV=production` and secret unset).
3. `POST /api/webhooks/whatsapp` ignores status-only callbacks with `200` without mutating state (Review Focus #3).
4. `POST /api/webhooks/whatsapp` processes a signed inbound message once and deduplicates a retry with the exact same `wamid` (Review Focus #3).
5. `POST /api/chat` rejects unknown `clinicSlug` with `404`, empty text or >600-char text with `400`, and processes valid chat turns cleanly (Review Focus #4).

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/app/api`
Expected: FAIL because route handlers do not exist yet.

- [ ] **Step 3: Implement `meta.ts`, `rate-limit.ts`, and all 5 API route handlers**

- `meta.ts` uses `crypto.createHmac("sha256", appSecret)` + `crypto.timingSafeEqual`, parses both `text.body` and `interactive.button_reply.title` / `list_reply.title`, and sends native Meta interactive reply buttons (up to 3 buttons) when `quickReplies` are present.
- `rate-limit.ts` implements sliding-window 30 req / 5 min per key.
- All route handlers validate inputs via Zod and return typed JSON.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/app/api`
Expected: PASS (all webhook and chat API tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/whatsapp src/lib/security src/app/api
git commit -m "feat: add Meta WhatsApp webhook, rate limiting, and clinic API routes"
```

---

### Task 5: Editorial Clinical-Luxury Interactive UI & Motion Stage

**Files:**
- Create: `clinic-whatsapp-demo/src/app/layout.tsx`
- Create: `clinic-whatsapp-demo/src/app/globals.css`
- Create: `clinic-whatsapp-demo/src/app/page.tsx` (redirects to `/demo/eds`)
- Create: `clinic-whatsapp-demo/src/app/demo/[slug]/page.tsx`
- Create: `clinic-whatsapp-demo/src/components/SignalFibreCanvas.tsx`
- Create: `clinic-whatsapp-demo/src/components/CountUpMetric.tsx`
- Create: `clinic-whatsapp-demo/src/components/WhatsAppPhone.tsx`
- Create: `clinic-whatsapp-demo/src/components/ReceptionDashboard.tsx`
- Create: `clinic-whatsapp-demo/src/components/ScenarioDock.tsx`
- Create: `clinic-whatsapp-demo/src/components/WhatsAppStatusModal.tsx`
- Create: `clinic-whatsapp-demo/src/components/DemoWorkspace.tsx`

**Interfaces:**
- Consumes: `GET/DELETE /api/session`, `POST /api/chat`, `PATCH /api/handoffs/[id]`, `ClinicConfig`, `SessionSnapshot`, `PipelineStep`, `QuickReply`
- Produces: Complete `/demo/[slug]` interactive experience with:
  - Porcelain & Surgical Emerald clinical studio aesthetic (`#090E0D` stage, `#111917` cards, `#10B981` emerald signal, `#D9B97E` warm champagne accents, `#F43F5E` urgent handoff coral, `Plus Jakarta Sans` + `JetBrains Mono`).
  - `SignalFibreCanvas`: 60 fps canvas luminous fibre stream inspired by MotionSites `Ambrel` linking phone → reception calendar, firing sequential emerald light pulses on each `pipelineTrace` step, respecting `prefers-reduced-motion`.
  - `WhatsAppPhone`: 3D pointer-tilting ceramic/glass device frame (disabled on touch/reduced motion), authentic WhatsApp header + typing indicator + `✓✓` ticks + spring bubbles + interactive tap-to-send quick-reply buttons.
  - `ReceptionDashboard`: Animated `CountUpMetric` KPIs, interactive multi-day tabs, morphing slot cards (`Open → Confirmed / Rescheduled`) with emerald highlight ripple, and live Urgent Receptionist Handoff queue with `Acknowledge` action.
  - `ScenarioDock`: 4 magnetic 1-click scenarios (bilingual SQ/EN), **Auto-Play 30s Tour** (pauses immediately on manual user interaction), and **Reset Demo**.
  - `WhatsAppStatusModal`: Live Meta Cloud API connection status + 3-step guide to attach any clinic's real WhatsApp number.
  - Responsive mobile tab switcher (`WhatsApp Chat | Clinic Desk`) on `<1024px` with live unread badge when a booking or alert lands.

- [ ] **Step 1: Create `layout.tsx`, `globals.css`, `page.tsx`, and `/demo/[slug]/page.tsx`**

Load `Plus Jakarta Sans` and `JetBrains Mono` via `next/font/google`, define CSS design tokens, custom scrollbars, reduced-motion utility guards, and server-side clinic slug resolution (`notFound()` for unknown slug).

- [ ] **Step 2: Build motion & visual components (`SignalFibreCanvas.tsx`, `CountUpMetric.tsx`, `WhatsAppPhone.tsx`, `ReceptionDashboard.tsx`, `ScenarioDock.tsx`, `WhatsAppStatusModal.tsx`)**

Ensure every interactive button has accessible `aria-label`, keyboard focus rings, clear Albanian & English copy, and zero hydration mismatches.

- [ ] **Step 3: Wire `DemoWorkspace.tsx`**

Manage persistent browser `sessionKey` (`web:<id>` stored in `localStorage` per clinic slug), optimistic patient message bubble + typing state, live Signal Beam pulse sequencing, Auto-Play 30s Tour state machine (with instant cancel on user input), clinic switcher (`EDS Dental Clinic` / `Vita Smile`), language toggle (`SQ | EN`), and Reset Demo.

- [ ] **Step 4: Run typecheck and unit tests**

Run: `npm run typecheck && npm test`
Expected: 0 TypeScript errors and all Vitest tests passing.

- [ ] **Step 5: Commit**

```bash
git add src/app src/components
git commit -m "feat: build interactive WhatsApp demo UI, Signal Fibre canvas, and live clinic dashboard"
```

---

### Task 6: Documentation, Production Build & Playwright Live Visual QA

**Files:**
- Create: `clinic-whatsapp-demo/README.md`

**Interfaces:**
- Verifies the full running application end-to-end across desktop (`1440×900`) and mobile (`390×844`) viewports.

- [ ] **Step 1: Write concise `README.md`**

Include:
- What this demo does (2-minute clinic walkthrough for dental/medical clinics)
- 1-minute local run (`npm install && npm run dev`)
- Free €0/mo deployment steps (Vercel Hobby + Neon Postgres + Gemini API free tier + optional Meta WhatsApp Cloud API env vars)
- How to customize for a new clinic in 30 seconds (`src/config/clinics.ts`)

- [ ] **Step 2: Run full test suite, typecheck, and production build**

Run in `clinic-whatsapp-demo/`:
```bash
npm run typecheck && npm test && npm run build
```
Expected: All unit/integration tests pass, `tsc --noEmit` exits 0, `next build` exits 0 with zero errors.

- [ ] **Step 3: Live Playwright visual & interactive QA**

Start the production server (`npm run start`), then run a Playwright check against `http://127.0.0.1:3055/demo/eds`:
- Verify HTTP 200 and zero console/page errors.
- Capture desktop (`1440×900`) screenshot of initial state.
- Click *"Rezervo pastrim"* → select an open time slot quick reply → enter patient name → verify new appointment appears live on the Reception Dashboard and capture desktop screenshot.
- Click *"Dhimbje urgjente"* → verify coral Urgent Handoff Alert appears and can be acknowledged.
- Capture mobile (`390×844`) screenshot verifying clean responsive layout with zero horizontal overflow.
- Visually inspect all captured screenshots with `read_file` and fix any spacing, contrast, or motion polish issues before finishing.

- [ ] **Step 4: Final commit**

```bash
git add README.md
git commit -m "docs: add deployment and clinic customization guide"
```
