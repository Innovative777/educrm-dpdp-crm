"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Phone,
  MessageCircle,
  MessageSquareText,
  Mail,
  Video,
  Sparkles,
  ShieldCheck,
  MapPin,
  GraduationCap,
  Wallet,
  Award,
  Lock,
  KeyRound,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useApp } from "@/components/app-provider";
import { WatermarkOverlay } from "@/components/watermark-overlay";
import { PiiGuard } from "@/components/pii-guard";
import { AiThreadBriefCard } from "@/components/ai-thread-brief-card";
import { StudentTimeline } from "@/components/student-timeline";
import { ChannelBadge } from "@/components/channel-badge";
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
import type { Interaction, PipelineStage, StudentMasked } from "@/lib/types";
import { PIPELINE_STAGES, STAGE_MAP, cn, formatIST } from "@/lib/utils";

type OutboundChannel = "call" | "whatsapp" | "sms" | "email" | "video";

const REASON_PRESETS = [
  "Scheduled admissions counselling call",
  "Scholarship document verification",
  "Parent callback & fee breakup follow-up",
  "Application status & deadline review",
];

export default function StudentProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { session, dataVersion, pushToast, setSimulatorOpen } = useApp();
  const [student, setStudent] = useState<StudentMasked | null>(null);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<OutboundChannel | null>(null);

  // Step-up DPDP access reason state
  const storageKey = `educrm_access_reason_${session.user.role}_${id}`;
  const [reasonDraft, setReasonDraft] = useState("");
  const [verifiedReason, setVerifiedReason] = useState<string | null>(null);

  const loadStudent = useCallback(
    async (reason: string, isRefresh = false) => {
      if (!session.accessAllowed) return;
      setLoading(!isRefresh);
      setError(null);
      try {
        const qs = isRefresh
          ? `refresh=1&reason=${encodeURIComponent(reason)}`
          : `reason=${encodeURIComponent(reason)}`;
        const res = await fetch(`/api/students/${id}?${qs}`);
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Unable to load student profile.");
          setStudent(null);
          if (data.code === "ACCESS_REASON_REQUIRED") {
            setVerifiedReason(null);
          }
        } else {
          setStudent(data.student);
          setInteractions(data.interactions ?? []);
          setVerifiedReason(reason);
        }
      } finally {
        setLoading(false);
      }
    },
    [id, session.accessAllowed]
  );

  // Restore verified access reason within same tab session (if already provided)
  useEffect(() => {
    if (!session.accessAllowed) return;
    const saved =
      typeof window !== "undefined" ? window.sessionStorage.getItem(storageKey) : null;
    if (saved && saved.trim().length >= 5) {
      let active = true;
      fetch(`/api/students/${id}?reason=${encodeURIComponent(saved)}${dataVersion > 0 ? "&refresh=1" : ""}`)
        .then(async (res) => ({ ok: res.ok, data: await res.json() }))
        .then(({ ok, data }) => {
          if (!active) return;
          if (!ok) {
            setError(data.error || "Unable to load student profile.");
            setStudent(null);
            if (data.code === "ACCESS_REASON_REQUIRED") {
              setVerifiedReason(null);
            }
          } else {
            setError(null);
            setStudent(data.student);
            setInteractions(data.interactions ?? []);
            setVerifiedReason(saved);
          }
        });
      return () => {
        active = false;
      };
    }
  }, [id, session.accessAllowed, dataVersion, storageKey]);

  const submitReason = async (reasonValue: string) => {
    const trimmed = reasonValue.trim();
    if (trimmed.length < 5) {
      pushToast({
        variant: "error",
        title: "Brief access reason required",
        description: "Enter at least 5 characters explaining why you are opening this profile.",
      });
      return;
    }
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(storageKey, trimmed);
    }
    await loadStudent(trimmed, false);
  };

  const lockProfile = () => {
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(storageKey);
    }
    setVerifiedReason(null);
    setStudent(null);
    setInteractions([]);
    setReasonDraft("");
    setError(null);
  };

  const triggerOutbound = async (channel: OutboundChannel) => {
    if (!student || !verifiedReason) return;
    setActionBusy(channel);
    try {
      const res = await fetch(`/api/students/${student.id}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel }),
      });
      const data = await res.json();
      if (res.ok) {
        pushToast({
          variant: "success",
          title: `${channel.toUpperCase()} dispatched via masked gateway`,
          description: `${data.relay} → ${data.maskedTarget} (audit ${data.auditHash}).`,
        });
        await loadStudent(verifiedReason, true);
      } else {
        pushToast({
          variant: "error",
          title: "Outbound action denied",
          description: data.error || "Relay rejected request.",
        });
      }
    } finally {
      setActionBusy(null);
    }
  };

  const updateStage = async (stage: PipelineStage) => {
    if (!student) return;
    const res = await fetch(`/api/students/${student.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage }),
    });
    if (res.ok) {
      const data = await res.json();
      setStudent(data.student);
      pushToast({
        variant: "success",
        title: "Pipeline stage updated",
        description: `Moved to ${STAGE_MAP[stage].label}.`,
      });
    }
  };

  return (
    <AppShell>
      {/* Dynamic Diagonal Forensic Watermark over Student Profile */}
      {session.accessAllowed && student && verifiedReason && (
        <WatermarkOverlay email={session.user.email} ip={session.simulatedIp} />
      )}

      <div className="relative z-10 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/students">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Directory
            </Link>
          </Button>
          {student && verifiedReason && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success" className="font-mono text-[10px]">
                <Lock className="h-3 w-3" />
                Watermarked • Logged
              </Badge>
              <Button variant="outline" size="sm" onClick={lockProfile}>
                <KeyRound className="h-3.5 w-3.5" />
                Lock Profile
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setSimulatorOpen(true, student.id)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Simulate Channel Event
              </Button>
            </div>
          )}
        </div>

        {/* Step-Up DPDP Access Reason Prompt */}
        {!verifiedReason && !error && !loading && (
          <Card className="mx-auto max-w-xl p-6 border-blue-200 bg-white shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 border border-blue-200 text-blue-700">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-semibold text-slate-900">
                  Step-Up Access Reason Required
                </h1>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Under DPDP Act purpose-limitation controls, record a brief reason before viewing this masked student profile. Your reason, IP, and timestamp are immutably logged to <code className="font-mono bg-slate-100 px-1 rounded">audit_logs</code>.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {REASON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => void submitReason(preset)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-800 transition-colors cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitReason(reasonDraft);
              }}
              className="mt-4 flex gap-2"
            >
              <Input
                value={reasonDraft}
                onChange={(e) => setReasonDraft(e.target.value)}
                placeholder="Or type a brief purpose (min 5 chars)..."
                minLength={5}
                maxLength={160}
                required
              />
              <Button type="submit" variant="primary" size="sm">
                Unlock Profile
              </Button>
            </form>
          </Card>
        )}

        {loading && (
          <Card className="p-8 text-center text-sm text-slate-500">
            Loading masked student workspace...
          </Card>
        )}

        {!loading && error && (
          <Card className="mx-auto max-w-xl p-8 text-center border-rose-200 bg-rose-50/40">
            <Lock className="h-7 w-7 text-rose-600 mx-auto" />
            <p className="mt-2 text-sm font-semibold text-rose-800">{error}</p>
            <p className="mt-1 text-xs text-slate-600">
              This access denial has been immutably logged in <code className="font-mono">audit_logs</code>.
            </p>
            <div className="mt-4">
              <Button variant="outline" size="sm" asChild>
                <Link href="/students">Back to Scoped Directory</Link>
              </Button>
            </div>
          </Card>
        )}

        {!loading && student && verifiedReason && (
          <>
            <Card className="p-6">
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
                <div className="space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                      {student.leadCode}
                    </span>
                    <ChannelBadge channel={student.sourceChannel} />
                    <span
                      className={cn(
                        "inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium",
                        STAGE_MAP[student.stage].accent
                      )}
                    >
                      {STAGE_MAP[student.stage].label}
                    </span>
                    <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-800">
                      Purpose: {verifiedReason}
                    </span>
                  </div>

                  <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                      {student.fullName}
                    </h1>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <GraduationCap className="h-3.5 w-3.5 text-slate-400" />
                        {student.programInterest} ({student.campusPreference})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {student.city}, {student.state}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Award className="h-3.5 w-3.5 text-slate-400" />
                        {student.examScore}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Wallet className="h-3.5 w-3.5 text-slate-400" />
                        Budget {student.budgetBand}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-medium text-slate-500">Phone:</span>
                      <PiiGuard
                        value={student.phoneMasked}
                        fieldLabel="phone_number"
                        leadCode={student.leadCode}
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-medium text-slate-500">Email:</span>
                      <PiiGuard
                        value={student.emailMasked}
                        fieldLabel="email_address"
                        leadCode={student.leadCode}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 shrink-0 lg:items-end">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-500">Stage:</span>
                    <select
                      aria-label="Update pipeline stage"
                      value={student.stage}
                      onChange={(e) => void updateStage(e.target.value as PipelineStage)}
                      className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 cursor-pointer"
                    >
                      {PIPELINE_STAGES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-1.5 lg:justify-end">
                    <Button
                      size="xs"
                      variant="default"
                      disabled={actionBusy !== null}
                      onClick={() => void triggerOutbound("call")}
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {actionBusy === "call" ? "Calling..." : "Masked Call"}
                    </Button>
                    <Button
                      size="xs"
                      variant="success"
                      disabled={actionBusy !== null}
                      onClick={() => void triggerOutbound("whatsapp")}
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={actionBusy !== null}
                      onClick={() => void triggerOutbound("sms")}
                    >
                      <MessageSquareText className="h-3.5 w-3.5" />
                      SMS
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={actionBusy !== null}
                      onClick={() => void triggerOutbound("email")}
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Email
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={actionBusy !== null}
                      onClick={() => void triggerOutbound("video")}
                    >
                      <Video className="h-3.5 w-3.5" />
                      Video Link
                    </Button>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Outbound actions route through server gateway APIs; raw PII never touches browser memory.
                  </p>
                </div>
              </div>
            </Card>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
              <div className="xl:col-span-2 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Unified 7-Channel Timeline
                  </h2>
                  <p className="text-xs text-slate-500">
                    Chronological log across Calls, WhatsApp, SMS, Email, Web Chat, Video &amp; Walk-ins
                  </p>
                </div>
                <StudentTimeline
                  interactions={interactions}
                  onSimulateClick={() => setSimulatorOpen(true, student.id)}
                />
              </div>

              <div className="space-y-4">
                <AiThreadBriefCard
                  student={student}
                  onIntentSynced={() => void loadStudent(verifiedReason, true)}
                />

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Counsellor Notes</CardTitle>
                    <CardDescription>Owner: {student.assignedToName} ({student.teamName})</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3">
                      {student.counselorNotes || "No counselling notes recorded yet."}
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-emerald-200 bg-emerald-50/40">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-1.5 text-emerald-950">
                      <ShieldCheck className="h-4 w-4 text-emerald-700" />
                      DPDP Act Sec. 6 Consent
                    </CardTitle>
                    <CardDescription className="text-emerald-800/80">
                      Explicit purpose-bound capture verified
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-1.5 text-[11px] text-emerald-950">
                    <div>
                      <span className="font-semibold">Status:</span>{" "}
                      {student.dpdpConsentGranted ? "Granted" : "Pending"}
                    </div>
                    <div>
                      <span className="font-semibold">Policy Version:</span>{" "}
                      <span className="font-mono">{student.dpdpConsentVersion}</span>
                    </div>
                    <div>
                      <span className="font-semibold">Captured:</span>{" "}
                      {formatIST(student.dpdpConsentTimestamp)} IST
                    </div>
                    <div className="pt-1 text-emerald-900/80 leading-relaxed">
                      {student.dpdpPurpose}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
