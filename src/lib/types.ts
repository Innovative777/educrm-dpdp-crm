export type Role = "counsellor" | "team_lead" | "admin";

export type DeviceStatus = "active" | "pending" | "revoked";

export type PipelineStage =
  | "new_lead"
  | "contacted"
  | "counselling_done"
  | "application"
  | "enrolled";

export type Channel =
  | "call"
  | "whatsapp"
  | "sms"
  | "email"
  | "web_chat"
  | "video"
  | "walk_in";

export type InteractionDirection = "inbound" | "outbound";

export type LeadIntent = "hot" | "warm" | "cold";

export type AuditSeverity = "info" | "warning" | "critical";

export type DemoSecurityMode = "registered_office" | "outside_unregistered";

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  teamName: string;
  campus: string;
  avatarInitials: string;
}

export type AssignableCounsellor = Pick<
  UserProfile,
  "id" | "fullName" | "teamName" | "campus" | "role"
>;

export interface RegisteredDevice {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  deviceLabel: string;
  tokenPrefix: string;
  tokenHash: string;
  officeIpCidr: string;
  osBrowser: string;
  status: DeviceStatus;
  approvedBy: string | null;
  lastSeenIp: string;
  lastSeenAt: string;
  createdAt: string;
}

/** Server-only student record containing raw PII. NEVER return directly to client. */
export interface StudentRecord {
  id: string;
  leadCode: string;
  fullName: string;
  phoneRaw: string;
  emailRaw: string;
  city: string;
  state: string;
  programInterest: string;
  campusPreference: string;
  sourceChannel: Channel;
  stage: PipelineStage;
  intent: LeadIntent;
  intentScore: number;
  assignedTo: string | null;
  teamName: string;
  budgetBand: string;
  examScore: string;
  counselorNotes: string;
  dpdpConsentGranted: boolean;
  dpdpConsentTimestamp: string;
  dpdpConsentVersion: string;
  dpdpPurpose: string;
  lastInteractionAt: string;
  createdAt: string;
}

/** Client-safe masked student DTO. Raw phone/email fields are physically absent. */
export interface StudentMasked {
  id: string;
  leadCode: string;
  fullName: string;
  phoneMasked: string;
  emailMasked: string;
  city: string;
  state: string;
  programInterest: string;
  campusPreference: string;
  sourceChannel: Channel;
  stage: PipelineStage;
  intent: LeadIntent;
  intentScore: number;
  assignedTo: string | null;
  assignedToName: string;
  teamName: string;
  budgetBand: string;
  examScore: string;
  counselorNotes: string;
  dpdpConsentGranted: boolean;
  dpdpConsentTimestamp: string;
  dpdpConsentVersion: string;
  dpdpPurpose: string;
  lastInteractionAt: string;
  createdAt: string;
  interactionCount: number;
  lastChannel: Channel;
  lastSummary: string;
}

export interface Interaction {
  id: string;
  studentId: string;
  studentName?: string;
  leadCode?: string;
  channel: Channel;
  direction: InteractionDirection;
  actorName: string;
  actorUserId: string | null;
  summary: string;
  content: string;
  metadata: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface AuditLog {
  id: string;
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
  details: Record<string, string | number | boolean>;
  prevHash: string;
  entryHash: string;
  createdAt: string;
}

export interface ThreadBrief {
  studentId: string;
  bullets: [string, string, string];
  intent: LeadIntent;
  intentScore: number;
  rationale: string;
  nextBestAction: string;
  engine: "gemini" | "fallback";
  generatedAt: string;
}

export interface SecurityAlert {
  id: string;
  title: string;
  severity: "high" | "medium" | "low";
  category: "bulk_export" | "off_hours_access" | "rapid_profile_views" | "untrusted_ip_device";
  actorEmail: string;
  evidence: string;
  recommendation: string;
  count: number;
  detectedAt: string;
}

export interface SentinelReport {
  overallRiskScore: number;
  riskLevel: "low" | "elevated" | "critical";
  summary: string;
  alerts: SecurityAlert[];
  stats: {
    totalLogs: number;
    blockedEvents: number;
    blockedExports: number;
    offHoursViews: number;
    profileViewsLastHour: number;
  };
  engine: "gemini" | "fallback";
  analyzedAt: string;
}

export interface SessionContext {
  user: UserProfile;
  securityMode: DemoSecurityMode;
  simulatedIp: string;
  deviceTokenPrefix: string;
  deviceLabel: string;
  accessAllowed: boolean;
  blockReason: string | null;
  dataSource: "supabase" | "memory";
}
