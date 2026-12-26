"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Flame,
  MessageSquare,
  ShieldCheck,
  ArrowRight,
  UserPlus,
  Sparkles,
  Lock,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useApp } from "@/components/app-provider";
import { ChannelBadge } from "@/components/channel-badge";
import { PiiGuard } from "@/components/pii-guard";
import { LeadCaptureModal } from "@/components/lead-capture-modal";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { AssignableCounsellor, Interaction, StudentMasked } from "@/lib/types";
import {
  INTENT_META,
  PIPELINE_STAGES,
  ROLE_META,
  STAGE_MAP,
  cn,
  formatRelativeTime,
} from "@/lib/utils";

export function WorkspaceDashboard({
  initialStudents,
  initialInteractions,
  initialCounsellors,
}: {
  initialStudents: StudentMasked[];
  initialInteractions: Interaction[];
  initialCounsellors: AssignableCounsellor[];
}) {
  const { session, dataVersion, refreshData, setSimulatorOpen } = useApp();
  const [students, setStudents] = useState<StudentMasked[]>(initialStudents);
  const [interactions, setInteractions] = useState<Interaction[]>(initialInteractions);
  const [counsellors, setCounsellors] = useState<AssignableCounsellor[]>(initialCounsellors);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [captureOpen, setCaptureOpen] = useState(false);

  // Keep synced dynamically on role switch, security toggle, simulator events, or lead capture
  useEffect(() => {
    if (!session.accessAllowed || dataVersion === 0) return;
    let active = true;
    fetch("/api/students")
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Request failed (${res.status})`);
        }
        return data;
      })
      .then((data) => {
        if (active) {
          setFetchError(null);
          setStudents(data.students ?? []);
          setInteractions(data.recentInteractions ?? []);
          setCounsellors(data.counsellors ?? []);
        }
      })
      .catch((err: Error) => {
        if (active) {
          setFetchError(err.message || "Failed to load seeded admissions data.");
        }
      });
    return () => {
      active = false;
    };
  }, [session.accessAllowed, session.user.role, dataVersion]);

  const hotCount = students.filter((s) => s.intent === "hot").length;
  const enrolledCount = students.filter((s) => s.stage === "enrolled").length;
  const uniqueChannels = new Set(interactions.map((i) => i.channel)).size;

  return (
    <AppShell>
      <div className="space-y-6">
        {fetchError && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
            <span>{fetchError}</span>
            <Button size="xs" variant="outline" onClick={refreshData}>
              Retry
            </Button>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="text-[10px] uppercase tracking-wider">
                {ROLE_META[session.user.role].label} View
              </Badge>
              <span className="text-xs text-slate-500">
                {ROLE_META[session.user.role].description}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              Admissions Command Workspace
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Welcome back, {session.user.fullName}. All student contacts are masked server-side under DPDP Zero-Trust controls.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setCaptureOpen(true)}>
              <UserPlus className="h-3.5 w-3.5" />
              New Lead
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={() => setSimulatorOpen(true, students[0]?.id ?? null)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Channel Simulator
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-5 flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Scoped Active Leads</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {students.length}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {enrolledCount} enrolled • 100% masked
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <Users className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Hot Intent Leads</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {hotCount}
                </p>
                <p className="mt-1 text-[11px] text-rose-600 font-medium">
                  Priority outreach queue
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <Flame className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Omnichannel Events</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {interactions.length}
                </p>
                <p className="mt-1 text-[11px] text-blue-700 font-medium">
                  {uniqueChannels}/7 channels active
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <MessageSquare className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Zero-Trust Posture</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-emerald-700">
                  Verified
                </p>
                <p className="mt-1 text-[11px] text-slate-500 font-mono">
                  {session.deviceTokenPrefix}
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <ShieldCheck className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Pipeline Strip */}
        <Card>
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle>Admissions Pipeline Snapshot</CardTitle>
              <CardDescription>
                Live conversion distribution across your role scope
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/pipeline">
                Open Kanban <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {PIPELINE_STAGES.map((stage) => {
                const count = students.filter((s) => s.stage === stage.id).length;
                return (
                  <Link
                    key={stage.id}
                    href="/pipeline"
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 hover:border-slate-300 hover:bg-white transition-all"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={cn("h-2 w-2 rounded-full", stage.dotColor)} />
                      <span className="text-[11px] font-medium text-slate-600 truncate">
                        {stage.label}
                      </span>
                    </div>
                    <p className="mt-2 text-xl font-semibold text-slate-900 tabular-nums">
                      {count}
                    </p>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Main 2-column grid */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <Card className="xl:col-span-2">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-slate-500" />
                  Priority Masked Lead Queue
                </CardTitle>
                <CardDescription>
                  Click any lead to inspect the watermarked profile, AI Thread Brief &amp; 7-channel timeline
                </CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/students">
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-y border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-5">Student</th>
                      <th className="py-2.5 px-3">Masked Contact</th>
                      <th className="py-2.5 px-3">Stage</th>
                      <th className="py-2.5 px-3">Intent</th>
                      <th className="py-2.5 px-5 text-right">Last Touch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {students.slice(0, 7).map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-5">
                          <Link
                            href={`/students/${s.id}`}
                            className="font-semibold text-slate-900 hover:text-blue-700"
                          >
                            {s.fullName}
                          </Link>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {s.programInterest} • {s.city}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <PiiGuard
                            value={s.phoneMasked}
                            fieldLabel="phone"
                            leadCode={s.leadCode}
                            showIcon={false}
                            className="text-[11px]"
                          />
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={cn(
                              "inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
                              STAGE_MAP[s.stage].accent
                            )}
                          >
                            {STAGE_MAP[s.stage].shortLabel}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={cn(
                              "inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap",
                              INTENT_META[s.intent].badgeClass
                            )}
                          >
                            {INTENT_META[s.intent].label} {s.intentScore}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right">
                          <div className="flex flex-col items-end gap-1">
                            <ChannelBadge channel={s.lastChannel} />
                            <span className="text-[10px] text-slate-400">
                              {formatRelativeTime(s.lastInteractionAt)}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Live Omnichannel Feed</CardTitle>
              <CardDescription>
                Unified stream across Calls, WhatsApp, SMS, Email, Web Chat, Video &amp; Walk-ins
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {interactions.slice(0, 6).map((item) => (
                <Link
                  key={item.id}
                  href={`/students/${item.studentId}`}
                  className="block rounded-lg border border-slate-200 p-3 hover:border-slate-300 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <ChannelBadge channel={item.channel} />
                    <span className="text-[10px] text-slate-400 font-mono">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-slate-900">
                    {item.studentName ?? "Student Lead"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600 line-clamp-2">
                    {item.summary}
                  </p>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <LeadCaptureModal
        open={captureOpen}
        onOpenChange={setCaptureOpen}
        counsellors={counsellors}
        onCreated={refreshData}
      />
    </AppShell>
  );
}
