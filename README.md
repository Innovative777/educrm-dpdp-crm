# EduCRM — DPDP-Compliant Omnichannel Admissions CRM

> Built for the **NOVA '26 AI Hackathon** (TAWG Creatology Pvt. Ltd. case).  
> Next.js (App Router) · TypeScript · Tailwind CSS · shadcn/ui · Supabase · Gemini API

EduCRM unifies all **7 admissions channels** into a single chronological student workspace while enforcing **Zero-Trust DPDP Act 2023 controls** (IP + device allowlists, server-side PII masking, copy/export guards, forensic watermarks, immutable audit trail, and AI Insider-Threat Sentinel).

It boots cleanly out of the box with **zero external keys** using an automatic in-memory seed adapter and deterministic AI fallback—and seamlessly connects to **Supabase** and **Gemini API** as soon as env vars are added.

## Video Demonstration

- **[Watch the 3-Minute EduCRM Demo Video (Google Drive)](https://drive.google.com/file/d/19r2Qykgdq4fR-7oYiM7REPTwmM4C4ePx/view?usp=drivesdk)**

---

## Architecture Diagram

```mermaid
flowchart LR
  subgraph Client["Counsellor / Lead / Admin Browser"]
    UI["Next.js App Router UI\n(Kanban, Timeline, Watermark, Copy Guard)"]
    TOGGLE["Demo Security Toggle\n& Channel Simulator Drawer"]
  end

  subgraph Edge["Zero-Trust Network Gate"]
    PROXY["Next.js Proxy / Middleware\nIP Allowlist + Device Token Check"]
  end

  subgraph API["Server Route Handlers (App Router)"]
    STU["/api/students & /[id]\n(PII Masking + Role Scope)"]
    ACT["/api/students/[id]/actions\n(Masked Call / WA / SMS / Email)"]
    SIM["/api/interactions/simulate\n(7-Channel Event Injector)"]
    EXP["/api/export\n(Hard 403 Forbidden + Audit Log)"]
    AI["/api/ai/brief & /api/security/sentinel\n(Gemini Flash + Safe Fallback)"]
    AUD["/api/audit-logs & /api/devices"]
  end

  subgraph Data["Data & Intelligence Layer"]
    ADAPT["Dual-Mode Repository Adapter"]
    SB[("Supabase PostgreSQL\nRLS + students_masked + Immutable Triggers")]
    MEM[("In-Memory Fallback Store\n(Instant Offline Demo Seed)")]
    GEM["Google Gemini API\n(GEMINI_API_KEY)"]
  end

  UI --> PROXY
  TOGGLE --> PROXY
  PROXY -- "403 Blocked + Log" --> UI
  PROXY -- "Allowed" --> STU
  PROXY -- "Allowed" --> ACT
  PROXY -- "Allowed" --> SIM
  PROXY -- "Always 403" --> EXP
  PROXY -- "Allowed" --> AI
  PROXY -- "Role Scoped" --> AUD

  STU --> ADAPT
  ACT --> ADAPT
  SIM --> ADAPT
  EXP --> ADAPT
  AUD --> ADAPT
  AI --> ADAPT
  AI --> GEM

  ADAPT -- "Env vars set" --> SB
  ADAPT -- "Zero-config fallback" --> MEM
```

---

## Key Capabilities Mapped to Hackathon Priorities

1. **Zero-Trust Data Security**
   - Edge proxy/middleware checks **Office IP Allowlist** + **Registered Device Token**.
   - Visible **Demo Security Toggle** in the top bar: switch between **Registered Office Device (Allowed)** and **Outside IP / Unregistered Device (Blocked + Logged)**.
   - **PII Masking:** raw phone/email never leave the server (`+91 98*** **210`, `a****@gmail.com`). Outbound Call/WhatsApp actions execute via server API routes.
   - **Export & Copy Guards:** `/api/export` returns `403 Forbidden` and logs `BLOCKED_EXPORT`; PII fields disable selection/copy/context-menu; dynamic diagonal watermark overlays every student profile with actor email, IP, and live IST timestamp.
   - **Immutable Audit Trail:** Append-only, hash-chained `audit_logs` ledger (protected by PostgreSQL `prevent_audit_mutation()` triggers in `supabase/schema.sql`).
2. **One CRM for Every Channel**
   - Unified chronological timeline across **Calls, WhatsApp, SMS, Email, Web Chat, Video, and Walk-ins**.
   - Interactive **Channel Simulator Drawer** to inject live events across all 7 channels during demos.
   - Interactive **Kanban Pipeline** (*New Lead → Contacted → Counselling Done → Application → Enrolled*), Lead Capture & Allocation, and **Role-Based Views** (**Counsellor**, **Team Lead**, **Manager/Admin**).
3. **High-Logic AI (with Safe Fallback)**
   - **3-bullet Thread Brief** + **Lead Intent Score** (*Hot / Warm / Cold*) powered by `GEMINI_API_KEY` (with deterministic fallback when absent).
   - **Insider-Threat Sentinel** on `/security` flagging rapid profile views, off-hours access (22:00–06:00 IST), and repeated blocked exports.
4. **Cost-Per-User Transparency**
   - Interactive `/economics` view comparing serverless costs across **50 / 100 / 500** counsellor seats (plus custom seat slider, INR/USD toggle).

---

## Quick Start (Local Development)

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Copy env template for Supabase + Gemini
cp .env.example .env.local

# 3. Run the development server (works with zero env vars!)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Connecting Supabase (Optional)
1. Create a new Supabase project.
2. Run [`supabase/schema.sql`](./supabase/schema.sql) in the SQL Editor.
3. Run [`supabase/seed.sql`](./supabase/seed.sql) in the SQL Editor.
4. Populate `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.

### Connecting Gemini AI (Optional)
Add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL=gemini-2.5-flash`) to `.env.local`. When omitted, EduCRM automatically uses the deterministic mock engine and labels the UI badge clearly as `Fallback Engine`.

