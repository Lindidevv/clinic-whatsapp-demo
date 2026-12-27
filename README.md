# Clinic WhatsApp Booking Demo

A standalone, live 24/7 interactive WhatsApp booking demo built for dental and medical clinics (pre-configured for **EDS Dental Clinic** in Prishtinë plus a second preset, **Vita Smile Dental Studio**).

A clinic owner opens one link (`/demo/eds`), taps a scenario or types in **Shqip** or **English**, and watches a patient message travel across a live signal pipeline and lock directly onto the clinic's reception calendar in under 2 seconds—with atomic conflict protection, rescheduling, cancellation, price/hours FAQs, and immediate receptionist escalation for urgent dental symptoms.

## Quick Local Run (60 seconds)

```bash
npm install
npm run dev
```

Open [http://localhost:3055/demo/eds](http://localhost:3055/demo/eds).

No database or API key is required locally:
- When `DATABASE_URL` is unset, the app uses a seeded in-memory store with realistic sample appointments.
- When `GEMINI_API_KEY` is unset (or if Gemini times out), the app transparently runs on the built-in bilingual Albanian/English booking engine.

## Free €0/month Production Deployment (No Credit Card Required)

1. **GitHub:** Push this repository to your personal GitHub account.
2. **Neon Postgres (Free Tier):** Create a free project at [neon.tech](https://neon.tech) and copy the `DATABASE_URL` connection string.
3. **Vercel Hobby (Free Tier):** Import the GitHub repo in [vercel.com](https://vercel.com), add `DATABASE_URL` in Environment Variables, and deploy.
   - Run `npx prisma db push` once against your Neon `DATABASE_URL` to create the 4 tables.
4. **Google Gemini Free Tier (Optional):** Create a free API key in [Google AI Studio](https://aistudio.google.com) and add `GEMINI_API_KEY` in Vercel (`GEMINI_MODEL=gemini-2.5-flash`).
5. **Real WhatsApp Number via Meta Cloud API (Optional — Door B):**
   - Create a free app at [developers.facebook.com](https://developers.facebook.com) and add **WhatsApp**.
   - Set Webhook Callback URL to `https://<your-domain>/api/webhooks/whatsapp` and subscribe to `messages`.
   - Set these 4 environment variables in Vercel:
     - `META_VERIFY_TOKEN`
     - `META_APP_SECRET` (verified via `X-Hub-Signature-256` HMAC; fails closed in production)
     - `META_ACCESS_TOKEN`
     - `META_PHONE_NUMBER_ID`

## Customize for Any Clinic in 30 Seconds

Open `src/config/clinics.ts` and add a new entry inside `CLINICS` with the clinic's slug, name, doctors, working hours, and services/prices. Your new live demo URL is immediately available at `/demo/<slug>`.

## Verification Commands

```bash
npm run typecheck
npm test
npm run build
```
