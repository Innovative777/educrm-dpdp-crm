# EduCRM — 3-Minute Demo Video Script (One Clean Take)

**Event:** NOVA '26 AI Hackathon (TAWG Creatology Pvt. Ltd. Case)  
**Target Runtime:** `3:00` (180 seconds) · **Spoken Pace:** ~140 WPM (~420 spoken words)  
**Repository:** https://github.com/Innovative777/educrm-dpdp-crm (`2c24dbf`)  
**Rubric Map (100 pts):** Data Security `30` · Omnichannel `25` · UI `15` · Ease of Use `15` · Cost/User `15`

---

## Segment Breakdown & Exact On-Screen Cues

### 0:00–0:35 · DPDP Risk Hook & Fail-Closed Zero-Trust Gate
**Rubric Focus:** Data Security (`30 pts`) · ~82 words

- **On-Screen Action Cue:**
  1. Start on `/` as default **`Counsellor (Priya)`** (clean browser, `Office Device` green).
  2. At `0:12`, click top-bar toggle **`Outside IP`** (`Blocked` on narrow screens) → point cursor at **`HTTP 403 FORBIDDEN`**, `103.184.92.14`, `UNREG-EXT-00`, and **`Logged Hash`**.
  3. At `0:24`, click **`Switch to Registered Office Device`**, then briefly visit `/security` in the address bar while still as `Counsellor (Priya)` → flash the **`HTTP 403 FORBIDDEN • FAIL-CLOSED`** screen (`UNAUTHORIZED_ADMIN_ACCESS` hash). Hit browser Back to `/`.

> **Spoken Script:**  
> "India's DPDP Act enforcement hits full stride by **13 May 2027**, carrying penalties up to **₹250 crore**—and right now, admissions teams still share student phone numbers over spreadsheets and personal WhatsApp. Meet **EduCRM**, a zero-trust omnichannel CRM built for TAWG Creatology. Watch what happens when I simulate an **outside IP or unregistered device**: our Next.js proxy fails closed with **HTTP 403** before any data route runs. Even inside the office, a counsellor hitting `/security` directly triggers **403** and logs **`UNAUTHORIZED_ADMIN_ACCESS`**."

---

### 0:35–1:35 · Counsellor Workspace, Masked PII, Step-Up Gate, 7-Channel Simulator & AI Brief
**Rubric Focus:** Omnichannel (`25 pts`) + UI (`15 pts`) + Ease of Use (`15 pts`) · ~145 words

- **On-Screen Action Cue:**
  1. Back on `/` as **`Counsellor (Priya)`** — pause on SSR-hydrated KPI cards (**`6`** Scoped Active Leads, **`15`** Omnichannel Events, **`7/7 channels active`**), and point cursor at **`+91 98*** **210`** (masked PII) and note **no `Security & Sentinel` link** in the left sidebar.
  2. Click **`Aarav Kulkarni`** → lands on `/students/33333333-3333-4333-8333-333333333301` showing **`Step-Up Access Reason Required`**.
  3. Click preset **`Scheduled admissions counselling call`** → **`Unlock Profile`**.
  4. Move cursor across the **dynamic diagonal watermark** (email, IP, IST timestamp) and right-click/try copying **`+91 98*** **210`** to show the copy-guard toast.
  5. Click **`Simulate Channel Event`** → drawer opens → select **`WhatsApp`** (or **`Walk-in`**) → click **`Fire WhatsApp Event`** → watch the timeline update live.
  6. Click **`Generate 3-Bullet Brief`** inside **`AI 3-Bullet Thread Brief`** → show **3 bullets + `Hot` Intent score + Next Best Action**.

> **Spoken Script:**  
> "Here is **Priya's** counsellor workspace—clean, high-contrast, and server-hydrated with her **6** assigned leads only, zero clutter, and no admin link in navigation. Contact numbers like **`+91 98*** **210`** are masked **server-side**; raw PII never reaches the browser, and copy-selection is blocked. Opening **`EDU-2026-101`** triggers our DPDP **step-up access reason** prompt. Once unlocked, a live **diagonal watermark** stamps Priya's email, IP, and timestamp across the profile. Calls, WhatsApp, SMS, Email, Web Chat, Video, and Walk-ins sit in **one chronological timeline**. Let's fire a live event in the **Channel Simulator**—it lands instantly across all **7 of 7 channels**. Outbound call and WhatsApp buttons relay through server gateway routes, never exposing raw numbers. One click generates our **AI 3-Bullet Thread Brief** with lead intent and next best action—powered by Gemini with deterministic offline fallback."

