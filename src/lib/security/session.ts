import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import type { DemoSecurityMode, Role, SessionContext } from "../types";
import { SEED_USERS } from "../data/seed";
import { isSupabaseConfigured } from "../data/supabase";
import { DEFAULT_OFFICE_ALLOWLIST, isIpInAllowlist } from "./masking";

export const ROLE_COOKIE = "educrm_role";
export const SECURITY_MODE_COOKIE = "educrm_security_mode";
export const DEVICE_TOKEN_COOKIE = "educrm_device_token";

export const TRUSTED_SIMULATED_IP = "10.24.16.42";
export const UNTRUSTED_SIMULATED_IP = "103.184.92.14";

export const TRUSTED_DEVICES_BY_ROLE: Record<
  Role,
  { tokenPrefix: string; deviceLabel: string; ip: string }
> = {
  counsellor: {
    tokenPrefix: "DEV-BLR-991A",
    deviceLabel: "BLR-DESK-A14 (MacBook Air M3)",
    ip: "10.24.16.42",
  },
  team_lead: {
    tokenPrefix: "DEV-BLR-442C",
    deviceLabel: "BLR-LEAD-B03 (ThinkPad X1)",
    ip: "10.24.16.18",
  },
  admin: {
    tokenPrefix: "DEV-BLR-778E",
    deviceLabel: "BLR-EXEC-01 (MacBook Pro M4)",
    ip: "10.24.16.5",
  },
};

export function resolveRole(raw?: string | null): Role {
  if (raw === "team_lead") return "team_lead";
  if (raw === "admin" || raw === "manager") return "admin";
  return "counsellor";
}

export function isAdminRole(role: Role): boolean {
  return role === "admin";
}

export function resolveSecurityMode(
  cookieValue?: string | null,
  headerValue?: string | null
): DemoSecurityMode {
  // Fail-closed: either cookie OR header can tighten to blocked mode;
  // a header can NEVER override a blocked cookie to gain access.
  if (cookieValue === "outside_unregistered" || headerValue === "outside_unregistered") {
    return "outside_unregistered";
  }
  return "registered_office";
}

export function buildSessionContext(params: {
  role: Role;
  securityMode: DemoSecurityMode;
  overrideIp?: string | null;
}): SessionContext {
  const user = SEED_USERS.find((u) => u.role === params.role) ?? SEED_USERS[0];
  const device = TRUSTED_DEVICES_BY_ROLE[user.role];

  if (params.securityMode === "outside_unregistered") {
    const ip = params.overrideIp || UNTRUSTED_SIMULATED_IP;
    return {
      user,
      securityMode: "outside_unregistered",
      simulatedIp: ip,
      deviceTokenPrefix: "UNREG-EXT-00",
      deviceLabel: "Unregistered Personal Laptop",
      accessAllowed: false,
      blockReason: `Zero-Trust denial: IP ${ip} is outside office allowlist (10.24.16.0/24) and no valid hardware device token was presented.`,
      dataSource: isSupabaseConfigured() ? "supabase" : "memory",
    };
  }

  const ip = params.overrideIp || device.ip;
  const ipOk = isIpInAllowlist(ip, DEFAULT_OFFICE_ALLOWLIST);
  return {
    user,
    securityMode: "registered_office",
    simulatedIp: ip,
    deviceTokenPrefix: device.tokenPrefix,
    deviceLabel: device.deviceLabel,
    accessAllowed: ipOk,
    blockReason: ipOk ? null : `IP ${ip} rejected by office allowlist policy.`,
    dataSource: isSupabaseConfigured() ? "supabase" : "memory",
  };
}

export async function getSessionFromCookies(): Promise<SessionContext> {
  const store = await cookies();
  const role = resolveRole(store.get(ROLE_COOKIE)?.value);
  const securityMode = resolveSecurityMode(store.get(SECURITY_MODE_COOKIE)?.value);
  return buildSessionContext({ role, securityMode });
}

/**
 * Resolves the active session strictly from httpOnly cookies.
 * Never trusts client-supplied role headers (prevents header privilege escalation).
 * The demo security header may only tighten access to blocked mode (fail-closed).
 */
export function getSessionFromRequest(req: NextRequest): SessionContext {
  const role = resolveRole(req.cookies.get(ROLE_COOKIE)?.value);
  const securityMode = resolveSecurityMode(
    req.cookies.get(SECURITY_MODE_COOKIE)?.value,
    req.headers.get("x-educrm-demo-mode")
  );
  const rawOverrideIp = req.headers.get("x-educrm-simulated-ip");
  // Ignore spoofed trusted IPs from untrusted callers; allow only default proxy-injected IP
  const overrideIp =
    rawOverrideIp && securityMode === "outside_unregistered" ? rawOverrideIp : null;
  return buildSessionContext({ role, securityMode, overrideIp });
}
