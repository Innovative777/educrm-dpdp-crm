"use client";

import { useState } from "react";
import { ShieldCheck, UserPlus } from "lucide-react";
import { useApp } from "./app-provider";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";
import { Input, Label } from "./ui/input";
import type { AssignableCounsellor, Channel } from "@/lib/types";
import { ALL_CHANNELS, CHANNEL_META } from "@/lib/utils";

export function LeadCaptureModal({
  open,
  onOpenChange,
  counsellors,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  counsellors: AssignableCounsellor[];
  onCreated: () => void;
}) {
  const { pushToast } = useApp();
  const [fullName, setFullName] = useState("");
  const [phoneRaw, setPhoneRaw] = useState("+91");
  const [emailRaw, setEmailRaw] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [state, setState] = useState("Karnataka");
  const [programInterest, setProgramInterest] = useState("B.Tech AI & Data Science");
  const [campusPreference, setCampusPreference] = useState("Bengaluru");
  const [sourceChannel, setSourceChannel] = useState<Channel>("web_chat");
  const [examScore, setExamScore] = useState("");
  const [budgetBand, setBudgetBand] = useState("₹12–16L");
  const [assignedTo, setAssignedTo] = useState<string>("");
  const [consent, setConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phoneRaw,
          emailRaw,
          city,
          state,
          programInterest,
          campusPreference,
          sourceChannel,
          examScore: examScore || "Pending scorecard",
          budgetBand,
          assignedTo: assignedTo || counsellors[0]?.id || null,
          dpdpConsentGranted: consent,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        pushToast({
          variant: "success",
          title: `Lead ${data.student.leadCode} captured`,
          description: `Raw contact masked immediately (${data.student.phoneMasked}) and assigned to ${data.student.assignedToName}.`,
        });
        setFullName("");
        setPhoneRaw("+91");
        setEmailRaw("");
        setExamScore("");
        onOpenChange(false);
        onCreated();
      } else {
        pushToast({
          variant: "error",
          title: "Lead capture failed",
          description: data.error || "Check inputs and DPDP consent box.",
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-blue-700" />
            Capture &amp; Allocate New Lead
          </DialogTitle>
          <DialogDescription>
            Raw phone &amp; email are masked server-side immediately after intake and never returned to the client.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="lead-name">Student Full Name</Label>
              <Input
                id="lead-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Niharika Rao"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-phone">Phone (masked on save)</Label>
              <Input
                id="lead-phone"
                value={phoneRaw}
                onChange={(e) => setPhoneRaw(e.target.value)}
                placeholder="+919820112233"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-email">Email (masked on save)</Label>
              <Input
                id="lead-email"
                type="email"
                value={emailRaw}
                onChange={(e) => setEmailRaw(e.target.value)}
                placeholder="niharika.rao@gmail.com"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-program">Program Interest</Label>
              <Input
                id="lead-program"
                value={programInterest}
                onChange={(e) => setProgramInterest(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-city">City</Label>
              <Input
                id="lead-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-state">State</Label>
              <Input
                id="lead-state"
                value={state}
                onChange={(e) => setState(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-source">Source Channel</Label>
              <select
                id="lead-source"
                value={sourceChannel}
                onChange={(e) => setSourceChannel(e.target.value as Channel)}
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                {ALL_CHANNELS.map((ch) => (
                  <option key={ch} value={ch}>
                    {CHANNEL_META[ch].label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-assignee">Allocate Counsellor</Label>
              <select
                id="lead-assignee"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                {counsellors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} ({c.teamName})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-exam">Entrance Score</Label>
              <Input
                id="lead-exam"
                value={examScore}
                onChange={(e) => setExamScore(e.target.value)}
                placeholder="e.g. JEE 92.4%ile"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lead-campus">Campus Preference</Label>
              <select
                id="lead-campus"
                value={campusPreference}
                onChange={(e) => setCampusPreference(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="Bengaluru">Bengaluru</option>
                <option value="Mumbai">Mumbai</option>
                <option value="Pune">Pune</option>
              </select>
            </div>
          </div>

          <input type="hidden" value={budgetBand} onChange={(e) => setBudgetBand(e.target.value)} />

          <label className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950 cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 rounded border-emerald-400"
              required
            />
            <span>
              <span className="font-semibold inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                DPDP Act Sec. 6 Consent Verified:
              </span>{" "}
              Prospective student gave explicit, purpose-bound consent (v2.1-2026) for admissions counselling across approved channels.
            </span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting || !consent}>
              {submitting ? "Saving..." : "Capture Masked Lead"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
