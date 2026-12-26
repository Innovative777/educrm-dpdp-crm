"use client";

import { useState } from "react";
import { Calculator, TrendingDown, Server, ShieldCheck, Sparkles } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ECONOMICS_PRESETS,
  LEGACY_SEAT_COST_INR,
  USD_TO_INR,
  calculateSeatEconomics,
} from "@/lib/economics";
import { cn } from "@/lib/utils";

export default function EconomicsPage() {
  const [seats, setSeats] = useState(100);
  const [currency, setCurrency] = useState<"INR" | "USD">("INR");

  const active = calculateSeatEconomics(seats);

  const fmtMoney = (usd: number) => {
    if (currency === "USD") {
      return `$${usd.toLocaleString("en-US")}`;
    }
    return `₹${Math.round(usd * USD_TO_INR).toLocaleString("en-IN")}`;
  };

  const rows = [
    {
      name: "Vercel Pro (Next.js App Router + Edge Zero-Trust Proxy)",
      note: "IP allowlist & device checks with zero VPN appliance",
      usd: active.vercelUsd,
      icon: Server,
    },
    {
      name: "Supabase Pro (PostgreSQL + RLS + Backups)",
      note: "Zero per-seat DB fee; scales by compute & storage",
      usd: active.supabaseUsd,
      icon: ShieldCheck,
    },
    {
      name: "Gemini 2.5 Flash (Thread Briefs + Sentinel)",
      note: "~45 compact briefs & 2 Sentinel scans / seat / day",
      usd: active.geminiUsd,
      icon: Sparkles,
    },
    {
      name: "Immutable Audit Archive (S3 / R2 Object Lock)",
      note: "Append-only DPDP retention archive",
      usd: active.auditArchiveUsd,
      icon: ShieldCheck,
    },
    {
      name: "Masked Telephony & WhatsApp Relay (Infra Base)",
      note: "Platform fee; carrier minutes & DLT SMS pass-through",
      usd: active.relayInfraUsd,
      icon: Calculator,
    },
  ];

  return (
    <AppShell bypassGate>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge variant="info" className="text-[10px] uppercase tracking-wider">
              Serverless Unit Economics
            </Badge>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              Cost-Per-User Transparency
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Built on lean serverless hosting (Vercel + Supabase + Gemini Flash) with built-in DLP — saving 90%+ vs. legacy per-seat CRMs.
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
            {(["INR", "USD"] as const).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setCurrency(cur)}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                  currency === cur
                    ? "bg-[#0f2942] text-white"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                {cur}
              </button>
            ))}
          </div>
        </div>

        {/* 50 / 100 / 500 Preset Comparison Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ECONOMICS_PRESETS.map((preset) => {
            const selected = seats === preset.seats;
            return (
              <button
                key={preset.seats}
                type="button"
                onClick={() => setSeats(preset.seats)}
                className={cn(
                  "text-left rounded-xl border p-5 transition-all cursor-pointer",
                  selected
                    ? "border-[#0f2942] bg-[#0f2942] text-white shadow-md"
                    : "border-slate-200 bg-white hover:border-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                )}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "text-xs font-semibold uppercase tracking-wider",
                      selected ? "text-blue-200" : "text-slate-500"
                    )}
                  >
                    {preset.seats} Counsellor Seats
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      selected
                        ? "bg-emerald-500/20 text-emerald-200"
                        : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    )}
                  >
                    -{preset.savingsPercent}% vs legacy
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold tracking-tight tabular-nums">
                    {currency === "INR"
                      ? `₹${preset.perSeatInr}`
                      : `$${preset.perSeatUsd.toFixed(2)}`}
                  </span>
                  <span
                    className={cn(
                      "text-xs",
                      selected ? "text-slate-300" : "text-slate-500"
                    )}
                  >
                    / seat / month
                  </span>
                </div>
                <div
                  className={cn(
                    "mt-2 text-xs",
                    selected ? "text-slate-300" : "text-slate-500"
                  )}
                >
                  Total monthly infra: {fmtMoney(preset.totalUsd)}
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Slider & Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader className="pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Interactive Monthly Cost Breakdown</CardTitle>
                  <CardDescription>
                    Adjust counsellor headcount to model serverless scaling economics (FX: 1 USD = ₹{USD_TO_INR})
                  </CardDescription>
                </div>
                <span className="font-mono text-sm font-bold text-slate-900 bg-slate-100 border border-slate-200 px-3 py-1 rounded-lg">
                  {seats} seats
                </span>
              </div>
              <input
                type="range"
                min={25}
                max={1000}
                step={25}
                value={seats}
                onChange={(e) => setSeats(Number(e.target.value))}
                aria-label="Counsellor seats slider"
                className="mt-4 w-full accent-[#0f2942] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>25</span>
                <span>100</span>
                <span>250</span>
                <span>500</span>
                <span>750</span>
                <span>1,000</span>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="divide-y divide-slate-100">
                {rows.map((row) => {
                  const pct = Math.round((row.usd / active.totalUsd) * 100);
                  return (
                    <div key={row.name} className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-900">{row.name}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{row.note}</p>
                        <div className="mt-2 h-1.5 w-full max-w-sm rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-blue-700 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {fmtMoney(row.usd)}
                        </div>
                        <div className="text-[10px] text-slate-400">{pct}% share</div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Total Monthly Platform Cost
                </span>
                <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {fmtMoney(active.totalUsd)}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-emerald-200 bg-emerald-50/40">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-emerald-950">
                <TrendingDown className="h-4 w-4 text-emerald-700" />
                Legacy CRM Savings
              </CardTitle>
              <CardDescription className="text-emerald-800/80">
                Compared against ₹{LEGACY_SEAT_COST_INR.toLocaleString("en-IN")}/seat/mo enterprise stack (CRM + DLP + BI)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-white p-4">
                <div className="text-[11px] text-slate-500">Estimated Annual Savings</div>
                <div className="mt-1 text-3xl font-bold text-emerald-700 tabular-nums">
                  ₹{active.annualSavingsLakhs} L
                </div>
                <div className="mt-1 text-[11px] font-medium text-emerald-700">
                  {active.savingsPercent}% lower TCO at {seats} seats
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="flex justify-between text-slate-700 mb-1">
                    <span>Legacy CRM Stack</span>
                    <span className="font-mono font-semibold">
                      ₹{active.legacyTotalInr.toLocaleString("en-IN")}/mo
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                    <div className="h-full w-full bg-slate-500 rounded-full" />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-emerald-900 mb-1">
                    <span className="font-semibold">EduCRM Serverless</span>
                    <span className="font-mono font-semibold">
                      ₹{active.totalInr.toLocaleString("en-IN")}/mo
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-emerald-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full"
                      style={{ width: `${Math.max(4, 100 - active.savingsPercent)}%` }}
                    />
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-emerald-900/80 leading-relaxed pt-1">
                Carrier pass-through usage (telecom minutes, DLT SMS credits, Meta WhatsApp conversation fees) is billed directly by providers at actuals (~₹140–₹280/seat/mo).
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
