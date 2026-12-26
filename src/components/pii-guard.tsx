"use client";

import { Lock } from "lucide-react";
import { useApp } from "./app-provider";
import { cn } from "@/lib/utils";

/**
 * Copy-guarded, selection-disabled masked PII renderer.
 * Intercepts copy, cut, drag, and right-click context menu events and logs attempts.
 */
export function PiiGuard({
  value,
  fieldLabel,
  leadCode,
  showIcon = true,
  className,
}: {
  value: string;
  fieldLabel: string;
  leadCode?: string;
  showIcon?: boolean;
  className?: string;
}) {
  const { pushToast } = useApp();

  const handleBlocked = async (
    event: React.ClipboardEvent | React.MouseEvent | React.DragEvent
  ) => {
    event.preventDefault();
    pushToast({
      variant: "error",
      title: "Copy Blocked by DPDP PII Guard",
      description: `Selection & clipboard copy on ${fieldLabel} is disabled and audit-logged.`,
    });

    try {
      await fetch("/api/security/copy-attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ field: fieldLabel, leadCode }),
      });
    } catch {
      // Non-blocking audit beacon
    }
  };

  return (
    <span
      onCopy={handleBlocked}
      onCut={handleBlocked}
      onContextMenu={handleBlocked}
      onDragStart={handleBlocked}
      title="Masked server-side • Copy & selection disabled (DPDP Guard)"
      className={cn(
        "pii-protected inline-flex items-center gap-1.5 font-mono text-xs text-slate-700 bg-slate-100/90 border border-slate-200 rounded-md px-2 py-0.5 cursor-not-allowed",
        className
      )}
    >
      {showIcon && <Lock className="h-3 w-3 text-slate-400 shrink-0" />}
      <span>{value}</span>
    </span>
  );
}
