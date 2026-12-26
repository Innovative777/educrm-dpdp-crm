"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { UserPlus, GripVertical, ArrowRight, Sparkles } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useApp } from "@/components/app-provider";
import { ChannelBadge } from "@/components/channel-badge";
import { PiiGuard } from "@/components/pii-guard";
import { LeadCaptureModal } from "@/components/lead-capture-modal";
import { Button } from "@/components/ui/button";
import type {
  AssignableCounsellor,
  PipelineStage,
  StudentMasked,
} from "@/lib/types";
import {
  INTENT_META,
  PIPELINE_STAGES,
  cn,
  formatRelativeTime,
} from "@/lib/utils";

export default function PipelinePage() {
  const { session, dataVersion, refreshData, pushToast, setSimulatorOpen } = useApp();
  const [students, setStudents] = useState<StudentMasked[]>([]);
  const [counsellors, setCounsellors] = useState<AssignableCounsellor[]>([]);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<PipelineStage | null>(null);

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

  const moveStage = async (studentId: string, nextStage: PipelineStage) => {
    const target = students.find((s) => s.id === studentId);
    if (!target || target.stage === nextStage) return;

    // Optimistic update
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, stage: nextStage } : s))
    );

    const res = await fetch(`/api/students/${studentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: nextStage }),
    });

    if (res.ok) {
      pushToast({
        variant: "success",
        title: `Moved ${target.fullName}`,
        description: `Stage updated to ${PIPELINE_STAGES.find((p) => p.id === nextStage)?.label} (audit logged).`,
      });
    } else {
      refreshData();
      pushToast({
        variant: "error",
        title: "Stage update denied",
        description: "Reverted to server state.",
      });
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Counselling Pipeline
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Drag cards across stages or use the inline selector. Every stage transition is immutably audit-logged.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setCaptureOpen(true)}>
              <UserPlus className="h-3.5 w-3.5" />
              Capture Lead
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={() => setSimulatorOpen(true, students[0]?.id ?? null)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Simulate Event
            </Button>
          </div>
        </div>

        {/* Kanban Board */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-start">
          {PIPELINE_STAGES.map((stage) => {
            const items = students.filter((s) => s.stage === stage.id);
            const isOver = overStage === stage.id;

            return (
              <div
                key={stage.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverStage(stage.id);
                }}
                onDragLeave={() => setOverStage(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setOverStage(null);
                  const id = draggedId || e.dataTransfer.getData("text/plain");
                  if (id) void moveStage(id, stage.id);
                  setDraggedId(null);
                }}
                className={cn(
                  "rounded-xl border bg-slate-100/75 p-3 min-h-[420px] transition-colors",
                  isOver ? "border-blue-500 bg-blue-50/50 ring-2 ring-blue-200" : "border-slate-200"
                )}
              >
                <div className="flex items-center justify-between px-1 pb-3">
                  <div className="flex items-center gap-2">
                    <span className={cn("h-2.5 w-2.5 rounded-full", stage.dotColor)} />
                    <h2 className="text-xs font-semibold text-slate-800">
                      {stage.label}
                    </h2>
                  </div>
                  <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                    {items.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {items.map((student) => (
                    <div
                      key={student.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedId(student.id);
                        e.dataTransfer.setData("text/plain", student.id);
                      }}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 transition-all cursor-grab active:cursor-grabbing"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/students/${student.id}`}
                            className="text-xs font-semibold text-slate-900 hover:text-blue-700 block truncate"
                          >
                            {student.fullName}
                          </Link>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {student.programInterest}
                          </p>
                        </div>
                        <GripVertical className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded border px-1.5 py-0.5 text-[10px] font-semibold",
                            INTENT_META[student.intent].badgeClass
                          )}
                        >
                          {INTENT_META[student.intent].label} {student.intentScore}
                        </span>
                        <ChannelBadge channel={student.lastChannel} compact />
                        <span className="text-[10px] text-slate-400 ml-auto">
                          {formatRelativeTime(student.lastInteractionAt)}
                        </span>
                      </div>

                      <div className="mt-2.5">
                        <PiiGuard
                          value={student.phoneMasked}
                          fieldLabel="phone"
                          leadCode={student.leadCode}
                          showIcon={false}
                          className="text-[10px] px-1.5 py-0.5 w-full justify-between"
                        />
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                        <select
                          aria-label={`Move ${student.fullName} stage`}
                          value={student.stage}
                          onChange={(e) =>
                            void moveStage(student.id, e.target.value as PipelineStage)
                          }
                          className="text-[10px] font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 cursor-pointer"
                        >
                          {PIPELINE_STAGES.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.shortLabel}
                            </option>
                          ))}
                        </select>
                        <Link
                          href={`/students/${student.id}`}
                          className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-700 hover:underline"
                        >
                          Open <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  ))}
                  {items.length === 0 && (
                    <div className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-[11px] text-slate-400">
                      Drop lead here
                    </div>
                  )}
                </div>
              </div>
            );
          })}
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
