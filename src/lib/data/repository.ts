import { randomUUID } from "crypto";
import { computeAuditHash, toMaskedStudent } from "../security/masking";
import type {
  AuditLog,
  AuditSeverity,
  Channel,
  DeviceStatus,
  Interaction,
  InteractionDirection,
  LeadIntent,
  PipelineStage,
  RegisteredDevice,
  Role,
  StudentMasked,
  StudentRecord,
  UserProfile,
} from "../types";
import {
  SEED_USERS,
  createSeedAuditLogs,
  createSeedDevices,
  createSeedInteractions,
  createSeedStudents,
} from "./seed";
import { getSupabaseAdmin, isSupabaseConfigured } from "./supabase";

interface MemoryStore {
  users: UserProfile[];
  devices: RegisteredDevice[];
  students: StudentRecord[];
  interactions: Interaction[];
  auditLogs: AuditLog[];
}

declare global {
  var __EDUCRM_STORE__: MemoryStore | undefined;
}

function getStore(): MemoryStore {
  const existing = globalThis.__EDUCRM_STORE__;
  if (
    !existing ||
    !Array.isArray(existing.users) ||
    existing.users.length === 0 ||
    !Array.isArray(existing.students) ||
    existing.students.length === 0 ||
    !Array.isArray(existing.interactions) ||
    existing.interactions.length === 0
  ) {
    const seeded: MemoryStore = {
      users: [...SEED_USERS],
      devices: createSeedDevices(),
      students: createSeedStudents(),
      interactions: createSeedInteractions(),
      auditLogs: createSeedAuditLogs(),
    };
    globalThis.__EDUCRM_STORE__ = seeded;
    return seeded;
  }
  return existing;
}

function getUserName(users: UserProfile[], userId: string | null): string {
  if (!userId) return "Unassigned";
  return users.find((u) => u.id === userId)?.fullName ?? "Admissions Staff";
}