---

### 1:35–2:20 · Admin Isolation, Audit Ledger & Hard-Blocked Export
**Rubric Focus:** Data Security (`30 pts`) + Ease of Use (`15 pts`) · ~102 words

- **On-Screen Action Cue:**
  1. Use top-bar **`Role:`** dropdown → switch to **`Manager / Admin (Kavya)`** → notice **`Security & Sentinel`** appears in the left sidebar.
  2. Click **`Security & Sentinel`** (`/security`).
  3. Click **`Test 403 Export Block`** (or top-bar **`Bulk Export`**) → toast confirms **`Bulk Export Blocked (HTTP 403)`** + audit hash.
  4. Scroll briefly from **`Insider-Threat Sentinel`** risk cards (flagging rapid views, off-hours IST access, repeated blocked exports, and RBAC probes) down to **`Registered Office Devices`** (`Approve` / `Revoke`) and the hash-chained **`audit_logs`** table showing **`UNAUTHORIZED_ADMIN_ACCESS`** and **`BLOCKED_EXPORT`**.

> **Spoken Script:**  
> "Notice Priya and Team Leads never even see `/security`. Switching to **Manager / Admin** reveals the **Security & Sentinel** command center—enforced strictly server-side from an `httpOnly` cookie, never spoofable headers. Let's click **Bulk Export**: `POST /api/export` permanently fails closed with **HTTP 403** and appends a hash-chained **`BLOCKED_EXPORT`** entry. Right beside it, the **Insider-Threat Sentinel** flags rapid profile views, off-hours IST access, blocked exports, and our earlier **`UNAUTHORIZED_ADMIN_ACCESS`** probe. Admins approve or revoke hardware device tokens here, while PostgreSQL triggers lock `audit_logs` as append-only—turning compliance from a quarterly headache into continuous proof."

---

### 2:20–3:00 · Seat Economics & Clean IP Handover
**Rubric Focus:** Cost/User (`15 pts`) + Closing · ~90 words

- **On-Screen Action Cue:**
  1. Click **`Seat Economics`** (`/economics`) in the left sidebar.
  2. Click **`50`**, **`100`**, and **`500 Counsellor Seats`** cards, toggle **`INR` / `USD`**, and briefly drag the slider to show live scaling.
  3. Keep cursor over **`Innovative777/educrm-dpdp-crm`** repo note or switch tab briefly to the public GitHub repo showing `README.md`, `supabase/schema.sql`, `supabase/seed.sql`, `docs/security-note.md`, and `docs/cost-per-user.md`.

> **Spoken Script:**  
> "Finally, cost transparency. Because EduCRM runs lean on serverless **Next.js on Vercel**, **Supabase PostgreSQL**, and **Gemini Flash**, there is no per-seat database markup or third-party DLP license. At **50 seats**, platform cost is **₹180 ($2.12)** per counsellor per month; at **100 seats**, **₹177 ($2.08)**; and at **500 seats**, it drops to **₹119 ($1.40)**—over **92% cheaper** than a legacy ₹2,200 CRM stack. Full SQL schemas, RLS policies, Mermaid architecture, DPDP security note, and cost sheet are live at **`Innovative777/educrm-dpdp-crm`**—ready for clean IP handover and Vercel deploy today."

---

## Pacing Check Summary

| Segment | Duration | Spoken Words (approx.) | Rubric Points Covered |
| :--- | :--- | ---: | :--- |
| 0:00–0:35 DPDP Hook & Zero-Trust Gate | 35 s | ~82 words | Data Security (30) |
| 0:35–1:35 Counsellor View, Timeline & AI | 60 s | ~145 words | Omnichannel (25) + UI (15) + Ease of Use (15) |
| 1:35–2:20 Admin Isolation & Export Block | 45 s | ~102 words | Data Security (30) + Ease of Use (15) |
| 2:20–3:00 Seat Economics & IP Handover | 40 s | ~90 words | Cost/User (15) |
| **Total** | **180 s (3:00)** | **~419 words (~140 WPM)** | **100 / 100 pts** |

*(Tip: Keep a 2-second pause after clicking `Outside IP`, `Unlock Profile`, `Fire WhatsApp Event`, and `Bulk Export` so viewers clearly see every badge, toast, and HTTP 403 hash.)*
