# EduCRM — 1-Page Recording & Judge Q&A Cheat Sheet

**Repo:** https://github.com/Innovative777/educrm-dpdp-crm (`2c24dbf`)  
**Demo Routes:** `/` · `/students/33333333-3333-4333-8333-333333333301` · `/pipeline` · `/security` · `/economics`

---

## Part 1 · 5-Step Pre-Recording Checklist

1. **Fresh Server, Zero Stale Tabs:** Stop any old dev servers, run `npm run build && npm run start` (or open your live Vercel URL), and close every unrelated browser tab.
2. **Incognito Window & Clean Cookies:** Open a fresh **Incognito / Private** window so `educrm_role` starts on default **`Counsellor (Priya)`** and `educrm_security_mode` starts on **`Office Device`**. Clear `sessionStorage` if you already unlocked `EDU-2026-101`.
3. **Browser Zoom & Viewport:** Set resolution to **1920×1080** (or 1440×900), browser zoom **100%** (`110%` only if text looks small on mobile preview), and **hide bookmarks bar** (`Ctrl+Shift+B` / `Cmd+Shift+B`). Enable **Do Not Disturb**.
4. **Screen Recorder & Audio Check:** Test **OBS Studio** (30 fps, 1080p, Desktop Audio muted) or **Windows Game Bar (`Win+G`)** / macOS QuickTime. Record a 5-second mic test to confirm crisp voice and no echo.
5. **Quick Dry-Run Click Check:** Click **Office Device ↔ Outside IP**, unlock **`EDU-2026-101`** (then click **`Lock Profile`** to reset the step-up prompt before hitting Record!), and keep the **GitHub tab** pinned right behind the app for the `2:50` handover shot.

---

## Part 2 · 5 Toughest Judge Q&A Questions (2-Sentence Answers)

### 1. *"Isn't PII masking just hiding data in the UI—couldn't a counsellor inspect DevTools?"*
No—masking happens **strictly on the server** inside `toMaskedStudent()` before JSON ever leaves our API route; `phoneRaw` and `emailRaw` are physically stripped from client payloads (`hasPhoneRaw: false`, `hasEmailRaw: false`). Outbound calls, WhatsApp, SMS, and email dispatch through server-side gateway routes that resolve the raw contact only internally and return masked targets.

### 2. *"What happens to data persistence on serverless hosting like Vercel?"*
`src/lib/data/repository.ts` uses a **dual-mode adapter**: when `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured and seeded, all reads **and** writes (`createStudentLead`, `updateStudentLead`, `appendInteraction`, `updateDeviceStatus`, `audit_logs`) persist to Supabase PostgreSQL. If env vars are absent or tables are unseeded during an offline demo, it falls back seamlessly to `globalThis.__EDUCRM_STORE__` so the app never boots broken.

### 3. *"Why didn't you implement full client-side end-to-end encryption (E2EE)?"*
Full client-side E2EE breaks core admissions CRM workflows like server-side omnichannel indexing, masked telephony/WhatsApp relays, role-scoped queries, and automated Sentinel auditing. Instead, we enforce pragmatic **defense-in-depth**: TLS in transit, Supabase encryption at rest, server-side PII masking, POC-scoped `403` isolation, dynamic watermarks, copy guards, and append-only audit logs.

### 4. *"How does EduCRM actually map to India's DPDP Act, 2023?"*
It directly implements **Sec. 4 & 6** (versioned purpose-bound consent at intake), **Sec. 8(4)** (data minimisation via server masking & POC user scoping), **Sec. 8(5)** (IP/device allowlist via `src/proxy.ts`, fail-closed admin isolation, step-up access reason, copy/export guards, forensic watermark), and **Sec. 8(6)** (immutable hash-chained `audit_logs` + AI Insider-Threat Sentinel). A full provision-by-provision matrix is committed in `docs/security-note.md`.

### 5. *"What is your production hardening roadmap post-hackathon / during internship?"*
In Weeks 1–4, we replace the demo `httpOnly` role cookie with **Supabase Auth SSO JWT + TOTP MFA**, bind device tokens to **WebAuthn passkeys / MDM mTLS certs**, and wire live **Exotel masked telephony + Meta WhatsApp Cloud API** webhooks. In Weeks 5–8, we add nightly WORM archiving (`S3 Object Lock` / R2) of `audit_logs` for 3-year compliance retention and automated consent-withdrawal erasure workflows.

---

## Quick Stats Reference (For Spontaneous Questions)
- **Active Roles:** `counsellor` (Priya, `6` leads), `team_lead` (Arjun, Pod A `9` leads), `admin` / `manager` (Kavya, `12` leads + `/security`)
- **Channels (7/7):** Call · WhatsApp · SMS · Email · Web Chat · Video · Walk-in
- **Seat Economics (@ ₹85/USD):** 50 seats = **₹180 ($2.12)/mo** · 100 seats = **₹177 ($2.08)/mo** · 500 seats = **₹119 ($1.40)/mo** (92–95% savings vs. ₹2,200 legacy stack)
- **AI Fallback:** Uses `GEMINI_API_KEY` (`gemini-2.5-flash`) with deterministic offline fallback for Thread Briefs & Insider-Threat Sentinel
