# Design System & Concept Card — Clinic WhatsApp Booking Demo

## Concept Card
- **Idea:** Watch a real patient WhatsApp message travel across a luminous surgical signal bridge and lock an appointment directly onto the clinic reception desk in under two seconds.
- **Metaphor:** Modern dental studio meets precision fiber-optic diagnostic instrument (Porcelain & Surgical Emerald).
- **Signature:** Live 3-zone interactive Message-to-Chair stage: pointer-tilting ceramic WhatsApp phone with moving specular highlight -> 60 fps luminous fibre conduit with directional light packets and lock shockwave -> live morphing clinic desk that turns open time chips into confirmed patient bookings and live revenue counters.
- **Emotion:** Immediate clarity in 3 seconds, calm clinical precision, tactile delight.
- **Motion verb:** Settle like porcelain, lock like a surgical click (exponential ease-out `cubic-bezier(0.16, 1, 0.3, 1)`).
- **Screenshot:** Desktop `1440x900` frame right after a patient books teeth cleaning: WhatsApp confirmation on left, emerald photon & 4 timed nodes in center, glowing confirmed booking card + updated active revenue on right.

## Palette Roles
- **Ground:** `#070C0B` (deep architectural obsidian-emerald)
- **Surface:** `#0F1715` (smoked clinical charcoal) / `#15201D` (raised interactive chip)
- **Ink:** `#F6F4EE` (enamel porcelain primary) / `#B6C7C0` (high-contrast secondary)
- **Muted:** `#7F968E` (metadata, passes AA on `#070C0B`)
- **Line:** `rgba(236, 245, 241, 0.09)` (architectural hairlines)
- **Accent:** `#10B981` (surgical emerald signal, WhatsApp live lock)
- **Warm Accent:** `#D9B97E` (champagne enamel for doctors, revenue, tour CTA)
- **Urgent Alert:** `#F43F5E` (clinical coral for acute symptom escalation)

## Typography
- **Display & UI:** `Plus Jakarta Sans` (weights 400, 500, 600, 700; display tracking `-0.035em`, tight leading `1.08`).
- **Data / Times / Prices:** `JetBrains Mono` (weights 400, 500, 600; strictly tabular numerals for slot times, response ms, prices, webhook URL).

## Interaction Language
- Primary buttons use vertical inner-text roll and crisp border/fill transitions; utility controls use subtle color/border shifts.
- Pointer-reactive ambient studio light and phone bezel specular sheen run only on fine-pointer devices and disable cleanly under `prefers-reduced-motion`.
- Zero em/en dashes in visible UI copy; zero eyebrow kickers above headings; zero emoji icons (Lucide icons + authored SVGs only).
