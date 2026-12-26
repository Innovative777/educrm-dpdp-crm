import { NextRequest, NextResponse } from "next/server";
import { runInsiderThreatSentinel } from "@/lib/ai/gemini";
import { appendAuditLog, listAuditLogs } from "@/lib/data/repository";
import { getSessionFromRequest, isAdminRole } from "@/lib/security/session";

function denyNonAdmin(session: ReturnType<typeof getSessionFromRequest>, resourceId: string) {
  const entry = appendAuditLog({
    actorUserId: session.user.id,
    actorEmail: session.user.email,
    actorRole: session.user.role,
    action: "UNAUTHORIZED_ADMIN_ACCESS",
    resourceType: "sentinel",
    resourceId,
    ipAddress: session.simulatedIp,
    deviceTokenPrefix: session.deviceTokenPrefix,
    outcome: "blocked",
    severity: "critical",
    details: { reason: "Non-admin role attempted to access Insider-Threat Sentinel" },
  });
  return NextResponse.json(
    {
      error: "Forbidden: Insider-Threat Sentinel is restricted to Manager / Admin.",
      code: "UNAUTHORIZED_ADMIN_ACCESS",
      auditHash: entry.entryHash,
    },
    { status: 403 }
  );
}

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session.accessAllowed) {
    return NextResponse.json({ error: session.blockReason }, { status: 403 });
  }
  if (!isAdminRole(session.user.role)) {
    return denyNonAdmin(session, "sentinel_read");
  }
  const logs = listAuditLogs(200);
  const report = await runInsiderThreatSentinel(logs);
  return NextResponse.json({ report });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session.accessAllowed) {
    return NextResponse.json({ error: session.blockReason }, { status: 403 });
  }
  if (!isAdminRole(session.user.role)) {
    return denyNonAdmin(session, "sentinel_scan");
  }

  const logs = listAuditLogs(200);
  const report = await runInsiderThreatSentinel(logs);

  appendAuditLog({
    actorUserId: session.user.id,
    actorEmail: session.user.email,
    actorRole: session.user.role,
    action: "SENTINEL_SCAN",
    resourceType: "sentinel",
    resourceId: report.riskLevel,
    ipAddress: session.simulatedIp,
    deviceTokenPrefix: session.deviceTokenPrefix,
    outcome: "allowed",
    severity: report.riskLevel === "critical" ? "warning" : "info",
    details: {
      engine: report.engine,
      riskScore: report.overallRiskScore,
      alerts: report.alerts.length,
    },
  });

  return NextResponse.json({ report });
}
