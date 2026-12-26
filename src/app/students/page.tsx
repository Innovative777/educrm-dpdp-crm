"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, UserPlus, ArrowUpRight, Lock } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useApp } from "@/components/app-provider";
import { ChannelBadge } from "@/components/channel-badge";
import { PiiGuard } from "@/components/pii-guard";
import { LeadCaptureModal } from "@/components/lead-capture-modal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type {
  AssignableCounsellor,
  LeadIntent,
  PipelineStage,
  StudentMasked,
} from "@/lib/types";
import {
  INTENT_META,
  PIPELINE_STAGES,
  STAGE_MAP,
  cn,
  formatRelativeTime,
} from "@/lib/utils";

export default function StudentsPage() {
  const { session, dataVersion, refreshData, pushToast } = useApp();
  const [students, setStudents] = useState<StudentMasked[]>([]);
  const [counsellors, setCounsellors] = useState<AssignableCounsellor[]>([]);
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<PipelineStage | "all">("all");
  const [intentFilter, setIntentFilter] = useState<LeadIntent | "all">("all");
  const [captureOpen, setCaptureOpen] = useState(false);

  useEffect(() => {
    if (!session.accessAllowed) return;
    fetch("/api/students")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setStudents(data.students ?? []);
          setCounsellors(data.counsellors ?? []);
        }
      });
  }, [session.accessAllowed, session.user.role, dataVersion]);

  const reassignLead = async (studentId: string, assignedTo: string) => {
    const res = await fetch(`/api/students/${studentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assignedTo }),
    });
    const data = await res.json();
    if (res.ok) {
      pushToast({
        variant: "success",
        title: "Lead allocated",
        description: `Assigned to ${data.student.assignedToName} (audit logged).`,
      });
      refreshData();
    } else {
      pushToast({
        variant: "error",
        title: "Allocation blocked",
        description: data.error || "Only Team Lead / Admin can reallocate leads.",
      });
    }
  };

  const filtered = students.filter((s) => {
    if (stageFilter !== "all" && s.stage !== stageFilter) return false;
    if (intentFilter !== "all" && s.intent !== intentFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.leadCode.toLowerCase().includes(q) ||
        s.programInterest.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const canReallocate = session.user.role !== "counsellor";

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Masked Student Directory
            </h1>
            <p className="mt-1 text-sm text-slate-500 flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-slate-400" />
              Raw phone numbers &amp; emails never leave the server. Copy/selection is disabled on contact cells.
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={() => setCaptureOpen(true)}>
            <UserPlus className="h-3.5 w-3.5" />
            Capture &amp; Allocate Lead
          </Button>
        </div>

        {/* Filter Bar */}
        <Card className="p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, lead code, program, or city..."
              className="pl-9"
            />
          </div>

          <select
            aria-label="Filter by stage"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as PipelineStage | "all")}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">All Stages</option>
            {PIPELINE_STAGES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by intent"
            value={intentFilter}
            onChange={(e) => setIntentFilter(e.target.value as LeadIntent | "all")}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">All Intent</option>
            <option value="hot">Hot</option>
            <option value="warm">Warm</option>
            <option value="cold">Cold</option>
          </select>
        </Card>

        {/* Directory Table */}
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Student &amp; Program</th>
                  <th className="py-3 px-3">Masked Phone</th>
                  <th className="py-3 px-3">Masked Email</th>
                  <th className="py-3 px-3">Stage</th>
                  <th className="py-3 px-3">Intent</th>
                  <th className="py-3 px-3">Owner</th>
                  <th className="py-3 px-5 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/75 transition-colors">
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/students/${s.id}`}
                          className="font-semibold text-slate-900 hover:text-blue-700"
                        >
                          {s.fullName}
                        </Link>
                        <span className="font-mono text-[10px] text-slate-400">
                          {s.leadCode}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2">
                        <span>{s.programInterest}</span>
                        <span>•</span>
                        <span>{s.city}</span>
                        <ChannelBadge channel={s.sourceChannel} compact />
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
                      <PiiGuard
                        value={s.emailMasked}
                        fieldLabel="email"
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
                    <td className="py-3 px-3">
                      {canReallocate ? (
                        <select
                          aria-label={`Assign ${s.fullName}`}
                          value={s.assignedTo ?? ""}
                          onChange={(e) => void reassignLead(s.id, e.target.value)}
                          className="h-7 rounded border border-slate-200 bg-white px-2 text-[11px] text-slate-700"
                        >
                          {counsellors.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.fullName}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-slate-600">{s.assignedToName}</span>
                      )}
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {formatRelativeTime(s.lastInteractionAt)}
                      </div>
                    </td>
                    <td className="py-3 px-5 text-right">
                      <Button variant="outline" size="xs" asChild>
                        <Link href={`/students/${s.id}`}>
                          Inspect <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                      No matching leads in your current role scope.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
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
