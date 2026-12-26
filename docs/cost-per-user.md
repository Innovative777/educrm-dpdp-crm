# EduCRM — Seat-Cost & Serverless Economics Sheet

**Architecture:** Next.js (App Router on Vercel) + Supabase PostgreSQL + Gemini 2.5 Flash + Masked Telephony/WhatsApp Gateways  
**FX Baseline:** `1 USD = ₹85` (illustrative planning rate)  
**Comparison Anchor:** Typical enterprise education CRM stack (Salesforce/LeadSquared + BI + DLP add-ons) averages **₹1,800 – ₹3,200 / counsellor / month**.

---

## 1. Monthly Infrastructure & AI Breakdown

| Component | Basis | 50 Seats | 100 Seats | 500 Seats |
| :--- | :--- | ---: | ---: | ---: |
| **Vercel Pro (Hosting + `src/proxy.ts`)** | Seat + bandwidth pool | $40 | $60 | $180 |
| **Supabase Pro (PG + RLS + Auth + Backups)** | Compute tier + storage | $25 | $75 | $260 |
| **Gemini Flash (Thread Briefs + Sentinel)** | ~45 briefs & 2 scans/seat/day | $8 | $16 | $75 |
| **Audit Log Cold Archive (R2 / S3 Object Lock)** | Append-only WORM storage | $4 | $8 | $35 |
| **Masked Telephony + WhatsApp Relay (Infra Fee)** | Platform API base (excl. carrier minutes) | $29 | $49 | $149 |
| **Total Monthly Platform Cost (USD)** | | **$106** | **$208** | **$699** |
| **Total Monthly Platform Cost (INR)** | @ ₹85 / USD | **₹9,010** | **₹17,680** | **₹59,415** |
| **Effective Cost per Counsellor Seat / Month** | | **$2.12 (₹180)** | **$2.08 (₹177)** | **$1.40 (₹119)** |

> *Carrier usage (telecom minutes, SMS DLT credits, Meta WhatsApp conversation templates) is pass-through at actuals (~₹140–₹280/seat/month depending on call volume).*

## 2. Why Unit Cost Drops as You Scale
1. **Zero Per-Seat Database Markup:** Supabase charges by compute and storage, not per counsellor login.
2. **Serverless Zero-Trust Proxy (`src/proxy.ts`):** IP allowlists, device token checks, and fail-closed admin isolation run inside Next.js 16 `src/proxy.ts` instead of dedicated VPN concentrators.
3. **High-Efficiency AI Routing:** Compact timeline payloads keep Gemini Flash Thread Briefs under ~800 input tokens per click; deterministic fallback handles offline or rate-limited events at $0.
4. **Built-In DLP:** Watermarking, PII masking, copy guards, and blocked exports eliminate third-party DLP seat licensing (~₹450/seat/month saved).

## 3. Annual Savings Snapshot (vs. ₹2,200/seat/mo Legacy CRM)

| Deployment Size | EduCRM Annual Platform Cost | Legacy CRM Annual Cost | Estimated Annual Savings |
| :--- | ---: | ---: | ---: |
| **50 Seats** | ₹1.08 L | ₹13.20 L | **₹12.12 L (92%)** |
| **100 Seats** | ₹2.12 L | ₹26.40 L | **₹24.28 L (92%)** |
| **500 Seats** | ₹7.13 L | ₹132.00 L | **₹124.87 L (95%)** |

*(Interactive calculator available inside the app at `/economics`.)*
