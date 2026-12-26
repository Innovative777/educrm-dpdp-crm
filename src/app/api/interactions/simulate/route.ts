import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  appendAuditLog,
  appendInteraction,
  checkAndGetStudentDetail,
} from "@/lib/data/repository";
import { getSessionFromRequest } from "@/lib/security/session";

const simulateSchema = z.object({
  studentId: z.string().min(1),
  channel: z.enum([
    "call",
    "whatsapp",
    "sms",
    "email",
    "web_chat",
    "video",
    "walk_in",
  ]),
  direction: z.enum(["inbound", "outbound"]).default("inbound"),
  summary: z.string().min(2).max(140),
  content: z.string().min(2).max(700),
});

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session.accessAllowed) {
    return NextResponse.json({ error: session.blockReason }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = simulateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid event payload" },
        { status: 400 }
      );
    }

    const access = await checkAndGetStudentDetail(session.user, parsed.data.studentId);
    if (access.status === "not_found") {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }
    if (access.status === "forbidden") {
      const entry = appendAuditLog({
        actorUserId: session.user.id,
        actorEmail: session.user.email,
        actorRole: session.user.role,
        action: "UNAUTHORIZED_STUDENT_ACCESS",
        resourceType: "timeline",
        resourceId: access.leadCode,
        ipAddress: session.simulatedIp,
        deviceTokenPrefix: session.deviceTokenPrefix,
        outcome: "blocked",
        severity: "warning",
        details: { reason: "Blocked simulated event on out-of-scope student" },
      });
      return NextResponse.json(
        {
          error: "Access denied: student record is outside your assigned scope.",
          code: "UNAUTHORIZED_STUDENT_ACCESS",
          auditHash: entry.entryHash,
        },
        { status: 403 }
      );
    }

    const interaction = await appendInteraction({
      studentId: access.student.id,
      channel: parsed.data.channel,
      direction: parsed.data.direction,
      actorName:
        parsed.data.direction === "inbound"
          ? access.student.fullName
          : session.user.fullName,
      actorUserId: parsed.data.direction === "inbound" ? null : session.user.id,
      summary: parsed.data.summary,
      content: parsed.data.content,
      metadata: {
        simulatedEvent: true,
        channel: parsed.data.channel,
      },
    });

    appendAuditLog({
      actorUserId: session.user.id,
      actorEmail: session.user.email,
      actorRole: session.user.role,
      action: "CHANNEL_EVENT",
      resourceType: "timeline",
      resourceId: access.student.leadCode,
      ipAddress: session.simulatedIp,
      deviceTokenPrefix: session.deviceTokenPrefix,
      outcome: "allowed",
      severity: "info",
      details: {
        channel: parsed.data.channel,
        direction: parsed.data.direction,
        simulated: true,
      },
    });

    return NextResponse.json({ ok: true, interaction }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to inject event" }, { status: 400 });
  }
}
