import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateThreadBrief } from "@/lib/ai/gemini";
import {
  appendAuditLog,
  checkAndGetStudentDetail,
  updateStudentLead,
} from "@/lib/data/repository";
import { getSessionFromRequest } from "@/lib/security/session";

const briefSchema = z.object({
  studentId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session.accessAllowed) {
    return NextResponse.json({ error: session.blockReason }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = briefSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "studentId is required" }, { status: 400 });
    }

    const access = await checkAndGetStudentDetail(session.user, parsed.data.studentId);
    if (access.status === "not_found") {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }
    if (access.status === "forbidden") {
      const entry = appendAuditLog({
        actorUserId: session.user.id,
        actorEmail: session.user.email,
        actorRole: session.user.role,
        action: "UNAUTHORIZED_STUDENT_ACCESS",
        resourceType: "ai_brief",
        resourceId: access.leadCode,
        ipAddress: session.simulatedIp,
        deviceTokenPrefix: session.deviceTokenPrefix,
        outcome: "blocked",
        severity: "warning",
        details: { reason: "Blocked AI brief request for out-of-scope student" },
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

    const brief = await generateThreadBrief(access.student, access.interactions);

    // Sync AI intent back to the student record
    await updateStudentLead(access.student.id, {
      intent: brief.intent,
      intentScore: brief.intentScore,
    });

    appendAuditLog({
      actorUserId: session.user.id,
      actorEmail: session.user.email,
      actorRole: session.user.role,
      action: "AI_THREAD_BRIEF",
      resourceType: "student",
      resourceId: access.student.leadCode,
      ipAddress: session.simulatedIp,
      deviceTokenPrefix: session.deviceTokenPrefix,
      outcome: "allowed",
      severity: "info",
      details: {
        engine: brief.engine,
        intent: brief.intent,
        intentScore: brief.intentScore,
      },
    });

    return NextResponse.json({ brief });
  } catch {
    return NextResponse.json({ error: "Failed to generate brief" }, { status: 500 });
  }
}
