import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  appendAuditLog,
  createStudentLead,
  listAssignableCounsellors,
  listRecentInteractionsForUser,
  listStudentsForUser,
} from "@/lib/data/repository";
import { getSessionFromRequest } from "@/lib/security/session";

const createLeadSchema = z.object({
  fullName: z.string().min(2).max(120),
  phoneRaw: z.string().min(10).max(20),
  emailRaw: z.string().email(),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  programInterest: z.string().min(2).max(120),
  campusPreference: z.string().min(2).max(80).default("Bengaluru"),
  sourceChannel: z.enum([
    "call",
    "whatsapp",
    "sms",
    "email",
    "web_chat",
    "video",
    "walk_in",
  ]),
  budgetBand: z.string().max(40).default("₹10–14L"),
  examScore: z.string().max(60).default("Pending scorecard"),
  assignedTo: z.string().nullable().default(null),
  dpdpConsentGranted: z.boolean().refine((v) => v === true, {
    message: "DPDP Act Section 6 consent must be confirmed before capturing lead.",
  }),
  counselorNotes: z.string().max(500).optional(),
});

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session.accessAllowed) {
    appendAuditLog({
      actorUserId: session.user.id,
      actorEmail: session.user.email,
      actorRole: session.user.role,
      action: "BLOCKED_ACCESS",
      resourceType: "students",
      resourceId: "list",
      ipAddress: session.simulatedIp,
      deviceTokenPrefix: session.deviceTokenPrefix,
      outcome: "blocked",
      severity: "critical",
      details: { reason: session.blockReason ?? "Zero-Trust denied" },
    });
    return NextResponse.json({ error: session.blockReason }, { status: 403 });
  }

  const [students, recentInteractions] = await Promise.all([
    listStudentsForUser(session.user),
    listRecentInteractionsForUser(session.user, 20),
  ]);
  const counsellors = listAssignableCounsellors(session.user);

  return NextResponse.json({
    students,
    recentInteractions,
    counsellors,
    session,
  });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session.accessAllowed) {
    return NextResponse.json({ error: session.blockReason }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createLeadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid lead data" },
        { status: 400 }
      );
    }

    // POC scoping: Counsellors can only assign newly captured leads to themselves;
    // Team Leads can assign within their own pod.
    const allowedAssignees = listAssignableCounsellors(session.user);
    const requestedAssignee = parsed.data.assignedTo;
    const finalAssignee =
      session.user.role === "counsellor"
        ? session.user.id
        : requestedAssignee && allowedAssignees.some((u) => u.id === requestedAssignee)
        ? requestedAssignee
        : allowedAssignees[0]?.id ?? session.user.id;

    const created = await createStudentLead({
      ...parsed.data,
      assignedTo: finalAssignee,
    });

    appendAuditLog({
      actorUserId: session.user.id,
      actorEmail: session.user.email,
      actorRole: session.user.role,
      action: "LEAD_CREATED",
      resourceType: "student",
      resourceId: created.leadCode,
      ipAddress: session.simulatedIp,
      deviceTokenPrefix: session.deviceTokenPrefix,
      outcome: "allowed",
      severity: "info",
      details: {
        channel: created.sourceChannel,
        assignedTo: created.assignedToName,
        dpdpConsentVersion: created.dpdpConsentVersion,
      },
    });

    return NextResponse.json({ student: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create lead" }, { status: 400 });
  }
}
