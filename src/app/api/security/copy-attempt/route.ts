import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { appendAuditLog } from "@/lib/data/repository";
import { getSessionFromRequest } from "@/lib/security/session";

const copyAttemptSchema = z.object({
  field: z.string().max(60),
  leadCode: z.string().max(40).optional(),
});

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  try {
    const body = await req.json();
    const parsed = copyAttemptSchema.safeParse(body);
    const field = parsed.success ? parsed.data.field : "pii_field";
    const leadCode = parsed.success ? parsed.data.leadCode ?? "unknown" : "unknown";

    const log = appendAuditLog({
      actorUserId: session.user.id,
      actorEmail: session.user.email,
      actorRole: session.user.role,
      action: "BLOCKED_COPY_ATTEMPT",
      resourceType: "pii_guard",
      resourceId: leadCode,
      ipAddress: session.simulatedIp,
      deviceTokenPrefix: session.deviceTokenPrefix,
      outcome: "blocked",
      severity: "warning",
      details: { field, reason: "Clipboard copy blocked on masked PII field" },
    });

    return NextResponse.json({ ok: true, auditHash: log.entryHash });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
