import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { appendAuditLog, listUsers } from "@/lib/data/repository";
import {
  ROLE_COOKIE,
  buildSessionContext,
  getSessionFromRequest,
  resolveRole,
} from "@/lib/security/session";

const switchRoleSchema = z.object({
  role: z.enum(["counsellor", "team_lead", "admin", "manager"]),
});

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  // Least-privilege: only admin receives full staff roster; other roles receive only self
  const visibleUsers =
    session.user.role === "admin" ? listUsers() : [session.user];

  return NextResponse.json({
    session,
    users: visibleUsers,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = switchRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    const current = getSessionFromRequest(req);
    const normalizedRole = resolveRole(parsed.data.role);
    const nextSession = buildSessionContext({
      role: normalizedRole,
      securityMode: current.securityMode,
    });

    appendAuditLog({
      actorUserId: nextSession.user.id,
      actorEmail: nextSession.user.email,
      actorRole: nextSession.user.role,
      action: "ROLE_SWITCH",
      resourceType: "auth",
      resourceId: nextSession.user.role,
      ipAddress: nextSession.simulatedIp,
      deviceTokenPrefix: nextSession.deviceTokenPrefix,
      outcome: "allowed",
      severity: "info",
      details: { switchedFrom: current.user.role, switchedTo: nextSession.user.role },
    });

    const response = NextResponse.json({ session: nextSession });
    response.cookies.set(ROLE_COOKIE, nextSession.user.role, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Unable to switch role" }, { status: 400 });
  }
}
