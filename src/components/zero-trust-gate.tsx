"use client";

import Link from "next/link";
import { ShieldBan, ArrowRight, Terminal, ShieldCheck } from "lucide-react";
import { useApp } from "./app-provider";
import { Button } from "./ui/button";

export function ZeroTrustGate() {
  const { session, toggleSecurityMode, busy, lastBlockedAuditHash } = useApp();

  return (
    <div className="mx-auto max-w-2xl py-10">
      <div className="rounded-2xl border border-rose-200 bg-white p-8 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-50 border border-rose-200 text-rose-600">
            <ShieldBan className="h-6 w-6" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md bg-rose-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-800">
                HTTP 403 FORBIDDEN
              </span>
              <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                DPDP Act Sec. 8(5) Gate
              </span>
            </div>
            <h1 className="mt-3 text-xl font-semibold tracking-tight text-slate-900">
              Access Blocked — Untrusted Network or Device
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              EduCRM&apos;s Zero-Trust Proxy rejected this session before any student data or masked contact API could execute. This attempt has been immutably recorded in <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">audit_logs</code>.
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-700 space-y-2">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-2">
            <span className="flex items-center gap-1.5 text-slate-500 font-sans font-medium">
              <Terminal className="h-3.5 w-3.5" /> Zero-Trust Decision Telemetry
            </span>
            <span className="text-rose-600 font-semibold">DENIED</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <div>
              <span className="text-slate-400">Source IP: </span>
              <span className="text-rose-700 font-semibold">{session.simulatedIp}</span>
            </div>
            <div>
              <span className="text-slate-400">Allowlist: </span>
              <span>10.24.16.0/24</span>
            </div>
            <div>
              <span className="text-slate-400">Device Token: </span>
              <span className="text-rose-700">{session.deviceTokenPrefix}</span>
            </div>
            <div>
              <span className="text-slate-400">Actor: </span>
              <span>{session.user.email}</span>
            </div>
            {lastBlockedAuditHash && (
              <div className="sm:col-span-2">
                <span className="text-slate-400">Logged Hash: </span>
                <span className="text-slate-900 font-semibold">{lastBlockedAuditHash}</span>
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button
            variant="success"
            disabled={busy}
            onClick={() => toggleSecurityMode("registered_office")}
          >
            <ShieldCheck className="h-4 w-4" />
            Switch to Registered Office Device
          </Button>
          <Button variant="outline" asChild>
            <Link href="/economics">
              View Seat Economics <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
