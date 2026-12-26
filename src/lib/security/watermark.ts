export function buildWatermarkText(params: {
  email: string;
  ip: string;
  timestampIso?: string;
}): string {
  const date = params.timestampIso ? new Date(params.timestampIso) : new Date();
  const formatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);

  return `${params.email}  •  IP ${params.ip}  •  ${formatted} IST  •  DPDP RESTRICTED`;
}
