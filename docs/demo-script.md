# EduCRM — 3-Minute Demo Video Script (One Clean Take)

**Event:** NOVA '26 AI Hackathon (TAWG Creatology Pvt. Ltd. Case) · Teams Demo: Dec 28, 2026 (6:00–8:30 PM IST)  
**Target Runtime:** `3:00` (180 seconds) · **Spoken Pace:** ~140 WPM (~425 spoken words)  
**Repository:** https://github.com/Innovative777/educrm-dpdp-crm (`408da43`)  
**Rubric Map (100 pts):** Data Security `30` · Omnichannel `25` · UI `15` · Ease of Use `15` · Cost/User `15`

---

## Segment Breakdown & Exact On-Screen Cues

### 0:00–0:35 · DPDP Risk Hook & Fail-Closed Zero-Trust Gate
**Rubric Focus:** Data Security (`30 pts`) · ~82 words

- **On-Screen Action Cue:**
  1. Start on `/` as default **`Counsellor (Priya)`** (fresh Incognito tab, top-bar **`Office Device`** green).
  2. At `0:12`, click top-bar toggle **`Outside IP`** (`Blocked` on narrow screens) → cursor over **`HTTP 403 FORBIDDEN`**, `103.184.92.14`, `UNREG-EXT-00`, and **`Logged Hash`**.
  3. At `0:24`, click **`Switch to Registered Office Device`**, then navigate to `/security` in the address bar while still as `Counsellor (Priya)` → flash the **`HTTP 403 FORBIDDEN • FAIL-CLOSED`** screen (`UNAUTHORIZED_ADMIN_ACCESS` hash). Hit browser Back to `/`.

> **Spoken Script:**  
> "India's DPDP Act hits full enforcement by **13 May 2027**, carrying penalties up to **₹250 crore**—yet admissions teams still share student phones over spreadsheets and personal WhatsApp. Meet **EduCRM**, a zero-trust omnichannel CRM for TAWG Creatology. Watch me toggle **Outside IP**: our Next.js proxy fails closed with **HTTP 403** before any data route runs. Even inside the office, a counsellor hitting `/security` directly gets **403** and logs **`UNAUTHORIZED_ADMIN_ACCESS`**."

---

### 0:35–1:35 · Counsellor Workspace, Masked PII, Step-Up Gate, Idempotent 7-Channel Simulator & AI Brief
**Rubric Focus:** Omnichannel (`25 pts`) + UI (`15 pts`) + Ease of Use (`15 pts`) · ~147 words

- **On-Screen Action Cue:**
  1. Back on `/` as **`Counsellor (Priya)`** — pause on SSR-hydrated KPI cards (**`6`** Scoped Active Leads, **`15`** Omnichannel Events, **`7/7 channels active`**), point at **`+91 98*** **210`** (masked PII), and note **no `Security & Sentinel` link** in the sidebar.
  2. Click **`Aarav Kulkarni`** → `/students/33333333-3333-4333-8333-333333333301` shows **`Step-Up Access Reason Required`**.
  3. Click preset **`Scheduled admissions counselling call`** → **`Unlock Profile`**.
  4. Hover across the **dynamic diagonal watermark** (email, IP, IST timestamp) and right-click/try copying **`+91 98*** **210`** to show the copy-guard toast.
  5. Click **`Simulate Channel Event`** → select **`WhatsApp`** → click **`Fire WhatsApp Event`** → live timeline updates. *(Optional 2-second proof: re-open and fire the same event immediately to flash the **`Duplicate event suppressed`** toast from our 60s idempotency guard on `/api/interactions/simulate`.)*
  6. Click **`Generate 3-Bullet Brief`** inside **`AI 3-Bullet Thread Brief`** → show **3 bullets + `Hot` intent score + Next Best Action**.

> **Spoken Script:**  
> "This is **Priya's** workspace—server-hydrated with her **6** assigned leads only, clean hierarchy, and zero admin navigation. Contacts like **`+91 98*** **210`** are masked **server-side**; raw PII never reaches the browser, and copy-selection is blocked. Opening **`EDU-2026-101`** requires a DPDP **step-up access reason** before unlocking. Inside, a **diagonal watermark** stamps Priya's email, IP, and IST time, while Calls, WhatsApp, SMS, Email, Web Chat, Video, and Walk-ins merge into **one timeline**. Fire a live event in the **Channel Simulator**—it lands across all **7 of 7 channels**, and `/api/interactions/simulate` enforces a **60-second idempotency guard** so retries never duplicate rows or inflate intent. Outbound buttons relay server-side, and one click runs our **AI 3-Bullet Thread Brief** via Gemini with deterministic offline fallback."

