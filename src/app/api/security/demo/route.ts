import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { appendAuditLog } from "@/lib/data/repository";
import {
  SECURITY_MODE_COOKIE,
  buildSessionContext,
  getSessionFromRequest,
} from "@/lib/security/session";

const toggleSchema = z.object({
  mode: z.enum(["registered_office", "outside_unregistered"]),
});

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  return NextResponse.json({ session });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid security mode" }, { status: 400 });
    }

    const current = getSessionFromRequest(req);
    const nextSession = buildSessionContext({
      role: current.user.role,
      securityMode: parsed.data.mode,
    });

    const log = appendAuditLog({
      actorUserId: nextSession.user.id,
      actorEmail: nextSession.user.email,
      actorRole: nextSession.user.role,
      action:
        parsed.data.mode === "outside_unregistered"
          ? "BLOCKED_ACCESS"
          : "OFFICE_VERIFIED",
      resourceType: "security_gate",
      resourceId: nextSession.deviceTokenPrefix,
      ipAddress: nextSession.simulatedIp,
      deviceTokenPrefix: nextSession.deviceTokenPrefix,
      outcome: parsed.data.mode === "outside_unregistered" ? "blocked" : "allowed",
      severity: parsed.data.mode === "outside_unregistered" ? "critical" : "info",
      details: {
        mode: parsed.data.mode,
        device: nextSession.deviceLabel,
        reason:
          parsed.data.mode === "outside_unregistered"
            ? "Simulated outside IP / unregistered device blocked by Zero-Trust gate"
            : "Verified office IP CIDR & registered device token",
      },
    });

    const response = NextResponse.json({ session: nextSession, auditLog: log });
    response.cookies.set(SECURITY_MODE_COOKIE, parsed.data.mode, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Unable to toggle security mode" }, { status: 400 });
  }
}
