import { createHash } from "crypto";
import type { StudentMasked, StudentRecord } from "../types";

/**
 * Masks raw Indian phone numbers for client delivery.
 * Example: "+919820411210" -> "+91 98*** **210"
 */
export function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10) return "+91 ***** ***00";
  const local = digits.slice(-10);
  return `+91 ${local.slice(0, 2)}*** **${local.slice(-3)}`;
}

/**
 * Masks raw email addresses for client delivery.
 * Example: "aarav.kulkarni@gmail.com" -> "a****@gmail.com"
 */
export function maskEmail(raw: string): string {
  const [localPart = "u", domain = "example.com"] = raw.trim().split("@");
  const firstChar = localPart.slice(0, 1).toLowerCase() || "u";
  return `${firstChar}****@${domain.toLowerCase()}`;
}

/**
 * Strips all raw PII fields before crossing the API boundary.
 */
export function toMaskedStudent(
  record: StudentRecord,
  extras: {
    assignedToName: string;
    interactionCount: number;
    lastChannel: StudentRecord["sourceChannel"];
    lastSummary: string;
  }
): StudentMasked {
  return {
    id: record.id,
    leadCode: record.leadCode,
    fullName: record.fullName,
    phoneMasked: maskPhone(record.phoneRaw),
    emailMasked: maskEmail(record.emailRaw),
    city: record.city,
    state: record.state,
    programInterest: record.programInterest,
    campusPreference: record.campusPreference,
    sourceChannel: record.sourceChannel,
    stage: record.stage,
    intent: record.intent,
    intentScore: record.intentScore,
    assignedTo: record.assignedTo,
    assignedToName: extras.assignedToName,
    teamName: record.teamName,
    budgetBand: record.budgetBand,
    examScore: record.examScore,
    counselorNotes: record.counselorNotes,
    dpdpConsentGranted: record.dpdpConsentGranted,
    dpdpConsentTimestamp: record.dpdpConsentTimestamp,
    dpdpConsentVersion: record.dpdpConsentVersion,
    dpdpPurpose: record.dpdpPurpose,
    lastInteractionAt: record.lastInteractionAt,
    createdAt: record.createdAt,
    interactionCount: extras.interactionCount,
    lastChannel: extras.lastChannel,
    lastSummary: extras.lastSummary,
  };
}

/**
 * Computes a tamper-evident hash chain digest for immutable audit logs.
 */
export function computeAuditHash(payload: {
  prevHash: string;
  actorEmail: string;
  action: string;
  resourceId: string | null;
  ipAddress: string;
  outcome: string;
  createdAt: string;
}): string {
  const input = [
    payload.prevHash,
    payload.actorEmail,
    payload.action,
    payload.resourceId ?? "-",
    payload.ipAddress,
    payload.outcome,
    payload.createdAt,
  ].join("|");
  return `h_${createHash("sha256").update(input).digest("hex").slice(0, 14)}`;
}

/** Checks an IPv4 address against CIDR or exact allowlist entries. */
export function isIpInAllowlist(ip: string, allowlist: string[]): boolean {
  const cleanIp = ip.split(",")[0]?.trim() || "";
  if (!cleanIp) return false;
  if (cleanIp === "::1" || cleanIp === "127.0.0.1" || cleanIp === "localhost") {
    return allowlist.includes(cleanIp) || allowlist.includes("127.0.0.1");
  }

  for (const rule of allowlist) {
    const trimmed = rule.trim();
    if (!trimmed) continue;
    if (trimmed === cleanIp) return true;
    if (trimmed.includes("/")) {
      const [network, bitsStr] = trimmed.split("/");
      const bits = Number.parseInt(bitsStr ?? "32", 10);
      const ipInt = ipv4ToInt(cleanIp);
      const netInt = ipv4ToInt(network ?? "");
      if (ipInt !== null && netInt !== null && bits >= 0 && bits <= 32) {
        const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
        if ((ipInt & mask) === (netInt & mask)) return true;
      }
    }
  }
  return false;
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let res = 0;
  for (const p of parts) {
    const num = Number.parseInt(p, 10);
    if (Number.isNaN(num) || num < 0 || num > 255) return null;
    res = ((res << 8) + num) >>> 0;
  }
  return res;
}

const rawOfficeAllowlist = (
  process.env.OFFICE_IP_ALLOWLIST ?? "10.24.16.0/24,10.30.8.0/24,127.0.0.1,::1"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export const DEFAULT_OFFICE_ALLOWLIST =
  rawOfficeAllowlist.length > 0
    ? rawOfficeAllowlist
    : ["10.24.16.0/24", "10.30.8.0/24", "127.0.0.1", "::1"];

const rawTrustedTokens = (
  process.env.DEMO_TRUSTED_DEVICE_TOKENS ??
  "DEV-BLR-991A-TOKEN,DEV-BLR-442C-TOKEN,DEV-BLR-778E-TOKEN"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export const DEFAULT_TRUSTED_DEVICE_TOKENS =
  rawTrustedTokens.length > 0
    ? rawTrustedTokens
    : ["DEV-BLR-991A-TOKEN", "DEV-BLR-442C-TOKEN", "DEV-BLR-778E-TOKEN"];
