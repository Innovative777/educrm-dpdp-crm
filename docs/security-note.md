# DPDP Act 2023 Compliance & Zero-Trust Security Note

**Product:** EduCRM — Omnichannel Admissions Platform  
**Prepared for:** NOVA '26 AI Hackathon (TAWG Creatology Pvt. Ltd. Case)  
**Regulatory Alignment:** Digital Personal Data Protection (DPDP) Act, 2023 (India)

---

## 1. Purpose & Data Fiduciary Posture
Higher-education admissions teams process sensitive prospective student data (phone numbers, email addresses, exam scores, guardian conversations, and campus visit records). EduCRM treats student records as **restricted personal data** under a **Zero-Trust, Least-Privilege** security posture—eliminating bulk spreadsheets, WhatsApp personal phone leakage, and unmonitored off-site access.

## 2. Safeguard Mapping to the DPDP Act, 2023

| DPDP Act Provision | EduCRM Technical Safeguard | Verification Point in App |
| :--- | :--- | :--- |
| **Sec. 4 & 6 — Notice & Valid Consent** | Explicit purpose-bound consent flag, version tag (`v2.1-2026`), and UTC timestamp captured on lead intake before counselling begins. | Lead Capture Modal & Student Profile *DPDP Consent* card |
| **Sec. 8(5) — Reasonable Security Safeguards** | Office static IP allowlist + registered hardware device token enforced at the **Next.js 16 proxy** (`src/proxy.ts`) AND re-verified in server API routes (defense-in-depth). | Top-bar **Demo Security Toggle** (`Allowed` vs `Blocked + Logged`) |
| **Sec. 8(4) — Data Minimisation & Access Limitation** | **Server-side PII masking & POC scoping:** raw `phone_raw` and `email_raw` never leave the backend. Counsellors receive only leads assigned to their `user_id` (`+91 98*** **210`, `a****@gmail.com`); direct out-of-scope ID lookups return `403 Forbidden` and log `UNAUTHORIZED_STUDENT_ACCESS`. Outbound calls/WhatsApp/SMS/email trigger server-side gateway routes using masked references. | `/students`, `/students/[id]`, Network JSON payload inspection |
| **Sec. 8(5) — Fail-Closed Admin Isolation** | `/security`, `/api/audit-logs`, `/api/devices`, and `/api/security/sentinel` are strictly restricted to `admin` / `manager` role verified server-side from the `httpOnly` session cookie (never client-supplied role headers). Non-admin roles see no admin nav link, receive `HTTP 403 Forbidden`, and generate an `UNAUTHORIZED_ADMIN_ACCESS` audit entry. | Switch role to Counsellor / Team Lead and request `/security` or `/api/audit-logs` |
| **Sec. 8(5) — Step-Up & Exfiltration Prevention** | Sensitive student profile views require a brief purpose-bound **access reason** recorded in `audit_logs`. Bulk export endpoints remain hard-blocked (`HTTP 403 Forbidden` + `BLOCKED_EXPORT`), PII fields disable copy/cut/context-menu, and profiles render a **dynamic diagonal watermark** (actor email, IP, live IST timestamp, access reason). | **Bulk Export** button, PII Copy Guard, Student Profile Access Reason Gate & watermark |
| **Sec. 8(6) — Breach Detection & Accountability** | Append-only, hash-chained `audit_logs` table (PostgreSQL trigger rejects `UPDATE`/`DELETE`). **AI Insider-Threat Sentinel** scans for off-hours access (22:00–06:00 IST), rapid profile-view bursts, repeated blocked exports, and unauthorized admin/cross-scope probes. | `/security` Admin Dashboard & `supabase/schema.sql` |
| **Sec. 11–14 — Data Principal Rights** | Row-level attribution per student (`lead_code`), consent versioning, and RBAC separation (**Counsellor** vs **Team Lead** vs **Manager/Admin**) simplify access, correction, and erasure requests. | Role Switcher & RLS policies in `supabase/schema.sql` |

## 3. Defense-in-Depth Flow
1. **Network, Device & Role Proxy (`src/proxy.ts`):** Requests from unapproved IPs or unregistered device tokens receive `403 Forbidden` before business logic executes, and non-admin requests to `/security` or admin APIs fail closed with `403` and `UNAUTHORIZED_ADMIN_ACCESS`.
2. **POC-Scoped Server Projections:** Counsellors query only rows matching their `user_id`; Team Leads query their pod; Admins query all rows. Client role headers are ignored in favor of the `httpOnly` session cookie.
3. **Database Protection:** Supabase PostgreSQL enforces Row-Level Security (RLS) plus a `students_masked` view and `prevent_audit_mutation()` trigger on `audit_logs`. If Supabase env vars are missing or tables are unseeded, the repository falls back cleanly to the local in-memory seed store.
4. **Step-Up, Deterrence & Attribution:** Opening a sensitive student profile requires a brief documented reason stored in `audit_logs`. Even verified office staff cannot bulk-export CSVs or copy masked contact strings, and every profile displays a live forensic watermark.
5. **Continuous AI Monitoring:** The Insider-Threat Sentinel (Gemini API with deterministic rule fallback) continuously scores anomalies and recommends containment actions such as device revocation or session step-up auth.

## 4. Production Hardening Checklist (Post-Hackathon)
- Replace demo `httpOnly` role cookie with signed Supabase Auth SSO JWT + TOTP MFA.
- Bind device tokens to WebAuthn passkeys or mTLS client certificates issued via MDM.
- Connect outbound relay routes to live Exotel / Knowlarity masked telephony and Meta WhatsApp Cloud API.
- Wire all write mutations in `src/lib/data/repository.ts` directly to Supabase PostgreSQL transactions.
- Stream `audit_logs` nightly to WORM object storage (S3 Object Lock / GCS Bucket Lock) for 3-year compliance retention.