function decorateStudent(
  student: StudentRecord,
  users: UserProfile[],
  interactions: Interaction[]
): StudentMasked {
  const mine = interactions
    .filter((i) => i.studentId === student.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const latest = mine[0];

  return toMaskedStudent(student, {
    assignedToName: getUserName(users, student.assignedTo),
    interactionCount: mine.length,
    lastChannel: latest?.channel ?? student.sourceChannel,
    lastSummary: latest?.summary ?? "Lead captured — awaiting first touchpoint",
  });
}

export function canAccessStudent(user: UserProfile, student: StudentRecord): boolean {
  if (user.role === "admin") return true;
  if (user.role === "team_lead") return student.teamName === user.teamName;
  return student.assignedTo === user.id;
}

export function listUsers(): UserProfile[] {
  return getStore().users;
}

/** Returns safe minimal directory entries for lead assignment dropdowns (no raw emails/secrets). */
export function listAssignableCounsellors(actor: UserProfile): Array<{
  id: string;
  fullName: string;
  teamName: string;
  campus: string;
  role: Role;
}> {
  const all = getStore().users.filter((u) => u.role !== "admin");
  const scoped =
    actor.role === "admin"
      ? all
      : actor.role === "team_lead"
      ? all.filter((u) => u.teamName === actor.teamName)
      : all.filter((u) => u.id === actor.id);

  return scoped.map((u) => ({
    id: u.id,
    fullName: u.fullName,
    teamName: u.teamName,
    campus: u.campus,
    role: u.role,
  }));
}

export async function listStudentsForUser(user: UserProfile): Promise<StudentMasked[]> {
  const sb = getSupabaseAdmin();
  if (sb && isSupabaseConfigured()) {
    try {
      const [{ data: usersRows }, { data: studentRows }, { data: interactionRows }] =
        await Promise.all([
          sb.from("users").select("id,email,full_name,role,team_name,campus"),
          sb.from("students").select("*").order("last_interaction_at", { ascending: false }),
          sb
            .from("interactions")
            .select("student_id,channel,summary,created_at")
            .order("created_at", { ascending: false }),
        ]);

      // Only use Supabase when migrated AND seeded with rows; otherwise fall back cleanly to local seed
      if (
        Array.isArray(studentRows) &&
        studentRows.length > 0 &&
        Array.isArray(usersRows) &&
        usersRows.length > 0
      ) {
        const mappedUsers: UserProfile[] = usersRows.map((u) => ({
          id: u.id,
          email: u.email,
          fullName: u.full_name,
          role: u.role as Role,
          teamName: u.team_name,
          campus: u.campus,
          avatarInitials: u.full_name
            .split(" ")
            .map((p: string) => p[0])
            .join("")
            .slice(0, 2)
            .toUpperCase(),
        }));
        const mappedStudents: StudentRecord[] = studentRows.map(mapDbStudent);
        const mappedInteractions: Interaction[] = (interactionRows ?? []).map((i, idx) => ({
          id: `sb-${idx}`,
          studentId: i.student_id,
          channel: i.channel as Channel,
          direction: "inbound",
          actorName: "",
          actorUserId: null,
          summary: i.summary,
          content: "",
          metadata: {},
          createdAt: i.created_at,
        }));

        return mappedStudents
          .filter((s) => canAccessStudent(user, s))
          .map((s) => decorateStudent(s, mappedUsers, mappedInteractions));
      }
    } catch {
      // Safe fallback to in-memory seed store if Supabase tables aren't migrated/reachable
    }
  }

  const store = getStore();
  return store.students
    .filter((s) => canAccessStudent(user, s))
    .sort((a, b) => new Date(b.lastInteractionAt).getTime() - new Date(a.lastInteractionAt).getTime())
    .map((s) => decorateStudent(s, store.users, store.interactions));
}

export type StudentAccessResult =
  | { status: "not_found" }
  | { status: "forbidden"; leadCode: string }
  | { status: "allowed"; student: StudentMasked; interactions: Interaction[] };

export async function checkAndGetStudentDetail(
  user: UserProfile,
  id: string
): Promise<StudentAccessResult> {
  const store = getStore();
  const sb = getSupabaseAdmin();

  if (sb && isSupabaseConfigured()) {
    try {
      const { data: sRow } = await sb
        .from("students")
        .select("*")
        .or(`id.eq.${id},lead_code.eq.${id}`)
        .maybeSingle();
      if (sRow) {
        const record = mapDbStudent(sRow);
        if (!canAccessStudent(user, record)) {
          return { status: "forbidden", leadCode: record.leadCode };
        }
        const { data: iRows } = await sb
          .from("interactions")
          .select("*")
          .eq("student_id", record.id)
          .order("created_at", { ascending: false });
        const interactions: Interaction[] = (iRows ?? []).map((r) => ({
          id: r.id,
          studentId: r.student_id,
          channel: r.channel as Channel,
          direction: r.direction as InteractionDirection,
          actorName: r.actor_name,
          actorUserId: r.actor_user_id,
          summary: r.summary,
          content: r.content,
          metadata: r.metadata ?? {},
          createdAt: r.created_at,
        }));
        return {
          status: "allowed",
          student: decorateStudent(record, store.users, interactions),
          interactions,
        };
      }
    } catch {
      // Fall back to memory store
    }
  }

  const student = store.students.find((s) => s.id === id || s.leadCode === id);
  if (!student) return { status: "not_found" };
  if (!canAccessStudent(user, student)) {
    return { status: "forbidden", leadCode: student.leadCode };
  }

  const interactions = store.interactions
    .filter((i) => i.studentId === student.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return {
    status: "allowed",
    student: decorateStudent(student, store.users, store.interactions),
    interactions,
  };
}

export async function getStudentDetailForUser(
  user: UserProfile,
  id: string
): Promise<{ student: StudentMasked; interactions: Interaction[] } | null> {
  const result = await checkAndGetStudentDetail(user, id);
  if (result.status !== "allowed") return null;
  return { student: result.student, interactions: result.interactions };
}

/** Internal server-only helper to access raw contact fields for masked relay dispatch. */
export function getStudentRawInternal(id: string): StudentRecord | null {
  return getStore().students.find((s) => s.id === id || s.leadCode === id) ?? null;
}

export async function listRecentInteractionsForUser(
  user: UserProfile,
  limit = 20
): Promise<Interaction[]> {
  const sb = getSupabaseAdmin();
  if (sb && isSupabaseConfigured()) {
    try {
      const [{ data: studentRows }, { data: interactionRows }] = await Promise.all([
        sb.from("students").select("*"),
        sb.from("interactions").select("*").order("created_at", { ascending: false }).limit(limit * 2),
      ]);
      if (
        Array.isArray(studentRows) &&
        studentRows.length > 0 &&
        Array.isArray(interactionRows) &&
        interactionRows.length > 0
      ) {
        const visibleMap = new Map(
          studentRows
            .map(mapDbStudent)
            .filter((s) => canAccessStudent(user, s))
            .map((s) => [s.id, s])
        );
        return interactionRows
          .filter((i) => visibleMap.has(i.student_id))
          .slice(0, limit)
          .map((r) => ({
            id: r.id,
            studentId: r.student_id,
            studentName: visibleMap.get(r.student_id)?.fullName,
            leadCode: visibleMap.get(r.student_id)?.leadCode,
            channel: r.channel as Channel,
            direction: r.direction as InteractionDirection,
            actorName: r.actor_name,
            actorUserId: r.actor_user_id,
            summary: r.summary,
            content: r.content,
            metadata: r.metadata ?? {},
            createdAt: r.created_at,
          }));
      }
    } catch {
      // Safe fallback to local seeded store
    }
  }

  const store = getStore();
  const visibleMap = new Map(
    store.students.filter((s) => canAccessStudent(user, s)).map((s) => [s.id, s])
  );
  return store.interactions
    .filter((i) => visibleMap.has(i.studentId))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit)
    .map((i) => ({
      ...i,
      studentName: visibleMap.get(i.studentId)?.fullName,
      leadCode: visibleMap.get(i.studentId)?.leadCode,
    }));
}

export async function createStudentLead(input: {
  fullName: string;
  phoneRaw: string;
  emailRaw: string;
  city: string;
  state: string;
  programInterest: string;
  campusPreference: string;
  sourceChannel: Channel;
  budgetBand: string;
  examScore: string;
  assignedTo: string | null;
  dpdpConsentGranted: boolean;
  counselorNotes?: string;
}): Promise<StudentMasked> {
  const store = getStore();
  const now = new Date().toISOString();
  const seq = 101 + store.students.length;
  const assignee =
    store.users.find((u) => u.id === input.assignedTo) ??
    store.users.find((u) => u.role === "counsellor") ??
    store.users[0];

  const record: StudentRecord = {
    id: randomUUID(),
    leadCode: `EDU-2026-${seq}`,
    fullName: input.fullName.trim(),
    phoneRaw: input.phoneRaw.trim(),
    emailRaw: input.emailRaw.trim().toLowerCase(),
    city: input.city.trim(),
    state: input.state.trim(),
    programInterest: input.programInterest.trim(),
    campusPreference: input.campusPreference.trim(),
    sourceChannel: input.sourceChannel,
    stage: "new_lead",
    intent: "warm",
    intentScore: 62,
    assignedTo: assignee.id,
    teamName: assignee.teamName === "Executive Ops" ? "Admissions Pod A" : assignee.teamName,
    budgetBand: input.budgetBand || "₹10–14L",
    examScore: input.examScore || "Pending scorecard",
    counselorNotes: input.counselorNotes ?? "Captured via DPDP-consented lead intake form.",
    dpdpConsentGranted: input.dpdpConsentGranted,
    dpdpConsentTimestamp: now,
    dpdpConsentVersion: "v2.1-2026",
    dpdpPurpose: "Higher education admissions counselling and application updates",
    lastInteractionAt: now,
    createdAt: now,
  };

  const initialInteraction: Interaction = {
    id: randomUUID(),
    studentId: record.id,
    channel: input.sourceChannel,
    direction: "inbound",
    actorName: record.fullName,
    actorUserId: null,
    summary: `New lead captured via ${input.sourceChannel.replace("_", " ")}`,
    content: `Expressed interest in ${record.programInterest} (${record.campusPreference} campus). DPDP consent v2.1-2026 recorded.`,
    metadata: { consentVersion: "v2.1-2026", autoAssignedTo: assignee.fullName },
    createdAt: now,
  };

  const sb = getSupabaseAdmin();
  if (sb && isSupabaseConfigured()) {
    try {
      const { count } = await sb
        .from("students")
        .select("id", { count: "exact", head: true });
      if (typeof count === "number" && count > 0) {
        record.leadCode = `EDU-2026-${101 + count}`;
      }
      const { data: inserted, error: insertErr } = await sb
        .from("students")
        .insert({
          id: record.id,
          lead_code: record.leadCode,
          full_name: record.fullName,
          phone_raw: record.phoneRaw,
          email_raw: record.emailRaw,
          city: record.city,
          state: record.state,
          program_interest: record.programInterest,
          campus_preference: record.campusPreference,
          source_channel: record.sourceChannel,
          stage: record.stage,
          intent: record.intent,
          intent_score: record.intentScore,
          assigned_to: record.assignedTo,
          team_name: record.teamName,
          budget_band: record.budgetBand,
          exam_score: record.examScore,
          counselor_notes: record.counselorNotes,
          dpdp_consent_granted: record.dpdpConsentGranted,
          dpdp_consent_timestamp: record.dpdpConsentTimestamp,
          dpdp_consent_version: record.dpdpConsentVersion,
          dpdp_purpose: record.dpdpPurpose,
          last_interaction_at: record.lastInteractionAt,
          created_at: record.createdAt,
          updated_at: now,
        })
        .select("*")
        .maybeSingle();

      if (!insertErr && inserted) {
        await sb.from("interactions").insert({
          id: initialInteraction.id,
          student_id: record.id,
          channel: initialInteraction.channel,
          direction: initialInteraction.direction,
          actor_name: initialInteraction.actorName,
          actor_user_id: null,
          summary: initialInteraction.summary,
          content: initialInteraction.content,
          metadata: initialInteraction.metadata,
          created_at: now,
        });
        const mapped = mapDbStudent(inserted);
        store.students.unshift(mapped);
        store.interactions.unshift(initialInteraction);
        return decorateStudent(mapped, store.users, [initialInteraction]);
      }
    } catch {
      // Fall back cleanly to in-memory store if Supabase write fails or tables are unseeded
    }
  }

  store.students.unshift(record);
  store.interactions.unshift(initialInteraction);
  return decorateStudent(record, store.users, store.interactions);
}

export async function updateStudentLead(
  id: string,
  patch: {
    stage?: PipelineStage;
    assignedTo?: string | null;
    counselorNotes?: string;
    intent?: LeadIntent;
    intentScore?: number;
  }
): Promise<StudentMasked | null> {
  const store = getStore();
  const now = new Date().toISOString();

  let nextTeamName: string | undefined;
  if (patch.assignedTo !== undefined && patch.assignedTo !== null) {
    const assignee = store.users.find((u) => u.id === patch.assignedTo);
    if (assignee && assignee.teamName !== "Executive Ops") {
      nextTeamName = assignee.teamName;
    }
  }

  const sb = getSupabaseAdmin();
  if (sb && isSupabaseConfigured()) {
    try {
      const dbPatch: Record<string, unknown> = { updated_at: now };
      if (patch.stage !== undefined) dbPatch.stage = patch.stage;
      if (patch.assignedTo !== undefined) dbPatch.assigned_to = patch.assignedTo;
      if (nextTeamName !== undefined) dbPatch.team_name = nextTeamName;
      if (patch.counselorNotes !== undefined) dbPatch.counselor_notes = patch.counselorNotes;
      if (patch.intent !== undefined) dbPatch.intent = patch.intent;
      if (typeof patch.intentScore === "number") dbPatch.intent_score = patch.intentScore;

      const { data: updatedRow, error } = await sb
        .from("students")
        .update(dbPatch)
        .or(`id.eq.${id},lead_code.eq.${id}`)
        .select("*")
        .maybeSingle();

      if (!error && updatedRow) {
        const mapped = mapDbStudent(updatedRow);
        // Mirror locally if present so fallback stays consistent
        const local = store.students.find((s) => s.id === mapped.id || s.leadCode === mapped.leadCode);
        if (local) Object.assign(local, mapped);
        const { data: iRows } = await sb
          .from("interactions")
          .select("student_id,channel,summary,created_at")
          .eq("student_id", mapped.id)
          .order("created_at", { ascending: false });
        const interactions: Interaction[] = (iRows ?? []).map((r, idx) => ({
          id: `sb-${idx}`,
          studentId: r.student_id,
          channel: r.channel as Channel,
          direction: "inbound",
          actorName: "",
          actorUserId: null,
          summary: r.summary,
          content: "",
          metadata: {},
          createdAt: r.created_at,
        }));
        return decorateStudent(mapped, store.users, interactions);
      }
    } catch {
      // Safe fallback to in-memory store
    }
  }

  const student = store.students.find((s) => s.id === id || s.leadCode === id);
  if (!student) return null;

  if (patch.stage) student.stage = patch.stage;
  if (patch.assignedTo !== undefined) {
    student.assignedTo = patch.assignedTo;
    if (nextTeamName) student.teamName = nextTeamName;
  }
  if (patch.counselorNotes !== undefined) student.counselorNotes = patch.counselorNotes;
  if (patch.intent) student.intent = patch.intent;
  if (typeof patch.intentScore === "number") student.intentScore = patch.intentScore;

  return decorateStudent(student, store.users, store.interactions);
}

export async function appendInteraction(input: {
  studentId: string;
  channel: Channel;
  direction: InteractionDirection;
  actorName: string;
  actorUserId: string | null;
  summary: string;
  content: string;
  metadata?: Record<string, string | number | boolean>;
}): Promise<Interaction | null> {
  const store = getStore();
  const now = new Date().toISOString();
  const boost =
    input.direction === "inbound"
      ? input.channel === "walk_in"
        ? 12
        : input.channel === "video"
        ? 10
        : input.channel === "call"
        ? 8
        : 5
      : 0;

  const sb = getSupabaseAdmin();
  if (sb && isSupabaseConfigured()) {
    try {
      const { data: sRow } = await sb
        .from("students")
        .select("id,intent_score")
        .or(`id.eq.${input.studentId},lead_code.eq.${input.studentId}`)
        .maybeSingle();

      if (sRow) {
        const interactionId = randomUUID();
        const { data: iRow, error: insertErr } = await sb
          .from("interactions")
          .insert({
            id: interactionId,
            student_id: sRow.id,
            channel: input.channel,
            direction: input.direction,
            actor_name: input.actorName,
            actor_user_id: input.actorUserId,
            summary: input.summary,
            content: input.content,
            metadata: input.metadata ?? {},
            created_at: now,
          })
          .select("*")
          .maybeSingle();

        if (!insertErr && iRow) {
          const nextScore = Math.min(99, Number(sRow.intent_score ?? 60) + boost);
          const nextIntent: LeadIntent =
            nextScore >= 80 ? "hot" : nextScore >= 50 ? "warm" : "cold";
          await sb
            .from("students")
            .update({
              last_interaction_at: now,
              updated_at: now,
              ...(boost > 0 ? { intent_score: nextScore, intent: nextIntent } : {}),
            })
            .eq("id", sRow.id);

          const mapped: Interaction = {
            id: String(iRow.id),
            studentId: String(iRow.student_id),
            channel: iRow.channel as Channel,
            direction: iRow.direction as InteractionDirection,
            actorName: String(iRow.actor_name),
            actorUserId: iRow.actor_user_id ? String(iRow.actor_user_id) : null,
            summary: String(iRow.summary),
            content: String(iRow.content),
            metadata: (iRow.metadata as Record<string, string | number | boolean>) ?? {},
            createdAt: String(iRow.created_at),
          };
          store.interactions.unshift(mapped);
          const localStudent = store.students.find((s) => s.id === sRow.id);
          if (localStudent) {
            localStudent.lastInteractionAt = now;
            if (boost > 0) {
              localStudent.intentScore = nextScore;
              localStudent.intent = nextIntent;
            }
          }
          return mapped;
        }
      }
    } catch {
      // Safe fallback to in-memory store
    }
  }

  const student = store.students.find(
    (s) => s.id === input.studentId || s.leadCode === input.studentId
  );
  if (!student) return null;

  const interaction: Interaction = {
    id: randomUUID(),
    studentId: student.id,
    channel: input.channel,
    direction: input.direction,
    actorName: input.actorName,
    actorUserId: input.actorUserId,
    summary: input.summary,
    content: input.content,
    metadata: input.metadata ?? {},
    createdAt: now,
  };

  store.interactions.unshift(interaction);
  student.lastInteractionAt = now;

  if (boost > 0) {
    student.intentScore = Math.min(99, student.intentScore + boost);
    student.intent =
      student.intentScore >= 80 ? "hot" : student.intentScore >= 50 ? "warm" : "cold";
  }

  return interaction;
}

export function appendAuditLog(input: {
  actorUserId: string | null;
  actorEmail: string;
  actorRole: Role;
  action: string;
  resourceType: string;
  resourceId: string | null;
  ipAddress: string;
  deviceTokenPrefix: string;
  outcome: "allowed" | "blocked";
  severity: AuditSeverity;
  details?: Record<string, string | number | boolean>;
}): AuditLog {
  const store = getStore();
  const now = new Date().toISOString();
  const prevHash = store.auditLogs[store.auditLogs.length - 1]?.entryHash ?? "GENESIS";
  const entryHash = computeAuditHash({
    prevHash,
    actorEmail: input.actorEmail,
    action: input.action,
    resourceId: input.resourceId,
    ipAddress: input.ipAddress,
    outcome: input.outcome,
    createdAt: now,
  });

  const entry: AuditLog = {
    id: randomUUID(),
    actorUserId: input.actorUserId,
    actorEmail: input.actorEmail,
    actorRole: input.actorRole,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    ipAddress: input.ipAddress,
    deviceTokenPrefix: input.deviceTokenPrefix,
    outcome: input.outcome,
    severity: input.severity,
    details: input.details ?? {},
    prevHash,
    entryHash,
    createdAt: now,
  };

  store.auditLogs.push(entry);

  // Best-effort fire-and-forget write to Supabase when configured
  const sb = getSupabaseAdmin();
  if (sb && isSupabaseConfigured()) {
    void sb.from("audit_logs").insert({
      actor_user_id: entry.actorUserId,
      actor_email: entry.actorEmail,
      actor_role: entry.actorRole,
      action: entry.action,
      resource_type: entry.resourceType,
      resource_id: entry.resourceId,
      ip_address: entry.ipAddress,
      device_token_prefix: entry.deviceTokenPrefix,
      outcome: entry.outcome,
      severity: entry.severity,
      details: entry.details,
      prev_hash: entry.prevHash,
      entry_hash: entry.entryHash,
      created_at: entry.createdAt,
    });
  }

  return entry;
}

export function listAuditLogs(limit = 120): AuditLog[] {
  return [...getStore().auditLogs]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);
}

