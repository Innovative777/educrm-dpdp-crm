import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  appendAuditLog,
  appendInteraction,
  checkAndGetStudentDetail,
  getStudentRawInternal,
} from "@/lib/data/repository";
import { maskEmail, maskPhone } from "@/lib/security/masking";
import { getSessionFromRequest } from "@/lib/security/session";

const actionSchema = z.object({
  channel: z.enum(["call", "whatsapp", "sms", "email", "video"]),
  message: z.string().min(2).max(600).optional(),
});

/**
 * Server-side masked outbound gateway.
 * Raw student phone/email are resolved strictly on the server and NEVER returned to the browser.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = getSessionFromRequest(req);

  if (!session.accessAllowed) {
    return NextResponse.json({ error: session.blockReason }, { status: 403 });
  }

  const access = await checkAndGetStudentDetail(session.user, id);
  if (access.status === "not_found") {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }
  if (access.status === "forbidden") {
    const entry = appendAuditLog({
      actorUserId: session.user.id,
      actorEmail: session.user.email,
      actorRole: session.user.role,
      action: "UNAUTHORIZED_STUDENT_ACCESS",
      resourceType: "outbound_gateway",
      resourceId: access.leadCode,
      ipAddress: session.simulatedIp,
      deviceTokenPrefix: session.deviceTokenPrefix,
      outcome: "blocked",
      severity: "warning",
      details: { reason: "Blocked outbound action on out-of-scope student" },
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

  const raw = getStudentRawInternal(access.student.id);
  if (!raw) {
    return NextResponse.json({ error: "Student contact unavailable" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid outbound action" }, { status: 400 });
    }

    const { channel, message } = parsed.data;
    const maskedTarget =
      channel === "email" ? maskEmail(raw.emailRaw) : maskPhone(raw.phoneRaw);

    const relayProvider =
      channel === "call"
        ? "exotel-masked-bridge"
        : channel === "whatsapp"
        ? "meta-cloud-relay"
        : channel === "sms"
        ? "msg91-dlt-relay"
        : channel === "email"
        ? "ses-india-relay"
        : "edumeet-instant-room";

    const defaultText: Record<typeof channel, { summary: string; content: string }> = {
      call: {
        summary: `Outbound masked call placed to ${maskedTarget}`,
        content:
          message ||
          `Server-bridged voice call initiated to ${maskedTarget} via ${relayProvider}. Counsellor never saw raw phone number.`,
      },
      whatsapp: {
        summary: `WhatsApp template dispatched to ${maskedTarget}`,
        content:
          message ||
          `Sent approved admissions brochure & scholarship follow-up via Meta Cloud API (${maskedTarget}).`,
      },
      sms: {
        summary: `DLT SMS sent to ${maskedTarget}`,
        content:
          message ||
          `Sent deadline reminder SMS for ${access.student.programInterest} via ${relayProvider}.`,
      },
      email: {
        summary: `Admissions email sent to ${maskedTarget}`,
        content:
          message ||
          `Dispatched curriculum dossier and application checklist to ${maskedTarget} with open tracking.`,
      },
      video: {
        summary: `Instant counselling video link shared`,
        content:
          message ||
          `Created encrypted 1:1 EduMeet room link and dispatched via masked relay to ${maskedTarget}.`,
      },
    };

    const interaction = await appendInteraction({
      studentId: access.student.id,
      channel,
      direction: "outbound",
      actorName: session.user.fullName,
      actorUserId: session.user.id,
      summary: defaultText[channel].summary,
      content: defaultText[channel].content,
      metadata: {
        relay: relayProvider,
        maskedDestination: maskedTarget,
        rawPiiExposed: false,
      },
    });

    const auditLog = appendAuditLog({
      actorUserId: session.user.id,
      actorEmail: session.user.email,
      actorRole: session.user.role,
      action: "OUTBOUND_ACTION",
      resourceType: "student",
      resourceId: access.student.leadCode,
      ipAddress: session.simulatedIp,
      deviceTokenPrefix: session.deviceTokenPrefix,
      outcome: "allowed",
      severity: "info",
      details: {
        channel,
        relay: relayProvider,
        maskedTarget,
      },
    });

    return NextResponse.json({
      ok: true,
      relay: relayProvider,
      maskedTarget,
      interaction,
      auditHash: auditLog.entryHash,
    });
  } catch {
    return NextResponse.json({ error: "Outbound dispatch failed" }, { status: 400 });
  }
}
