import { NextRequest, NextResponse } from "next/server";
import { appendAuditLog, listAuditLogs } from "@/lib/data/repository";
import { getSessionFromRequest, isAdminRole } from "@/lib/security/session";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);

  if (!session.accessAllowed) {
    return NextResponse.json({ error: session.blockReason }, { status: 403 });
  }

  // Fail-closed: Manager / Admin only
  if (!isAdminRole(session.user.role)) {
    const entry = appendAuditLog({
      actorUserId: session.user.id,
      actorEmail: session.user.email,
      actorRole: session.user.role,
      action: "UNAUTHORIZED_ADMIN_ACCESS",
      resourceType: "audit_logs",
      resourceId: "ledger",
      ipAddress: session.simulatedIp,
      deviceTokenPrefix: session.deviceTokenPrefix,
      outcome: "blocked",
      severity: "critical",
      details: { reason: "Non-admin role attempted to read immutable audit ledger" },
    });
    return NextResponse.json(
      {
        error: "Forbidden: Audit trail access is restricted to Manager / Admin.",
        code: "UNAUTHORIZED_ADMIN_ACCESS",
        auditHash: entry.entryHash,
      },
      { status: 403 }
    );
  }

  const outcome = req.nextUrl.searchParams.get("outcome");
  const action = req.nextUrl.searchParams.get("action");
  const q = (req.nextUrl.searchParams.get("q") || "").toLowerCase().trim();

  let logs = listAuditLogs(200);
  if (outcome === "allowed" || outcome === "blocked") {
    logs = logs.filter((l) => l.outcome === outcome);
  }
  if (action && action !== "all") {
    logs = logs.filter((l) => l.action === action);
  }
  if (q) {
    logs = logs.filter(
      (l) =>
        l.actorEmail.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        (l.resourceId ?? "").toLowerCase().includes(q) ||
        l.ipAddress.toLowerCase().includes(q)
    );
  }

  return NextResponse.json({ logs, total: logs.length });
}
