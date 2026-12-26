import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  appendAuditLog,
  listDevices,
  updateDeviceStatus,
} from "@/lib/data/repository";
import { getSessionFromRequest, isAdminRole } from "@/lib/security/session";

const devicePatchSchema = z.object({
  deviceId: z.string().min(1),
  status: z.enum(["active", "pending", "revoked"]),
});

function denyNonAdmin(session: ReturnType<typeof getSessionFromRequest>, resourceId: string) {
  const entry = appendAuditLog({
    actorUserId: session.user.id,
    actorEmail: session.user.email,
    actorRole: session.user.role,
    action: "UNAUTHORIZED_ADMIN_ACCESS",
    resourceType: "devices",
    resourceId,
    ipAddress: session.simulatedIp,
    deviceTokenPrefix: session.deviceTokenPrefix,
    outcome: "blocked",
    severity: "critical",
    details: { reason: "Non-admin role attempted to access device registry" },
  });
  return NextResponse.json(
    {
      error: "Forbidden: Device registry is restricted to Manager / Admin.",
      code: "UNAUTHORIZED_ADMIN_ACCESS",
      auditHash: entry.entryHash,
    },
    { status: 403 }
  );
}

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session.accessAllowed) {
    return NextResponse.json({ error: session.blockReason }, { status: 403 });
  }
  if (!isAdminRole(session.user.role)) {
    return denyNonAdmin(session, "registry_list");
  }
  return NextResponse.json({ devices: listDevices() });
}

export async function PATCH(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session.accessAllowed) {
    return NextResponse.json({ error: session.blockReason }, { status: 403 });
  }
  if (!isAdminRole(session.user.role)) {
    return denyNonAdmin(session, "registry_mutate");
  }

  try {
    const body = await req.json();
    const parsed = devicePatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid device update" }, { status: 400 });
    }

    const updated = await updateDeviceStatus(
      parsed.data.deviceId,
      parsed.data.status,
      session.user.fullName,
      session.user.id
    );
    if (!updated) {
      return NextResponse.json({ error: "Device not found" }, { status: 404 });
    }

    appendAuditLog({
      actorUserId: session.user.id,
      actorEmail: session.user.email,
      actorRole: session.user.role,
      action:
        parsed.data.status === "active"
          ? "DEVICE_APPROVED"
          : parsed.data.status === "revoked"
          ? "DEVICE_REVOKED"
          : "DEVICE_SET_PENDING",
      resourceType: "device",
      resourceId: updated.tokenPrefix,
      ipAddress: session.simulatedIp,
      deviceTokenPrefix: session.deviceTokenPrefix,
      outcome: "allowed",
      severity: parsed.data.status === "revoked" ? "warning" : "info",
      details: {
        deviceLabel: updated.deviceLabel,
        owner: updated.userEmail,
        newStatus: parsed.data.status,
      },
    });

    return NextResponse.json({ device: updated });
  } catch {
    return NextResponse.json({ error: "Unable to update device" }, { status: 400 });
  }
}
