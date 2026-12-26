import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  appendAuditLog,
  checkAndGetStudentDetail,
  listAssignableCounsellors,
  updateStudentLead,
} from "@/lib/data/repository";
import { getSessionFromRequest } from "@/lib/security/session";

const patchSchema = z.object({
  stage: z
    .enum(["new_lead", "contacted", "counselling_done", "application", "enrolled"])
    .optional(),
  assignedTo: z.string().nullable().optional(),
  counselorNotes: z.string().max(800).optional(),
});

function logAndDenyOutOfScope(
  session: ReturnType<typeof getSessionFromRequest>,
  leadCode: string,
  method: string
) {
  const entry = appendAuditLog({
    actorUserId: session.user.id,
    actorEmail: session.user.email,
    actorRole: session.user.role,
    action: "UNAUTHORIZED_STUDENT_ACCESS",
    resourceType: "student",
    resourceId: leadCode,
    ipAddress: session.simulatedIp,
    deviceTokenPrefix: session.deviceTokenPrefix,
    outcome: "blocked",
    severity: "warning",
    details: {
      reason: "Student record is outside actor's POC user/pod scope",
      method,
    },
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

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = getSessionFromRequest(req);

  if (!session.accessAllowed) {
    appendAuditLog({
      actorUserId: session.user.id,
      actorEmail: session.user.email,
      actorRole: session.user.role,
      action: "BLOCKED_ACCESS",
      resourceType: "student",
      resourceId: id,
      ipAddress: session.simulatedIp,
      deviceTokenPrefix: session.deviceTokenPrefix,
      outcome: "blocked",
      severity: "critical",
      details: { reason: session.blockReason ?? "Zero-Trust denied" },
    });
    return NextResponse.json({ error: session.blockReason }, { status: 403 });
  }

  const access = await checkAndGetStudentDetail(session.user, id);
  if (access.status === "not_found") {
    return NextResponse.json(
      { error: "Student record not found." },
      { status: 404 }
    );
  }
  if (access.status === "forbidden") {
    return logAndDenyOutOfScope(session, access.leadCode, "GET");
  }

  const isRefresh = req.nextUrl.searchParams.get("refresh") === "1";
  const rawReason = (
    req.nextUrl.searchParams.get("reason") ??
    req.headers.get("x-access-reason") ??
    ""
  )
    .trim()
    .slice(0, 160);

  // Step-up DPDP safeguard: require a brief access reason on initial sensitive profile view
  if (!isRefresh && rawReason.length < 5) {
    return NextResponse.json(
      {
        error: "A brief access reason (min 5 characters) is required to open this sensitive student profile.",
        code: "ACCESS_REASON_REQUIRED",
        leadCode: access.student.leadCode,
      },
      { status: 400 }
    );
  }

  if (!isRefresh) {
    appendAuditLog({
      actorUserId: session.user.id,
      actorEmail: session.user.email,
      actorRole: session.user.role,
      action: "PROFILE_VIEW",
      resourceType: "student",
      resourceId: access.student.leadCode,
      ipAddress: session.simulatedIp,
      deviceTokenPrefix: session.deviceTokenPrefix,
      outcome: "allowed",
      severity: "info",
      details: {
        masked: true,
        watermark: true,
        accessReason: rawReason,
      },
    });
  }

  return NextResponse.json({
    student: access.student,
    interactions: access.interactions,
    accessReason: rawReason || "Verified active session",
    session,
  });
}

export async function PATCH(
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
    return logAndDenyOutOfScope(session, access.leadCode, "PATCH");
  }

  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
    }

    // Only Team Lead (within pod) or Admin may reassign leads
    if (parsed.data.assignedTo !== undefined) {
      if (session.user.role === "counsellor") {
        return NextResponse.json(
          { error: "Only Team Lead or Manager/Admin can reallocate leads." },
          { status: 403 }
        );
      }
      const allowed = listAssignableCounsellors(session.user);
      if (
        parsed.data.assignedTo !== null &&
        !allowed.some((u) => u.id === parsed.data.assignedTo)
      ) {
        return NextResponse.json(
          { error: "Target counsellor is outside your allowed team scope." },
          { status: 403 }
        );
      }
    }

    const updated = await updateStudentLead(access.student.id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Update failed" }, { status: 404 });
    }

    appendAuditLog({
      actorUserId: session.user.id,
      actorEmail: session.user.email,
      actorRole: session.user.role,
      action: parsed.data.assignedTo !== undefined ? "LEAD_ALLOCATED" : "STAGE_UPDATE",
      resourceType: "student",
      resourceId: updated.leadCode,
      ipAddress: session.simulatedIp,
      deviceTokenPrefix: session.deviceTokenPrefix,
      outcome: "allowed",
      severity: "info",
      details: {
        ...(parsed.data.stage ? { stage: parsed.data.stage } : {}),
        ...(parsed.data.assignedTo !== undefined
          ? { assignedTo: updated.assignedToName }
          : {}),
      },
    });

    return NextResponse.json({ student: updated });
  } catch {
    return NextResponse.json({ error: "Unable to update student" }, { status: 400 });
  }
}