---

## Demo Walkthrough for Judges (90 Seconds)

1. Open `/` and inspect the role-scoped workspace as **Priya Sharma (Counsellor)**.
2. Click any student (e.g., *Aarav Kulkarni*) to inspect the **dynamic watermark**, **copy-guarded masked PII**, and **unified 7-channel timeline**.
3. Click **Generate Thread Brief** to run Gemini / deterministic analysis (**3 bullets + Hot/Warm/Cold score**).
4. Open **Simulate Event** drawer, pick any of the 7 channels, and inject an incoming message—watch the timeline update live.
5. Click **Bulk Export** in the top bar → instant `403 Forbidden` toast + immutable `BLOCKED_EXPORT` log.
6. Flip the top-bar **Demo Security Toggle** to **Outside IP / Unregistered** → live Zero-Trust block gate appears with HTTP `403` and audit reference.
7. Flip back to **Registered Office Device**, switch role to **Manager/Admin**, and open `/security` to inspect the **Insider-Threat Sentinel**, **Registered Office Devices** approval queue, and **Immutable Audit Trail**.
8. Open `/economics` for transparent 50 / 100 / 500 seat unit economics.

---

## Deploying to Vercel

```bash
# Option A: CLI deploy
npm i -g vercel
vercel

# Option B: Connect Git repository in Vercel Dashboard
# Add env vars (optional): NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
# SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY
```

---

## Documentation
- [`docs/security-note.md`](./docs/security-note.md) — 1-page DPDP Act 2023 safeguards summary
- [`docs/cost-per-user.md`](./docs/cost-per-user.md) — Serverless seat-cost breakdown (50 / 100 / 500 seats)
- [`docs/handover-roadmap.md`](./docs/handover-roadmap.md) — 30-day internship handover roadmap
- [`docs/educrm-pitch-deck.html`](./docs/educrm-pitch-deck.html) — 10-slide print-to-PDF executive pitch deck
- [`docs/qa-prep.md`](./docs/qa-prep.md) — Pre-recording & judge Q&A cheat sheet
- [`supabase/schema.sql`](./supabase/schema.sql) — Tables, `students_masked` view, immutability triggers, and RLS
- [`supabase/seed.sql`](./supabase/seed.sql) — Realistic Indian higher-ed leads, 3 roles, devices, and multi-channel logs
