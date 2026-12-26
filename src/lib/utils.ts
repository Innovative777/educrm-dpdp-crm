import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Channel, LeadIntent, PipelineStage, Role } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const PIPELINE_STAGES: {
  id: PipelineStage;
  label: string;
  shortLabel: string;
  accent: string;
  dotColor: string;
}[] = [
  {
    id: "new_lead",
    label: "New Lead",
    shortLabel: "New",
    accent: "bg-slate-50 border-slate-200 text-slate-700",
    dotColor: "bg-slate-400",
  },
  {
    id: "contacted",
    label: "Contacted",
    shortLabel: "Contacted",
    accent: "bg-sky-50 border-sky-200 text-sky-800",
    dotColor: "bg-sky-500",
  },
  {
    id: "counselling_done",
    label: "Counselling Done",
    shortLabel: "Counselled",
    accent: "bg-indigo-50 border-indigo-200 text-indigo-800",
    dotColor: "bg-indigo-500",
  },
  {
    id: "application",
    label: "Application",
    shortLabel: "Applied",
    accent: "bg-amber-50 border-amber-200 text-amber-800",
    dotColor: "bg-amber-500",
  },
  {
    id: "enrolled",
    label: "Enrolled",
    shortLabel: "Enrolled",
    accent: "bg-emerald-50 border-emerald-200 text-emerald-800",
    dotColor: "bg-emerald-500",
  },
];

export const STAGE_MAP = Object.fromEntries(
  PIPELINE_STAGES.map((stage) => [stage.id, stage])
) as Record<PipelineStage, (typeof PIPELINE_STAGES)[number]>;

export const CHANNEL_META: Record<
  Channel,
  {
    label: string;
    badgeClass: string;
    dotClass: string;
    iconBgClass: string;
  }
> = {
  call: {
    label: "Call",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    dotClass: "bg-blue-500",
    iconBgClass: "bg-blue-100 text-blue-700",
  },
  whatsapp: {
    label: "WhatsApp",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dotClass: "bg-emerald-500",
    iconBgClass: "bg-emerald-100 text-emerald-700",
  },
  sms: {
    label: "SMS",
    badgeClass: "bg-cyan-50 text-cyan-700 border-cyan-200",
    dotClass: "bg-cyan-500",
    iconBgClass: "bg-cyan-100 text-cyan-700",
  },
  email: {
    label: "Email",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    dotClass: "bg-indigo-500",
    iconBgClass: "bg-indigo-100 text-indigo-700",
  },
  web_chat: {
    label: "Web Chat",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
    dotClass: "bg-slate-500",
    iconBgClass: "bg-slate-200 text-slate-700",
  },
  video: {
    label: "Video",
    badgeClass: "bg-orange-50 text-orange-700 border-orange-200",
    dotClass: "bg-orange-500",
    iconBgClass: "bg-orange-100 text-orange-700",
  },
  walk_in: {
    label: "Walk-in",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
    dotClass: "bg-teal-500",
    iconBgClass: "bg-teal-100 text-teal-700",
  },
};

export const ALL_CHANNELS: Channel[] = [
  "call",
  "whatsapp",
  "sms",
  "email",
  "web_chat",
  "video",
  "walk_in",
];

export const INTENT_META: Record<
  LeadIntent,
  { label: string; badgeClass: string; barClass: string }
> = {
  hot: {
    label: "Hot",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    barClass: "bg-rose-500",
  },
  warm: {
    label: "Warm",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    barClass: "bg-amber-500",
  },
  cold: {
    label: "Cold",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
    barClass: "bg-slate-400",
  },
};

export const ROLE_META: Record<
  Role,
  { label: string; description: string; badgeClass: string }
> = {
  counsellor: {
    label: "Counsellor",
    description: "Assigned leads only • Masked PII",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  team_lead: {
    label: "Team Lead",
    description: "Pod A leads • Allocation & audit read",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  admin: {
    label: "Manager / Admin",
    description: "All leads • Sentinel • Device control",
    badgeClass: "bg-slate-900 text-white border-slate-900",
  },
};

export function formatIST(iso: string, includeSeconds = false): string {
  try {
    const date = new Date(iso);
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      ...(includeSeconds ? { second: "2-digit" } : {}),
      hour12: true,
    }).format(date);
  } catch {
    return iso;
  }
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function getISTHour(iso: string): number {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    hour12: false,
  });
  return Number.parseInt(formatter.format(new Date(iso)), 10);
}
