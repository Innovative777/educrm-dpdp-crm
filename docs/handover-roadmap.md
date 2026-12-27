# EduCRM — 30-Day Internship Handover Roadmap

**Prepared for:** TAWG Creatology Pvt. Ltd. (NOVA '26 AI Hackathon Handover)  
**Baseline Commit / Repo:** `https://github.com/Innovative777/educrm-dpdp-crm` (`main`)  
**Goal:** Close every gap between the 36-hour hackathon POC and a hardened, multi-tenant DPDP-compliant production deployment without rewriting core workflows.

---

## Day 1–7 · Identity, Real Network Trust & Durable Persistence

| Workstream | Current Gap (Hackathon Build) | Production Implementation | Exit Criterion |
| :--- | :--- | :--- | :--- |
| **Supabase Auth & SSO** | `educrm_role` is an unsigned `httpOnly` demo cookie (`src/lib/security/session.ts`). | Replace cookie role switcher with **Supabase Auth (OIDC/SSO + TOTP MFA)**. Resolve `role` and `team_name` from signed JWT / `public.users` lookup. | Zero demo role cookies remain; revoked user loses access immediately. |
| **Real IP & Device Attestation** | `src/proxy.ts` evaluates simulated IPs (`10.24.16.42` / `103.184.92.14`) and static token prefixes. | Extract trusted edge IP (`x-vercel-forwarded-for` / `x-real-ip`) against configurable office CIDRs; bind tokens to **WebAuthn passkeys or MDM-issued mTLS certs** checked against `registered_devices.status = 'active'`. | Unenrolled laptop or off-site IP fails closed (`403`) even with valid credentials. |
| **Live Audit & Device DB Reads** | `listAuditLogs()` and `listDevices()` read `globalThis.__EDUCRM_STORE__`; `appendAuditLog()` fires un-awaited inserts that can drop on serverless exit and fork hash chains. | Switch `listAuditLogs()`, `listDevices()`, and Sentinel queries to Supabase PostgreSQL. Replace client-side `prevHash` chaining with a serialized **Postgres RPC (`append_audit_entry`)** using an advisory lock + `INSERT ... RETURNING`. | Cold starts and concurrent serverless requests show identical, unbroken `audit_logs` chain. |
| **Carrier Webhooks & Idempotency** | `/api/interactions/simulate` uses a single-instance 60s in-memory dedup map (`__EDUCRM_SIM_DEDUP__`). | Add HMAC signature verification for **Exotel, Meta WhatsApp Cloud API, and MSG91** webhooks + a unique DB constraint on `(provider, external_event_id)` in `public.interactions`. | Replayed webhook payloads return `200` with zero duplicate rows or double intent boosts. |

---

## Day 8–21 · DPDP Operational Workflows & Admissions Ops

| Workstream | Scope | Key Safeguards | Exit Criterion |
| :--- | :--- | :--- | :--- |
| **Consent Withdrawal & Erasure (DPDP Sec. 6 & 12)** | Build self-serve Data Principal request workflow: consent status toggle, correction log, and right-to-erasure anonymization job. | Preserve non-PII statistical funnel metrics and immutable `audit_logs` while scrubbing `phone_raw`/`email_raw`/`full_name` (`crypto-shredding` or nullification). | Erasure request completes end-to-end with verifiable audit receipt. |
| **Counsellor SLA & Escalation Routing** | Track first-response SLA by source channel (e.g., `Hot` Web Chat/Call ≤ 15 min, `Warm` WhatsApp ≤ 2 hr); auto-escalate overdue leads to Team Lead. | Run via scheduled serverless cron (Vercel Cron / Supabase `pg_cron`) operating strictly on masked DTOs inside role scope. | Overdue leads surface cleanly in Pod Lead queue without cross-pod leakage. |
| **Controlled Export-Approval Workflow** | Keep bulk CSV export hard-blocked (`403`) by default. *Only if leadership approves*, add dual-control export requests (Requester → Admin + DPO sign-off, 15-min expiry, row cap, forensic watermark). | Re-use existing `BLOCKED_EXPORT` audit trail, generate single-use pre-signed download links, and notify Sentinel on every approval. | Zero unapproved exports possible; approved exports carry requester attribution. |
| **Live Relay Cutover** | Swap stubbed providers in `POST /api/students/[id]/actions` for Exotel masked calling, Meta WhatsApp templates, MSG91 DLT SMS, and SES India. | Keep raw phone/email resolution strictly inside server route handlers; store only masked targets in client responses and `audit_logs`. | Real outbound test call/template reaches test device with zero raw PII in DevTools. |

---

## Day 22–30 · Hardening, Load Testing & Cost Reconciliation

| Workstream | Scope | Exit Criterion |
| :--- | :--- | :--- |
| **Load & Concurrency Testing** | Run `k6` / Artillery tests simulating **50, 100, and 500 concurrent counsellors** (masked lists, step-up profile opens, webhook bursts, `403` proxy denials). | p95 API latency < 350 ms; zero cross-scope leaks or broken `audit_logs` hash links under load. |
| **WORM Log Archiving & Breach Runbook** | Nightly export of `audit_logs` to **S3 Object Lock / Cloudflare R2** (3-year immutable retention). Add DPDP Sec. 8(6) breach-notification tabletop checklist (Board + Data Principal templates). | Restorable archive verified against SHA-256 chain; breach runbook signed off. |
| **Per-Seat Unit Economics Reconciliation** | Compare actual Vercel, Supabase compute, Gemini Flash token usage, R2 storage, and carrier pass-through invoices against projections in [docs/cost-per-user.md](./cost-per-user.md) (`₹180 / ₹177 / ₹119` per seat/mo at `50 / 100 / 500` seats). | Actual spend stays within ±15% of modeled unit cost with alerts at 80% budget threshold. |

---

## Handover Sign-Off Checklist
- [ ] All `.env.local` / Vercel production secrets rotated and stored only in secret manager (never Git).
- [ ] `supabase/schema.sql` applied on dedicated `staging` and `production` projects (India region: `ap-south-1`).
- [ ] Role isolation regression tests pass (`counsellor`, `team_lead`, `admin`) across CI before every merge.
