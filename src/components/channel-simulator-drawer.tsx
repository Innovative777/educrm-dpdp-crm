"use client";

import { useEffect, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { useApp } from "./app-provider";
import { ChannelIcon } from "./channel-badge";
import { Button } from "./ui/button";
import {
  Dialog,
  SheetContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";
import { Input, Label, Textarea } from "./ui/input";
import type { Channel, InteractionDirection, StudentMasked } from "@/lib/types";
import { ALL_CHANNELS, CHANNEL_META, cn } from "@/lib/utils";

const CHANNEL_TEMPLATES: Record<
  Channel,
  { summary: string; content: string; direction: InteractionDirection }
> = {
  call: {
    direction: "inbound",
    summary: "Parent called regarding education loan tie-up",
    content:
      "Student's father called asking whether SBI Scholar and HDFC Credila collateral-free loans are available for tuition + hostel fees.",
  },
  whatsapp: {
    direction: "inbound",
    summary: "WhatsApp reply: Ready to pay seat deposit",
    content:
      "Hi! We reviewed the scholarship letter with my parents. Please share the official NEFT details so we can lock the seat before Friday.",
  },
  sms: {
    direction: "inbound",
    summary: "SMS response: Requested callback slot",
    content:
      "YES - please arrange a callback between 5 PM and 6 PM IST today to confirm hostel room allotment.",
  },
  email: {
    direction: "inbound",
    summary: "Submitted scanned scorecard & ID proof",
    content:
      "Attached my Class 12 marksheet and entrance exam scorecard PDF. Kindly confirm eligibility for the 20% Dean Merit Scholarship.",
  },
  web_chat: {
    direction: "inbound",
    summary: "Live web chat: Placement package question",
    content:
      "Hi, I'm on the admissions portal. What was the highest domestic package for AI & Data Science graduates in the 2025 placement cycle?",
  },
  video: {
    direction: "inbound",
    summary: "Joined virtual open-house Q&A room",
    content:
      "Attended 20-min live faculty demo session with parents; asked about semester-exchange credits and internship stipends.",
  },
  walk_in: {
    direction: "inbound",
    summary: "Walk-in campus visit logged at Gate 2",
    content:
      "Arrived with guardian for campus tour (Badge #VIS-509). Visited library, innovation studio, and twin-sharing hostel block.",
  },
};

export function ChannelSimulatorDrawer() {
  const {
    simulatorOpen,
    simulatorStudentId,
    setSimulatorOpen,
    session,
    refreshData,
    pushToast,
    dataVersion,
  } = useApp();

  const [students, setStudents] = useState<StudentMasked[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [direction, setDirection] = useState<InteractionDirection>("inbound");
  const [summary, setSummary] = useState(CHANNEL_TEMPLATES.whatsapp.summary);
  const [content, setContent] = useState(CHANNEL_TEMPLATES.whatsapp.content);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!simulatorOpen || !session.accessAllowed) return;
    fetch("/api/students")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.students) {
          setStudents(data.students);
          if (simulatorStudentId) {
            setSelectedStudentId(simulatorStudentId);
          } else if (data.students[0]) {
            setSelectedStudentId((prev) => prev || data.students[0].id);
          }
        }
      })
      .catch(() => {});
  }, [simulatorOpen, simulatorStudentId, session.accessAllowed, dataVersion]);

  const selectChannel = (ch: Channel) => {
    setChannel(ch);
    setDirection(CHANNEL_TEMPLATES[ch].direction);
    setSummary(CHANNEL_TEMPLATES[ch].summary);
    setContent(CHANNEL_TEMPLATES[ch].content);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/interactions/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selectedStudentId,
          channel,
          direction,
          summary,
          content,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.deduplicated) {
          pushToast({
            variant: "info",
            title: "Duplicate event suppressed",
            description: "Idempotency guard prevented a duplicate timeline entry and intent double-boost.",
          });
        } else {
          pushToast({
            variant: "success",
            title: `${CHANNEL_META[channel].label} event injected`,
            description: "Live student timeline & intent score updated.",
          });
          refreshData();
        }
        setSimulatorOpen(false);
      } else {
        pushToast({
          variant: "error",
          title: "Simulation blocked",
          description: data.error || "Unable to inject channel event.",
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={simulatorOpen} onOpenChange={(open) => setSimulatorOpen(open)}>
      <SheetContent>
        <DialogHeader className="border-b border-slate-200 px-6 py-5 pr-12">
          <div className="flex items-center gap-2 text-blue-700 text-[11px] font-semibold uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5" />
            Live Demo Presenter Tool
          </div>
          <DialogTitle className="mt-1">Channel Simulator Drawer</DialogTitle>
          <DialogDescription>
            Fire realistic incoming or outbound events across all 7 channels directly into the unified chronological timeline.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto px-6 py-5 space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="sim-student">Target Student Lead</Label>
            <select
              id="sim-student"
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
              required
            >
              {students.length === 0 && (
                <option value="">No leads in current view</option>
              )}
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.leadCode}) — {s.programInterest}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label>Select Channel (7 unified channels)</Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ALL_CHANNELS.map((ch) => {
                const active = channel === ch;
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => selectChannel(ch)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-all cursor-pointer",
                      active
                        ? "border-[#0f2942] bg-[#0f2942] text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    <ChannelIcon channel={ch} className="h-3.5 w-3.5 shrink-0" />
                    <span>{CHANNEL_META[ch].label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Direction</Label>
            <div className="grid grid-cols-2 gap-2">
              {(["inbound", "outbound"] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setDirection(dir)}
                  className={cn(
                    "rounded-lg border py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer",
                    direction === dir
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  )}
                >
                  {dir}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sim-summary">Event Headline</Label>
            <Input
              id="sim-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Short event summary"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sim-content">Message / Call Note</Label>
            <Textarea
              id="sim-content"
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Enter realistic admissions conversation details..."
              required
            />
          </div>

          <div className="mt-auto pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSimulatorOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={submitting || !selectedStudentId || !session.accessAllowed}
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? "Injecting..." : `Fire ${CHANNEL_META[channel].label} Event`}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Dialog>
  );
}
