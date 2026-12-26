"use client";

import { useState } from "react";
import { Sparkles, RefreshCw, ArrowRight, Flame, Thermometer, Snowflake } from "lucide-react";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "./ui/card";
import { Badge } from "./ui/badge";
import type { StudentMasked, ThreadBrief } from "@/lib/types";
import { INTENT_META, cn, formatIST } from "@/lib/utils";
import { useApp } from "./app-provider";

export function AiThreadBriefCard({
  student,
  onIntentSynced,
}: {
  student: StudentMasked;
  onIntentSynced?: () => void;
}) {
  const { pushToast } = useApp();
  const [brief, setBrief] = useState<ThreadBrief | null>(null);
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: student.id }),
      });
      const data = await res.json();
      if (res.ok && data.brief) {
        setBrief(data.brief);
        onIntentSynced?.();
      } else {
        pushToast({
          variant: "error",
          title: "Brief generation unavailable",
          description: data.error || "Check network or Zero-Trust status.",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const activeIntent = brief?.intent ?? student.intent;
  const activeScore = brief?.intentScore ?? student.intentScore;
  const meta = INTENT_META[activeIntent];

  const IntentIcon =
    activeIntent === "hot"
      ? Flame
      : activeIntent === "warm"
      ? Thermometer
      : Snowflake;

  return (
    <Card className="border-slate-200/90">
      <CardHeader className="pb-3 flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <Sparkles className="h-4 w-4 text-blue-700" />
            AI 3-Bullet Thread Brief
          </CardTitle>
          <CardDescription>
            Summarizes omnichannel history with masked payloads only
          </CardDescription>
        </div>
        <Badge
          variant={brief?.engine === "gemini" ? "info" : "default"}
          className="shrink-0"
        >
          {brief
            ? brief.engine === "gemini"
              ? "Gemini Live"
              : "Fallback Engine"
            : "Ready"}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Intent Score Meter */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Lead Intent Score
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold",
                meta.badgeClass
              )}
            >
              <IntentIcon className="h-3 w-3" />
              {meta.label} • {activeScore}/100
            </span>
          </div>
          <div className="mt-2 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className={cn("h-full rounded-full transition-all duration-500", meta.barClass)}
              style={{ width: `${activeScore}%` }}
            />
          </div>
          {brief?.rationale && (
            <p className="mt-2 text-[11px] text-slate-600 leading-relaxed">
              {brief.rationale}
            </p>
          )}
        </div>

        {/* 3-Bullet Brief */}
        {brief ? (
          <div className="space-y-3">
            <ul className="space-y-2 text-xs text-slate-700 leading-relaxed">
              {brief.bullets.map((bullet, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[10px] font-semibold text-blue-700 border border-blue-200">
                    {idx + 1}
                  </span>
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-950">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-blue-700 flex items-center gap-1">
                <ArrowRight className="h-3 w-3" /> Next Best Action
              </div>
              <p className="mt-1 leading-relaxed">{brief.nextBestAction}</p>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Generated {formatIST(brief.generatedAt)} IST</span>
              <button
                type="button"
                onClick={generate}
                disabled={loading}
                className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline cursor-pointer"
              >
                <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />
                Regenerate
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/50 p-4 text-center space-y-2.5">
            <p className="text-xs text-slate-500">
              Uses <code className="font-mono text-[11px] bg-white px-1 py-0.5 rounded border border-slate-200">GEMINI_API_KEY</code> on the server with deterministic offline fallback.
            </p>
            <Button size="sm" variant="primary" onClick={generate} disabled={loading}>
              <Sparkles className="h-3.5 w-3.5" />
              {loading ? "Synthesizing..." : "Generate 3-Bullet Brief"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
