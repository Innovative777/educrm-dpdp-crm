"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  RefreshCw,
  Laptop,
  CheckCircle2,
  Ban,
  Search,
  Lock,
  Download,
  AlertTriangle,
  ArrowLeft,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useApp } from "@/components/app-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type {
  AuditLog,
  DeviceStatus,
  RegisteredDevice,
  SentinelReport,
} from "@/lib/types";
import { cn, formatIST } from "@/lib/utils";

export function SecurityDashboard() {
  const { session, dataVersion, pushToast, triggerBulkExport } = useApp();
  const [report, setReport] = useState<SentinelReport | null>(null);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [devices, setDevices] = useState<RegisteredDevice[]>([]);
  const [scanning, setScanning] = useState(false);
  const [outcomeFilter, setOutcomeFilter] = useState<"all" | "allowed" | "blocked">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [accessError, setAccessError] = useState<string | null>(null);

  const isAdmin = session.user.role === "admin";

  const loadAll = useCallback(async () => {
    if (!session.accessAllowed || !isAdmin) return;
    const [senRes, logRes, devRes] = await Promise.all([
      fetch("/api/security/sentinel"),
      fetch("/api/audit-logs"),
      fetch("/api/devices"),
    ]);
    if (senRes.status === 403 || logRes.status === 403 || devRes.status === 403) {
      setAccessError("HTTP 403 Forbidden — Manager / Admin privilege required.");
      return;
    }
    setAccessError(null);
    if (senRes.ok) {
      const data = await senRes.json();
      setReport(data.report);
    }
    if (logRes.ok) {
      const data = await logRes.json();
      setLogs(data.logs ?? []);
    }
    if (devRes.ok) {
      const data = await devRes.json();
      setDevices(data.devices ?? []);
    }
  }, [session.accessAllowed, isAdmin]);

  useEffect(() => {
    if (!session.accessAllowed || !isAdmin) return;
    let active = true;
    Promise.all([
      fetch("/api/security/sentinel"),
      fetch("/api/audit-logs"),
      fetch("/api/devices"),
    ]).then(async ([senRes, logRes, devRes]) => {
      if (!active) return;
      if (senRes.status === 403 || logRes.status === 403 || devRes.status === 403) {
        setAccessError("HTTP 403 Forbidden — Manager / Admin privilege required.");
        return;
      }
      setAccessError(null);
      if (senRes.ok) {
        const senData = await senRes.json();
        if (active && senData?.report) setReport(senData.report);
      }
      if (logRes.ok) {
        const logData = await logRes.json();
        if (active && logData?.logs) setLogs(logData.logs);
      }
      if (devRes.ok) {
        const devData = await devRes.json();
        if (active && devData?.devices) setDevices(devData.devices);
      }
    });
    return () => {
      active = false;
    };
  }, [session.accessAllowed, isAdmin, dataVersion]);

  const runRescan = async () => {
    setScanning(true);
    try {
      const res = await fetch("/api/security/sentinel", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setReport(data.report);
        pushToast({
          variant: "info",
          title: "Insider-Threat Sentinel scan complete",
          description: `Risk score ${data.report.overallRiskScore}/100 (${data.report.engine === "gemini" ? "Gemini Live" : "Fallback Engine"}).`,
        });
        await loadAll();
      } else {
        pushToast({
          variant: "error",
          title: "Sentinel scan denied",
          description: "Manager / Admin authorization required.",
        });
      }
    } finally {
      setScanning(false);
    }
  };

  const updateDevice = async (deviceId: string, status: DeviceStatus) => {
    const res = await fetch("/api/devices", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId, status }),
    });
    const data = await res.json();
    if (res.ok) {
      pushToast({
        variant: status === "active" ? "success" : "error",
        title: `Device ${status === "active" ? "approved" : "revoked"}`,
        description: `${data.device.tokenPrefix} updated and recorded in audit_logs.`,
      });
      await loadAll();
    } else {
      pushToast({
        variant: "error",
        title: "Action denied",
        description: data.error || "Only Manager/Admin can modify device registry.",
      });
    }
  };

  const filteredLogs = logs.filter((log) => {
    if (outcomeFilter !== "all" && log.outcome !== outcomeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        log.actorEmail.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        (log.resourceId ?? "").toLowerCase().includes(q) ||
        log.ipAddress.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Security, Insider-Threat Sentinel &amp; Audit Trail
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Admin-isolated immutable compliance ledger, registered device registry, and AI anomaly detection.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="border-rose-200 text-rose-700 hover:bg-rose-50"
              onClick={triggerBulkExport}
            >
              <Download className="h-3.5 w-3.5" />
              Test 403 Export Block
            </Button>
            {isAdmin && !accessError && (
              <Button size="sm" variant="primary" disabled={scanning} onClick={runRescan}>
                <RefreshCw className={cn("h-3.5 w-3.5", scanning && "animate-spin")} />
                {scanning ? "Scanning..." : "Run Sentinel Scan"}
              </Button>
            )}
          </div>
        </div>

        {/* Fail-closed check if role drops out of admin while mounted */}
        {!isAdmin || accessError ? (
          <Card className="p-8 text-center border-rose-200 bg-rose-50/40">
            <Lock className="h-8 w-8 text-rose-600 mx-auto" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              HTTP 403 Forbidden — Admin Isolation
            </h2>
            <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
              {accessError ??
                "This dashboard is strictly isolated to the Manager / Admin role. Unauthorized access attempts are immutably logged."}
            </p>
            <div className="mt-4 flex justify-center">
              <Button variant="default" size="sm" asChild>
                <Link href="/">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Return to Workspace
                </Link>
              </Button>
            </div>
          </Card>
        ) : (
          <>
            {/* Sentinel Overview Card */}
            {report && (
              <Card className="overflow-hidden">
                <div
                  className={cn(
                    "px-6 py-4 border-b flex flex-wrap items-center justify-between gap-4",
                    report.riskLevel === "critical"
                      ? "bg-rose-50/70 border-rose-200"
                      : report.riskLevel === "elevated"
                      ? "bg-amber-50/70 border-amber-200"
                      : "bg-emerald-50/70 border-emerald-200"
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
                        report.riskLevel === "critical"
                          ? "bg-rose-100 border-rose-200 text-rose-700"
                          : report.riskLevel === "elevated"
                          ? "bg-amber-100 border-amber-200 text-amber-700"
                          : "bg-emerald-100 border-emerald-200 text-emerald-700"
                      )}
                    >
                      <ShieldAlert className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold text-slate-900">
                          Insider-Threat Sentinel
                        </h2>
                        <Badge
                          variant={
                            report.riskLevel === "critical"
                              ? "danger"
                              : report.riskLevel === "elevated"
                              ? "warning"
                              : "success"
                          }
                          className="uppercase tracking-wider text-[10px]"
                        >
                          {report.riskLevel} risk
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">
                          {report.engine === "gemini" ? "Gemini Live" : "Fallback Engine"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-700 max-w-2xl leading-relaxed">
                        {report.summary}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Risk Score
                    </div>
                    <div className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {report.overallRiskScore}
                      <span className="text-sm font-normal text-slate-400">/100</span>
                    </div>
                  </div>
                </div>

                <CardContent className="p-5 space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-[11px] text-slate-500">Audit Events</div>
                      <div className="mt-1 text-lg font-semibold tabular-nums text-slate-900">
                        {report.stats.totalLogs}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-[11px] text-slate-500">Blocked Total</div>
                      <div className="mt-1 text-lg font-semibold tabular-nums text-rose-600">
                        {report.stats.blockedEvents}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-[11px] text-slate-500">Blocked Exports</div>
                      <div className="mt-1 text-lg font-semibold tabular-nums text-rose-700">
                        {report.stats.blockedExports}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-[11px] text-slate-500">Off-Hours Views</div>
                      <div className="mt-1 text-lg font-semibold tabular-nums text-amber-700">
                        {report.stats.offHoursViews}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-[11px] text-slate-500">Views (Last 1h)</div>
                      <div className="mt-1 text-lg font-semibold tabular-nums text-slate-900">
                        {report.stats.profileViewsLastHour}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {report.alerts.map((alert) => (
                      <div
                        key={alert.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <AlertTriangle
                              className={cn(
                                "h-4 w-4 shrink-0",
                                alert.severity === "high"
                                  ? "text-rose-600"
                                  : "text-amber-600"
                              )}
                            />
                            <h3 className="text-xs font-semibold text-slate-900">
                              {alert.title}
                            </h3>
                          </div>
                          <Badge
                            variant={alert.severity === "high" ? "danger" : "warning"}
                            className="uppercase text-[10px]"
                          >
                            {alert.severity}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          <span className="font-mono text-slate-800">{alert.actorEmail}</span> —{" "}
                          {alert.evidence}
                        </p>
                        <p className="text-[11px] text-blue-800 bg-blue-50/70 border border-blue-100 rounded-md px-2.5 py-1.5">
                          <span className="font-semibold">Action:</span> {alert.recommendation}
                        </p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* DPDP Breach & Export Readiness Summary */}
            <Card>
              <CardHeader className="pb-3 flex flex-row flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-700" />
                    DPDP Breach &amp; Export Readiness
                  </CardTitle>
                  <CardDescription>
                    Explicit production-gap matrix: what is live-enforced today vs. hackathon-simulated vs. Week-1 sprint scope
                  </CardDescription>
                </div>
                <Badge variant="outline" className="font-mono text-[10px]">
                  docs/handover-roadmap.md
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {/* Active Controls */}
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-emerald-950 flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                        Active Controls
                      </span>
                      <Badge variant="success" className="text-[10px]">
                        LIVE
                      </Badge>
                    </div>
                    <ul className="space-y-1.5 text-[11px] text-emerald-950/90 leading-relaxed">
                      <li>• Fail-closed <code className="font-mono text-[10px]">403</code> admin isolation on <code className="font-mono text-[10px]">/security</code> &amp; admin APIs (<code className="font-mono text-[10px]">src/proxy.ts</code>).</li>
                      <li>• Server-side PII masking (<code className="font-mono text-[10px]">phoneRaw</code>/<code className="font-mono text-[10px]">emailRaw</code> stripped) + POC user/pod <code className="font-mono text-[10px]">403</code> scoping.</li>
                      <li>• Hard-blocked bulk export (<code className="font-mono text-[10px]">POST /api/export → 403</code>), copy guard, dynamic watermark &amp; step-up access reason.</li>
                      <li>• 60s idempotency/dedup guard on <code className="font-mono text-[10px]">/api/interactions/simulate</code>.</li>
                    </ul>
                  </div>

                  {/* Simulated / Unverified */}
                  <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-amber-950 flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
                        Unverified / Simulated
                      </span>
                      <Badge variant="warning" className="text-[10px]">
                        POC
                      </Badge>
                    </div>
                    <ul className="space-y-1.5 text-[11px] text-amber-950/90 leading-relaxed">
                      <li>• Unsigned <code className="font-mono text-[10px]">educrm_role</code> demo cookie in place of signed SSO JWT + MFA.</li>
                      <li>• Simulated office IP/device tokens (<code className="font-mono text-[10px]">10.24.16.x</code>) instead of real mTLS/WebAuthn attestation.</li>
                      <li>• <code className="font-mono text-[10px]">listAuditLogs()</code> &amp; <code className="font-mono text-[10px]">listDevices()</code> read in-memory store; <code className="font-mono text-[10px]">appendAuditLog()</code> uses un-awaited DB insert.</li>
                      <li>• Stubbed telephony/WA relays &amp; single-instance dedup map.</li>
                    </ul>
                  </div>

                  {/* Week-1 Remediation */}
                  <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-blue-950 flex items-center gap-1.5">
                        <Wrench className="h-3.5 w-3.5 text-blue-700" />
                        Week-1 Remediation
                      </span>
                      <Badge variant="info" className="text-[10px]">
                        DAY 1–7
                      </Badge>
                    </div>
                    <ul className="space-y-1.5 text-[11px] text-blue-950/90 leading-relaxed">
                      <li>• Swap demo cookie for <strong>Supabase Auth SSO + TOTP MFA</strong>.</li>
                      <li>• Enforce real edge IP + MDM/WebAuthn check against <code className="font-mono text-[10px]">registered_devices</code>.</li>
                      <li>• Move audit/device reads to Postgres + serialize hash chain via transactional <strong>RPC advisory lock</strong>.</li>
                      <li>• Add HMAC webhook verification &amp; DB unique key for carrier retries.</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Registered Office Devices */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <Laptop className="h-4 w-4 text-slate-600" />
                  Registered Office Devices
                </CardTitle>
                <CardDescription>
                  Zero-Trust token binding per workstation. Admin-only approval and revocation.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-y border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-5">Device &amp; Token</th>
                        <th className="py-2.5 px-3">Owner</th>
                        <th className="py-2.5 px-3">Office CIDR</th>
                        <th className="py-2.5 px-3">Last IP</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-5 text-right">Control</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {devices.map((dev) => (
                        <tr key={dev.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-5">
                            <div className="font-semibold text-slate-900">{dev.deviceLabel}</div>
                            <div className="font-mono text-[10px] text-slate-500 mt-0.5">
                              {dev.tokenPrefix} • {dev.osBrowser}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-medium text-slate-800">{dev.userName}</div>
                            <div className="text-[11px] text-slate-500">{dev.userEmail}</div>
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                            {dev.officeIpCidr}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                            {dev.lastSeenIp}
                          </td>
                          <td className="py-3 px-3">
                            <Badge
                              variant={
                                dev.status === "active"
                                  ? "success"
                                  : dev.status === "pending"
                                  ? "warning"
                                  : "danger"
                              }
                              className="capitalize"
                            >
                              {dev.status}
                            </Badge>
                          </td>
                          <td className="py-3 px-5 text-right">
                            <div className="inline-flex gap-1.5">
                              {dev.status !== "active" && (
                                <Button
                                  size="xs"
                                  variant="success"
                                  onClick={() => void updateDevice(dev.id, "active")}
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  Approve
                                </Button>
                              )}
                              {dev.status !== "revoked" && (
                                <Button
                                  size="xs"
                                  variant="outline"
                                  className="text-rose-700 border-rose-200 hover:bg-rose-50"
                                  onClick={() => void updateDevice(dev.id, "revoked")}
                                >
                                  <Ban className="h-3 w-3" />
                                  Revoke
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Immutable Audit Trail */}
            <Card>
              <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle>Immutable Hash-Chained Audit Trail (`audit_logs`)</CardTitle>
                  <CardDescription>
                    Append-only PostgreSQL ledger with UPDATE/DELETE trigger protection
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter actor, action, IP..."
                      className="h-8 pl-8 text-xs w-48"
                    />
                  </div>
                  <select
                    aria-label="Filter outcome"
                    value={outcomeFilter}
                    onChange={(e) =>
                      setOutcomeFilter(e.target.value as "all" | "allowed" | "blocked")
                    }
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
                  >
                    <option value="all">All Outcomes</option>
                    <option value="blocked">Blocked Only</option>
                    <option value="allowed">Allowed Only</option>
                  </select>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-y border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-5">Timestamp (IST)</th>
                        <th className="py-2.5 px-3">Actor</th>
                        <th className="py-2.5 px-3">Action</th>
                        <th className="py-2.5 px-3">Resource</th>
                        <th className="py-2.5 px-3">IP / Device</th>
                        <th className="py-2.5 px-3">Outcome</th>
                        <th className="py-2.5 px-5 text-right">Chain Hash</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLogs.map((log) => (
                        <tr
                          key={log.id}
                          className={cn(
                            "hover:bg-slate-50/75",
                            log.outcome === "blocked" && "bg-rose-50/30"
                          )}
                        >
                          <td className="py-2.5 px-5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                            {formatIST(log.createdAt, true)}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-slate-800">{log.actorEmail}</div>
                            <div className="text-[10px] text-slate-400 uppercase">{log.actorRole}</div>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-slate-800">
                            {log.action}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                            {log.resourceId ?? log.resourceType}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                            <div>{log.ipAddress}</div>
                            <div className="text-[10px] text-slate-400">{log.deviceTokenPrefix}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <Badge
                              variant={log.outcome === "blocked" ? "danger" : "success"}
                              className="uppercase text-[10px]"
                            >
                              {log.outcome}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-5 text-right font-mono text-[10px] text-slate-500">
                            {log.entryHash}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
