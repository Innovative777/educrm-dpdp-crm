import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  appendAuditLog,
  appendInteraction,
  checkAndGetStudentDetail,
} from "@/lib/data/repository";
import { getSessionFromRequest } from "@/lib/security/session";

const DEDUP_WINDOW_MS = 60_000; // 60s content-fingerprint suppression window
const MAX_DEDUP_ENTRIES = 500;

interface DedupRecord {
  interactionId: string;
  createdAtMs: number;
}

declare global {
  var __EDUCRM_SIM_DEDUP__: Map<string, DedupRecord> | undefined;
}

function getDedupMap(): Map<string, DedupRecord> {
  if (!globalThis.__EDUCRM_SIM_DEDUP__) {
    globalThis.__EDUCRM_SIM_DEDUP__ = new Map<string, DedupRecord>();
  }
  const map = globalThis.__EDUCRM_SIM_DEDUP__;
  const now = Date.now();
  for (const [key, entry] of map.entries()) {
    if (now - entry.createdAtMs > DEDUP_WINDOW_MS) {
      map.delete(key);
    }
  }
  if (map.size > MAX_DEDUP_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey) map.delete(oldestKey);
  }
  return map;
}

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
  idempotencyKey: z.string().min(4).max(128).optional(),
});

/**
 * Simulated omnichannel event injector with lightweight idempotency / deduplication.
 * - Callers may supply an explicit `Idempotency-Key` header or `idempotencyKey` body field.
 * - Otherwise, a 60-second SHA-256 content fingerprint prevents double-clicks or webhook
 *   retries from duplicating timeline rows or double-boosting student intentScore.
 * - Note: This in-memory guard is scoped to a single Node.js instance (for hackathon demos);
 *   production deployments should back idempotency keys with a unique DB constraint or Redis.
 */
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

    // Compute deterministic idempotency key (explicit header/body key or content fingerprint)
    const explicitKey = (
      req.headers.get("idempotency-key") ??
      parsed.data.idempotencyKey ??
      ""
    ).trim();
    const fingerprint = createHash("sha256")
      .update(
        [
          access.student.id,
          parsed.data.channel,
          parsed.data.direction,
          parsed.data.summary.trim().toLowerCase(),
          parsed.data.content.trim().toLowerCase(),
        ].join("|")
      )
      .digest("hex")
      .slice(0, 20);
    const dedupKey = explicitKey
      ? `key:${access.student.id}:${explicitKey}`
      : `fp:${fingerprint}`;

    const dedupMap = getDedupMap();
    const existing = dedupMap.get(dedupKey);
    if (existing) {
      return NextResponse.json(
        {
          ok: true,
          deduplicated: true,
          interactionId: existing.interactionId,
          idempotencyKey: dedupKey,
          reason: "Duplicate channel event suppressed within 60s idempotency window.",
        },
        {
          status: 200,
          headers: {
            "X-Idempotency-Replayed": "true",
          },
        }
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
        idempotencyKey: dedupKey,
      },
    });

    if (interaction) {
      dedupMap.set(dedupKey, {
        interactionId: interaction.id,
        createdAtMs: Date.now(),
      });
    }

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
        deduplicated: false,
      },
    });

    return NextResponse.json(
      { ok: true, deduplicated: false, interaction, idempotencyKey: dedupKey },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Failed to inject event" }, { status: 400 });
  }
}