---

### 1:35–2:20 · Admin Isolation, DPDP Readiness Matrix, Audit Ledger & Export Block
**Rubric Focus:** Data Security (`30 pts`) + Ease of Use (`15 pts`) · ~109 words

- **On-Screen Action Cue:**
  1. Switch top-bar **`Role:`** dropdown to **`Manager / Admin (Kavya)`** → **`Security & Sentinel`** appears in the left sidebar.
  2. Open `/security` → click **`Test 403 Export Block`** (or top-bar **`Bulk Export`**) → toast shows **`Bulk Export Blocked (HTTP 403)`** + audit hash.
  3. Pause on the **`Insider-Threat Sentinel`** risk cards, then scroll cleanly to the **`DPDP Breach & Export Readiness`** card highlighting the 3 columns (**`Active Controls` • `LIVE`**, **`Unverified / Simulated` • `POC`**, **`Week-1 Remediation` • `DAY 1–7`**).
  4. Glance down at **`Registered Office Devices`** (`Approve` / `Revoke`) and the hash-chained **`audit_logs`** table showing **`UNAUTHORIZED_ADMIN_ACCESS`** and **`BLOCKED_EXPORT`**.

> **Spoken Script:**  
> "Priya and Team Leads never even see `/security`. Switching to **Manager / Admin** opens **Security & Sentinel**—gated server-side by an `httpOnly` cookie, ignoring spoofed headers. Clicking **Bulk Export** permanently hits **HTTP 403** on `POST /api/export` and appends a hash-chained **`BLOCKED_EXPORT`** row. **Insider-Threat Sentinel** flags rapid views, off-hours access, blocked exports, and our earlier admin probe. Right below sits our **DPDP Breach & Export Readiness** card—honestly separating live controls, simulated hackathon pieces, and Week-1 remediation steps. Admins manage device tokens here while PostgreSQL triggers keep `audit_logs` append-only."

---

### 2:20–3:00 · Seat Economics & Commit `408da43` Handover
**Rubric Focus:** Cost/User (`15 pts`) + Closing · ~89 words

- **On-Screen Action Cue:**
  1. Click **`Seat Economics`** (`/economics`) in the left sidebar.
  2. Click **`50`**, **`100`**, and **`500 Counsellor Seats`**, toggle **`INR` / `USD`**, and briefly drag the seat slider.
  3. Switch to the pinned GitHub tab (`Innovative777/educrm-dpdp-crm` at commit **`408da43`**) showing `README.md`, `supabase/schema.sql`, `supabase/seed.sql`, `docs/security-note.md`, `docs/cost-per-user.md`, and `docs/handover-roadmap.md`.

> **Spoken Script:**  
> "Finally, unit economics. On lean serverless **Next.js**, **Supabase PostgreSQL**, and **Gemini Flash**, there is no per-seat database markup or extra DLP fee. Monthly cost runs **₹180 ($2.12)** per seat at **50**, **₹177 ($2.08)** at **100**, and **₹119 ($1.40)** at **500 seats**—over **92% below** a ₹2,200 legacy stack. Schemas, RLS policies, Mermaid architecture, DPDP safeguards, and our **30-day handover roadmap** are live at **`Innovative777/educrm-dpdp-crm`**, commit **`408da43`**—ready for TAWG Creatology deployment today."

---

## Pacing Check Summary

| Segment | Duration | Spoken Words | Rubric Points Covered |
| :--- | :--- | ---: | :--- |
| 0:00–0:35 DPDP Hook & Zero-Trust Gate | 35 s | ~82 | Data Security (30) |
| 0:35–1:35 Counsellor View, Idempotent Simulator & AI Brief | 60 s | ~147 | Omnichannel (25) + UI (15) + Ease of Use (15) |
| 1:35–2:20 Admin Isolation, Readiness Matrix & Export Block | 45 s | ~109 | Data Security (30) + Ease of Use (15) |
| 2:20–3:00 Seat Economics & `408da43` Handover | 40 s | ~89 | Cost/User (15) |
| **Total** | **180 s (3:00)** | **~427 (~142 WPM)** | **100 / 100 pts** |

*(Tip: Hold a 2-second pause after clicking `Outside IP`, `Unlock Profile`, `Fire WhatsApp Event`, `Test 403 Export Block`, and on the `DPDP Breach & Export Readiness` card so judges can read every label cleanly.)*
