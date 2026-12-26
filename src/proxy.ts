import { NextResponse, type NextRequest } from "next/server";
import { appendAuditLog } from "@/lib/data/repository";
import {
  ROLE_COOKIE,
  SECURITY_MODE_COOKIE,
  TRUSTED_DEVICES_BY_ROLE,
  UNTRUSTED_SIMULATED_IP,
  resolveRole,
  resolveSecurityMode,
} from "@/lib/security/session";
import { SEED_USERS } from "@/lib/data/seed";

const PROTECTED_API_PREFIXES = [
  "/api/students",
  "/api/interactions",
  "/api/ai/brief",
  "/api/audit-logs",
  "/api/devices",
  "/api/security/sentinel",
];

const ADMIN_API_PREFIXES = [
  "/api/audit-logs",
  "/api/devices",
  "/api/security/sentinel",
];

function renderAdminForbiddenHtml(role: string, ip: string, entryHash: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>403 Forbidden — Admin Isolation | EduCRM</title>
    <style>
      body{margin:0;font-family:ui-sans-serif,system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}
      .card{max-width:520px;width:100%;background:#fff;border:1px solid #fecdd3;border-radius:16px;padding:32px;box-shadow:0 4px 20px rgba(15,23,42,.06)}
      .badge{display:inline-block;background:#ffe4e6;color:#9f1239;font-family:ui-monospace,monospace;font-size:11px;font-weight:700;padding:4px 8px;border-radius:6px;letter-spacing:.03em}
      h1{font-size:20px;margin:14px 0 8px}
      p{font-size:14px;color:#475569;line-height:1.55;margin:0 0 18px}
      .meta{background:#f1f5f9;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;font-family:ui-monospace,monospace;font-size:12px;color:#334155;margin-bottom:20px}
      a{display:inline-block;background:#0f2942;color:#fff;text-decoration:none;font-size:13px;font-weight:600;padding:10px 16px;border-radius:8px}
    </style>
  </head>
  <body>
    <main class="card">
      <span class="badge">HTTP 403 FORBIDDEN • FAIL-CLOSED</span>
      <h1>Admin Access Required</h1>
      <p>The Security &amp; Sentinel Dashboard is strictly isolated to the <strong>Manager / Admin</strong> role. This unauthorized attempt has been immutably logged as <code>UNAUTHORIZED_ADMIN_ACCESS</code>.</p>
      <div class="meta">
        Role: ${role}<br/>
        Source IP: ${ip}<br/>
        Audit Hash: ${entryHash}
      </div>
      <a href="/">Return to Admissions Workspace</a>
    </main>
  </body>
</html>`;
}

/**
 * Next.js 16 Zero-Trust Proxy (Node.js runtime).
 * 1) Enforces office IP allowlist + registered hardware device token (fail-closed).
 * 2) Enforces strict Manager/Admin isolation on /security and admin APIs with audit logging.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const role = resolveRole(request.cookies.get(ROLE_COOKIE)?.value);
  const actor = SEED_USERS.find((u) => u.role === role) ?? SEED_USERS[0];
  const device = TRUSTED_DEVICES_BY_ROLE[role];

  const demoMode = resolveSecurityMode(
    request.cookies.get(SECURITY_MODE_COOKIE)?.value,
    request.headers.get("x-educrm-demo-mode")
  );
  const isBlocked = demoMode === "outside_unregistered";
  const simulatedIp = isBlocked ? UNTRUSTED_SIMULATED_IP : device.ip;
  const devicePrefix = isBlocked ? "UNREG-EXT-00" : device.tokenPrefix;

  const isProtectedApi = PROTECTED_API_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isAdminApi = ADMIN_API_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isAdminPage = pathname === "/security" || pathname.startsWith("/security/");

  // 1. Immediately reject protected data APIs when Zero-Trust network/device check fails
  if (isBlocked && isProtectedApi) {
    const entry = appendAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "BLOCKED_ACCESS",
      resourceType: "zero_trust_gate",
      resourceId: pathname,
      ipAddress: simulatedIp,
      deviceTokenPrefix: devicePrefix,
      outcome: "blocked",
      severity: "critical",
      details: {
        reason: "IP outside office allowlist or unregistered device token",
        path: pathname,
      },
    });
    return NextResponse.json(
      {
        error: "Access denied by Zero-Trust network & device policy.",
        code: "ZERO_TRUST_BLOCKED",
        reason: `IP ${simulatedIp} is outside office allowlist (10.24.16.0/24) and device token is unregistered.`,
        ip: simulatedIp,
        deviceTokenPrefix: devicePrefix,
        auditHash: entry.entryHash,
        dpdpControl: "DPDP Act Sec. 8(5) — Network & Device Gate",
      },
      {
        status: 403,
        headers: {
          "X-Zero-Trust-Decision": "BLOCKED",
          "X-Simulated-IP": simulatedIp,
          "X-Device-Token-Prefix": devicePrefix,
          "X-Audit-Hash": entry.entryHash,
          "Cache-Control": "no-store",
        },
      }
    );
  }

  // 2. Fail-closed Admin Isolation on /security and admin APIs
  if ((isAdminApi || isAdminPage) && role !== "admin") {
    const entry = appendAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "UNAUTHORIZED_ADMIN_ACCESS",
      resourceType: isAdminApi ? "admin_api" : "admin_page",
      resourceId: pathname,
      ipAddress: simulatedIp,
      deviceTokenPrefix: devicePrefix,
      outcome: "blocked",
      severity: "critical",
      details: {
        reason: "Non-admin role attempted to access admin-isolated resource",
        attemptedPath: pathname,
      },
    });

    if (isAdminApi) {
      return NextResponse.json(
        {
          error: "Forbidden: Manager / Admin role required.",
          code: "UNAUTHORIZED_ADMIN_ACCESS",
          auditHash: entry.entryHash,
        },
        {
          status: 403,
          headers: {
            "X-Zero-Trust-Decision": "ADMIN_DENIED",
            "X-Audit-Hash": entry.entryHash,
            "Cache-Control": "no-store",
          },
        }
      );
    }

    return new NextResponse(renderAdminForbiddenHtml(role, simulatedIp, entry.entryHash), {
      status: 403,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Zero-Trust-Decision": "ADMIN_DENIED",
        "X-Audit-Hash": entry.entryHash,
        "Cache-Control": "no-store",
      },
    });
  }

  // Forward verified security decision metadata to App Router pages and handlers
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-educrm-access-status", isBlocked ? "blocked" : "allowed");
  requestHeaders.set("x-educrm-simulated-ip", simulatedIp);
  requestHeaders.set("x-educrm-device-prefix", devicePrefix);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  response.headers.set("X-Zero-Trust-Decision", isBlocked ? "BLOCKED" : "ALLOWED");
  response.headers.set("X-Simulated-IP", simulatedIp);
  response.headers.set("X-Device-Token-Prefix", devicePrefix);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "no-referrer");

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