export function listDevices(): RegisteredDevice[] {
  return [...getStore().devices].sort(
    (a, b) => new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime()
  );
}

export async function updateDeviceStatus(
  deviceId: string,
  status: DeviceStatus,
  approvedByName: string,
  approvedByUserId?: string | null
): Promise<RegisteredDevice | null> {
  const store = getStore();
  const now = new Date().toISOString();
  const approverId =
    approvedByUserId ??
    store.users.find((u) => u.fullName === approvedByName)?.id ??
    null;

  const sb = getSupabaseAdmin();
  if (sb && isSupabaseConfigured()) {
    try {
      const dbPatch: Record<string, unknown> = {
        status,
        last_seen_at: now,
      };
      if (status === "active" && approverId) {
        dbPatch.approved_by = approverId;
      }

      const { data: dRow, error } = await sb
        .from("registered_devices")
        .update(dbPatch)
        .or(`id.eq.${deviceId},token_prefix.eq.${deviceId}`)
        .select("*")
        .maybeSingle();

      if (!error && dRow) {
        const owner = store.users.find((u) => u.id === dRow.user_id);
        const mapped: RegisteredDevice = {
          id: String(dRow.id),
          userId: String(dRow.user_id),
          userName: owner?.fullName ?? "Admissions Staff",
          userEmail: owner?.email ?? "staff@educrm.in",
          deviceLabel: String(dRow.device_label),
          tokenPrefix: String(dRow.token_prefix),
          tokenHash: String(dRow.device_token_hash),
          officeIpCidr: String(dRow.office_ip_cidr),
          osBrowser: String(dRow.os_browser),
          status: dRow.status as DeviceStatus,
          approvedBy: dRow.approved_by
            ? store.users.find((u) => u.id === dRow.approved_by)?.fullName ?? approvedByName
            : null,
          lastSeenIp: String(dRow.last_seen_ip ?? "10.24.16.0"),
          lastSeenAt: String(dRow.last_seen_at ?? now),
          createdAt: String(dRow.created_at ?? now),
        };
        const local = store.devices.find(
          (d) => d.id === mapped.id || d.tokenPrefix === mapped.tokenPrefix
        );
        if (local) Object.assign(local, mapped);
        return mapped;
      }
    } catch {
      // Safe fallback to in-memory store
    }
  }

  const device = store.devices.find((d) => d.id === deviceId || d.tokenPrefix === deviceId);
  if (!device) return null;
  device.status = status;
  if (status === "active") {
    device.approvedBy = approvedByName;
  }
  device.lastSeenAt = now;
  return device;
}

