"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Sparkles } from "lucide-react";
import { ChannelBadge, ChannelIcon } from "./channel-badge";
import type { Channel, Interaction } from "@/lib/types";
import { ALL_CHANNELS, CHANNEL_META, cn, formatIST } from "@/lib/utils";

export function StudentTimeline({
  interactions,
  onSimulateClick,
}: {
  interactions: Interaction[];
  onSimulateClick?: () => void;
}) {
  const [filter, setFilter] = useState<Channel | "all">("all");

  const filtered =
    filter === "all"
      ? interactions
      : interactions.filter((item) => item.channel === filter);

  const countByChannel = (ch: Channel) =>
    interactions.filter((item) => item.channel === ch).length;

  return (
    <div className="space-y-4">
      {/* Channel filter pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
            filter === "all"
              ? "border-[#0f2942] bg-[#0f2942] text-white"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          )}
        >
          All ({interactions.length})
        </button>
        {ALL_CHANNELS.map((ch) => {
          const count = countByChannel(ch);
          return (
            <button
              key={ch}
              type="button"
              onClick={() => setFilter(ch)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                filter === ch
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              <ChannelIcon channel={ch} className="h-3 w-3" />
              <span>{CHANNEL_META[ch].label}</span>
              <span className="text-[10px] opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Chronological vertical feed */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-8 text-center">
          <p className="text-sm font-medium text-slate-700">
            No {filter === "all" ? "" : `${CHANNEL_META[filter].label} `}events yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Inject a realistic event using the Channel Simulator Drawer to watch it appear live.
          </p>
          {onSimulateClick && (
            <button
              type="button"
              onClick={onSimulateClick}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#0f2942] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#173b5e] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Simulate Event
            </button>
          )}
        </div>
      ) : (
        <div className="relative space-y-3 before:absolute before:left-[17px] before:top-3 before:bottom-3 before:w-px before:bg-slate-200">
          {filtered.map((item) => {
            const meta = CHANNEL_META[item.channel];
            return (
              <div key={item.id} className="relative flex gap-3.5">
                <div
                  className={cn(
                    "relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-white shadow-xs",
                    meta.iconBgClass
                  )}
                >
                  <ChannelIcon channel={item.channel} className="h-4 w-4" />
                </div>

                <div className="flex-1 rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300 transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <ChannelBadge channel={item.channel} />
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-600">
                        {item.direction === "inbound" ? (
                          <ArrowDownLeft className="h-2.5 w-2.5 text-emerald-600" />
                        ) : (
                          <ArrowUpRight className="h-2.5 w-2.5 text-blue-600" />
                        )}
                        {item.direction}
                      </span>
                      <span className="text-xs font-medium text-slate-700">
                        {item.actorName}
                      </span>
                      {item.metadata?.simulatedEvent === true && (
                        <span className="rounded bg-blue-50 border border-blue-200 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                          LIVE SIM
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">
                      {formatIST(item.createdAt)} IST
                    </span>
                  </div>

                  <p className="mt-2 text-sm font-semibold text-slate-900">
                    {item.summary}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {item.content}
                  </p>

                  {Object.keys(item.metadata || {}).length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {Object.entries(item.metadata)
                        .filter(([k]) => k !== "simulatedEvent")
                        .slice(0, 4)
                        .map(([key, val]) => (
                          <span
                            key={key}
                            className="font-mono text-[10px] rounded bg-slate-50 border border-slate-200 px-1.5 py-0.5 text-slate-500"
                          >
                            {key}: {String(val)}
                          </span>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
