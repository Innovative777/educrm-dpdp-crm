"use client";

import { useEffect, useState } from "react";
import { buildWatermarkText } from "@/lib/security/watermark";

/**
 * Dynamic diagonal forensic watermark over student profiles.
 * Embeds authenticated actor email, IP address, and live IST timestamp.
 */
export function WatermarkOverlay({
  email,
  ip,
}: {
  email: string;
  ip: string;
}) {
  const [text, setText] = useState(() => buildWatermarkText({ email, ip }));

  useEffect(() => {
    const refresh = () => setText(buildWatermarkText({ email, ip }));
    refresh();
    const timer = setInterval(refresh, 30_000);
    return () => clearInterval(timer);
  }, [email, ip]);

  const tiles = Array.from({ length: 12 }, (_, idx) => idx);

  return (
    <div
      aria-hidden="true"
      className="watermark-print-guard pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
    >
      <div className="grid h-[140%] w-[140%] -translate-x-[15%] -translate-y-[15%] grid-cols-3 gap-x-10 gap-y-24 -rotate-[22deg] items-center justify-items-center">
        {tiles.map((tile) => (
          <span
            key={tile}
            className="whitespace-nowrap font-mono text-[11px] font-medium tracking-wider text-slate-900/[0.065]"
          >
            {text}
          </span>
        ))}
      </div>
    </div>
  );
}