function mapDbStudent(row: Record<string, unknown>): StudentRecord {
  return {
    id: String(row.id),
    leadCode: String(row.lead_code),
    fullName: String(row.full_name),
    phoneRaw: String(row.phone_raw),
    emailRaw: String(row.email_raw),
    city: String(row.city),
    state: String(row.state),
    programInterest: String(row.program_interest),
    campusPreference: String(row.campus_preference),
    sourceChannel: row.source_channel as Channel,
    stage: row.stage as PipelineStage,
    intent: row.intent as LeadIntent,
    intentScore: Number(row.intent_score ?? 60),
    assignedTo: row.assigned_to ? String(row.assigned_to) : null,
    teamName: String(row.team_name ?? "Admissions Pod A"),
    budgetBand: String(row.budget_band ?? "₹10–14L"),
    examScore: String(row.exam_score ?? "Pending"),
    counselorNotes: String(row.counselor_notes ?? ""),
    dpdpConsentGranted: Boolean(row.dpdp_consent_granted ?? true),
    dpdpConsentTimestamp: String(row.dpdp_consent_timestamp ?? new Date().toISOString()),
    dpdpConsentVersion: String(row.dpdp_consent_version ?? "v2.1-2026"),
    dpdpPurpose: String(row.dpdp_purpose ?? "Higher education admissions counselling"),
    lastInteractionAt: String(row.last_interaction_at ?? new Date().toISOString()),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}
