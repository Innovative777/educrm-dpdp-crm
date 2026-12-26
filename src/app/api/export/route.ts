import { NextRequest, NextResponse } from "next/server";
import { appendAuditLog } from "@/lib/data/repository";
import { getSessionFromRequest } from "@/lib/security/session";

function handleBlockedExport(req: NextRequest) {
  const session = getSessionFromRequest(req);
  const resource = req.nextUrl.searchParams.get("format") || "csv_bulk_students";

  const entry = appendAuditLog({
    actorUserId: session.user.id,
    actorEmail: session.user.email,
    actorRole: session.user.role,
    action: "BLOCKED_EXPORT",
    resourceType: "export",
    resourceId: resource,
    ipAddress: session.simulatedIp,
    deviceTokenPrefix: session.deviceTokenPrefix,
    outcome: "blocked",
    severity: "critical",
    details: {
      reason: "Bulk export prohibited by DPDP Act Sec. 8(5) exfiltration guard",
      endpoint: req.nextUrl.pathname,
      method: req.method,
    },
  });

  return NextResponse.json(
    {
      error: "Bulk export is permanently disabled under EduCRM DPDP policy.",
      code: "EXPORT_FORBIDDEN",
      status: 403,
      auditId: entry.id,
      entryHash: entry.entryHash,
      message:
        "This blocked export attempt has been immutably logged to audit_logs and reported to the Insider-Threat Sentinel.",
    },
    {
      status: 403,
      headers: {
        "X-Zero-Trust-Decision": "BLOCKED",
        "X-Audit-Hash": entry.entryHash,
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function GET(req: NextRequest) {
  return handleBlockedExport(req);
}

export async function POST(req: NextRequest) {
  return handleBlockedExport(req);
}
