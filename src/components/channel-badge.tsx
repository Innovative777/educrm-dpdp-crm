"use client";

import {
  Phone,
  MessageCircle,
  MessageSquareText,
  Mail,
  Globe,
  Video,
  Footprints,
} from "lucide-react";
import type { Channel } from "@/lib/types";
import { CHANNEL_META, cn } from "@/lib/utils";

export function ChannelIcon({
  channel,
  className = "h-3.5 w-3.5",
}: {
  channel: Channel;
  className?: string;
}) {
  switch (channel) {
    case "call":
      return <Phone className={className} />;
    case "whatsapp":
      return <MessageCircle className={className} />;
    case "sms":
      return <MessageSquareText className={className} />;
    case "email":
      return <Mail className={className} />;
    case "web_chat":
      return <Globe className={className} />;
    case "video":
      return <Video className={className} />;
    case "walk_in":
      return <Footprints className={className} />;
  }
}

export function ChannelBadge({
  channel,
  compact = false,
  className,
}: {
  channel: Channel;
  compact?: boolean;
  className?: string;
}) {
  const meta = CHANNEL_META[channel];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        meta.badgeClass,
        className
      )}
    >
      <ChannelIcon channel={channel} className="h-3 w-3 shrink-0" />
      {!compact && <span>{meta.label}</span>}
    </span>
  );
}
