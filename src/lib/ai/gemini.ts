import type {
  AuditLog,
  Interaction,
  LeadIntent,
  SecurityAlert,
  SentinelReport,
  StudentMasked,
  ThreadBrief,
} from "../types";
import { getISTHour } from "../utils";

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

async function callGeminiJson<T>(prompt: string): Promise<T | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.25,
          responseMimeType: "application/json",
        },
      }),
    });
    clearTimeout(timeout);
    if (!response.ok) return null;
    const data = await response.json();
    const text: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function buildFallbackBrief(
  student: StudentMasked,
  interactions: Interaction[]
): ThreadBrief {
  const channels = Array.from(new Set(interactions.map((i) => i.channel.replace("_", " "))));
  const inboundCount = interactions.filter((i) => i.direction === "inbound").length;
  const latest = interactions[0];

  const intent: LeadIntent =
    student.intentScore >= 80 ? "hot" : student.intentScore >= 50 ? "warm" : "cold";

  const nextBestAction =
    student.stage === "enrolled"
      ? "Dispatch orientation schedule and assign student buddy mentor."
      : student.stage === "application"
      ? "Trigger masked WhatsApp reminder with scholarship letter and seat-lock NEFT deadline."
      : intent === "hot"
      ? "Schedule a 15-minute faculty/alumni video Q&A within the next 24 hours."
      : intent === "warm"
      ? "Send program comparison PDF + hostel fee sheet over WhatsApp, then follow up via masked call."
      : "Re-engage with a low-friction scholarship eligibility SMS and WhatsApp brochure link.";

  const bullet1 = `${student.fullName} (${student.city}) is targeting ${student.programInterest} (${student.campusPreference}) with ${student.examScore} and budget ${student.budgetBand}.`;
  const bullet2 = `Engaged across ${channels.length || 1} channel${channels.length === 1 ? "" : "s"} (${channels.slice(0, 4).join(", ") || student.sourceChannel}) with ${inboundCount} inbound signal${inboundCount === 1 ? "" : "s"} recorded.`;
  const bullet3 = latest
    ? `Latest touchpoint (${latest.channel.replace("_", " ")}): ${latest.summary}. ${student.counselorNotes}`
    : student.counselorNotes || "No interactions recorded yet; initiate first masked outreach.";

  const rationale =
    intent === "hot"
      ? `High multi-channel momentum (${interactions.length} events) and strong admission readiness at stage "${student.stage.replace("_", " ")}".`
      : intent === "warm"
      ? `Active evaluation signals across ${channels.length || 1} channel(s); needs targeted proof points to accelerate application.`
      : `Low recent inbound engagement; automate polite nudge before reallocating lead.`;

  return {
    studentId: student.id,
    bullets: [bullet1, bullet2, bullet3],
    intent,
    intentScore: student.intentScore,
    rationale,
    nextBestAction,
    engine: "fallback",
    generatedAt: new Date().toISOString(),
  };
}

export async function generateThreadBrief(
  student: StudentMasked,
  interactions: Interaction[]
): Promise<ThreadBrief> {
  const compactTimeline = interactions.slice(0, 12).map((i) => ({
    channel: i.channel,
    direction: i.direction,
    summary: i.summary,
    content: i.content.slice(0, 220),
    createdAt: i.createdAt,
  }));

  const prompt = [
    "You are EduCRM's admissions intelligence assistant for Indian higher education.",
    "Never ask for or output raw phone numbers or emails.",
    "Analyze the masked student record and timeline below and return STRICT JSON matching:",
    '{ "bullets": ["bullet 1", "bullet 2", "bullet 3"], "intent": "hot" | "warm" | "cold", "intentScore": 0-100, "rationale": "short sentence", "nextBestAction": "specific actionable step" }',
    `Student: ${JSON.stringify({
      leadCode: student.leadCode,
      name: student.fullName,
      city: student.city,
      program: student.programInterest,
      campus: student.campusPreference,
      stage: student.stage,
      examScore: student.examScore,
      budgetBand: student.budgetBand,
      notes: student.counselorNotes,
    })}`,
    `Timeline: ${JSON.stringify(compactTimeline)}`,
  ].join("\n");

  const aiResult = await callGeminiJson<{
    bullets: string[];
    intent: LeadIntent;
    intentScore: number;
    rationale: string;
    nextBestAction: string;
  }>(prompt);

  if (
    aiResult &&
    Array.isArray(aiResult.bullets) &&
    aiResult.bullets.length >= 3 &&
    ["hot", "warm", "cold"].includes(aiResult.intent)
  ) {
    return {
      studentId: student.id,
      bullets: [
        String(aiResult.bullets[0]),
        String(aiResult.bullets[1]),
        String(aiResult.bullets[2]),
      ],
      intent: aiResult.intent,
      intentScore: Math.max(0, Math.min(100, Math.round(Number(aiResult.intentScore) || student.intentScore))),
      rationale: String(aiResult.rationale || ""),
      nextBestAction: String(aiResult.nextBestAction || ""),
      engine: "gemini",
      generatedAt: new Date().toISOString(),
    };
  }

  return buildFallbackBrief(student, interactions);
}

function buildDeterministicSentinel(logs: AuditLog[]): SentinelReport {
  const alerts: SecurityAlert[] = [];
  const oneHourAgo = Date.now() - 3_600_000;

  const blockedEvents = logs.filter((l) => l.outcome === "blocked");
  const blockedExports = logs.filter((l) => l.action === "BLOCKED_EXPORT");
  const offHoursViews = logs.filter((l) => {
    const hr = getISTHour(l.createdAt);
    return l.action === "PROFILE_VIEW" && (hr >= 22 || hr < 6);
  });
  const recentViews = logs.filter(
    (l) => l.action === "PROFILE_VIEW" && new Date(l.createdAt).getTime() >= oneHourAgo
  );

  // Rule 1: Repeated blocked bulk exports
  const exportsByUser = new Map<string, AuditLog[]>();
  for (const e of blockedExports) {
    exportsByUser.set(e.actorEmail, [...(exportsByUser.get(e.actorEmail) ?? []), e]);
  }
  for (const [email, items] of exportsByUser.entries()) {
    alerts.push({
      id: `alert-export-${email}`,
      title:
        items.length >= 2
          ? "Repeated Blocked Bulk Export Attempts"
          : "Blocked Bulk Export Attempt",
      severity: items.length >= 2 ? "high" : "medium",
      category: "bulk_export",
      actorEmail: email,
      evidence: `${items.length} bulk export request(s) denied with HTTP 403 (${items[0]?.ipAddress ?? "unknown IP"}).`,
      recommendation: "Suspend export privileges review, audit manager sign-off, and inspect pending device tokens.",
      count: items.length,
      detectedAt: items[0]?.createdAt ?? new Date().toISOString(),
    });
  }

  // Rule 2: Rapid profile view bursts (>= 4 views within 1 hour)
  const viewsByUser = new Map<string, AuditLog[]>();
  for (const v of recentViews) {
    viewsByUser.set(v.actorEmail, [...(viewsByUser.get(v.actorEmail) ?? []), v]);
  }
  for (const [email, items] of viewsByUser.entries()) {
    if (items.length >= 4) {
      alerts.push({
        id: `alert-burst-${email}`,
        title: "Rapid Profile View Velocity Detected",
        severity: items.length >= 6 ? "high" : "medium",
        category: "rapid_profile_views",
        actorEmail: email,
        evidence: `${items.length} student profiles viewed within the last 60 minutes (possible manual scraping).`,
        recommendation: "Require step-up verification or throttle profile lookup quota for this session.",
        count: items.length,
        detectedAt: items[0]?.createdAt ?? new Date().toISOString(),
      });
    }
  }

  // Rule 3: Off-hours access (22:00 - 06:00 IST)
  const offHoursByUser = new Map<string, AuditLog[]>();
  for (const o of offHoursViews) {
    offHoursByUser.set(o.actorEmail, [...(offHoursByUser.get(o.actorEmail) ?? []), o]);
  }
  for (const [email, items] of offHoursByUser.entries()) {
    alerts.push({
      id: `alert-offhours-${email}`,
      title: "Off-Hours Student Data Access (IST)",
      severity: "medium",
      category: "off_hours_access",
      actorEmail: email,
      evidence: `${items.length} profile view(s) recorded between 22:00 and 06:00 IST outside standard office shift.`,
      recommendation: "Confirm authorized late-shift counselling schedule with Team Lead.",
      count: items.length,
      detectedAt: items[0]?.createdAt ?? new Date().toISOString(),
    });
  }

  // Rule 4: Untrusted IP / unregistered device blocks
  const untrustedBlocks = logs.filter((l) => l.action === "BLOCKED_ACCESS");
  if (untrustedBlocks.length > 0) {
    const first = untrustedBlocks[0];
    alerts.push({
      id: `alert-untrusted-${first.actorEmail}`,
      title: "Outside IP / Unregistered Device Denials",
      severity: "high",
      category: "untrusted_ip_device",
      actorEmail: first.actorEmail,
      evidence: `${untrustedBlocks.length} request(s) blocked at Zero-Trust gate from untrusted IP ${first.ipAddress}.`,
      recommendation: "Keep pending device token unapproved until physical asset verification finishes.",
      count: untrustedBlocks.length,
      detectedAt: first.createdAt,
    });
  }

  // Rule 5: Unauthorized admin or cross-scope student probes
  const privilegeProbes = logs.filter(
    (l) =>
      l.action === "UNAUTHORIZED_ADMIN_ACCESS" ||
      l.action === "UNAUTHORIZED_STUDENT_ACCESS"
  );
  if (privilegeProbes.length > 0) {
    const first = privilegeProbes[0];
    const adminProbes = privilegeProbes.filter(
      (l) => l.action === "UNAUTHORIZED_ADMIN_ACCESS"
    ).length;
    alerts.push({
      id: `alert-rbac-${first.actorEmail}`,
      title:
        adminProbes > 0
          ? "Unauthorized Admin Dashboard / API Probe"
          : "Cross-Scope Student Record Access Attempt",
      severity: adminProbes > 0 ? "high" : "medium",
      category: "untrusted_ip_device",
      actorEmail: first.actorEmail,
      evidence: `${privilegeProbes.length} fail-closed RBAC denial(s) (${adminProbes} admin, ${privilegeProbes.length - adminProbes} cross-scope student).`,
      recommendation: "Verify role assignment and remind staff of DPDP least-privilege access boundaries.",
      count: privilegeProbes.length,
      detectedAt: first.createdAt,
    });
  }

  alerts.sort((a, b) => {
    const order = { high: 3, medium: 2, low: 1 };
    return order[b.severity] - order[a.severity];
  });

  const rawRisk =
    blockedExports.length * 18 +
    untrustedBlocks.length * 12 +
    offHoursViews.length * 8 +
    (alerts.some((a) => a.category === "rapid_profile_views") ? 22 : 0);
  const overallRiskScore = Math.min(96, Math.max(8, rawRisk));
  const riskLevel =
    overallRiskScore >= 70 ? "critical" : overallRiskScore >= 35 ? "elevated" : "low";

  const summary =
    alerts.length === 0
      ? "Zero anomalous access bursts, off-hours reads, or blocked export attempts detected."
      : `Detected ${alerts.length} DPDP risk signal(s) led by ${alerts[0].title.toLowerCase()} for ${alerts[0].actorEmail}. All unauthorized actions were blocked and hash-logged.`;

  return {
    overallRiskScore,
    riskLevel,
    summary,
    alerts,
    stats: {
      totalLogs: logs.length,
      blockedEvents: blockedEvents.length,
      blockedExports: blockedExports.length,
      offHoursViews: offHoursViews.length,
      profileViewsLastHour: recentViews.length,
    },
    engine: "fallback",
    analyzedAt: new Date().toISOString(),
  };
}

export async function runInsiderThreatSentinel(logs: AuditLog[]): Promise<SentinelReport> {
  const baseline = buildDeterministicSentinel(logs);
  if (!process.env.GEMINI_API_KEY) {
    return baseline;
  }

  const prompt = [
    "You are EduCRM's DPDP Insider-Threat Sentinel.",
    "Review the computed security metrics and alerts from immutable audit_logs.",
    "Return STRICT JSON matching:",
    '{ "summary": "concise 1-2 sentence executive risk summary", "overallRiskScore": 0-100, "riskLevel": "low" | "elevated" | "critical" }',
    `Stats: ${JSON.stringify(baseline.stats)}`,
    `Alerts: ${JSON.stringify(baseline.alerts)}`,
  ].join("\n");

  const aiResult = await callGeminiJson<{
    summary: string;
    overallRiskScore: number;
    riskLevel: "low" | "elevated" | "critical";
  }>(prompt);

  if (aiResult && aiResult.summary) {
    return {
      ...baseline,
      summary: String(aiResult.summary),
      overallRiskScore: Math.max(
        0,
        Math.min(100, Math.round(Number(aiResult.overallRiskScore) || baseline.overallRiskScore))
      ),
      riskLevel: ["low", "elevated", "critical"].includes(aiResult.riskLevel)
        ? aiResult.riskLevel
        : baseline.riskLevel,
      engine: "gemini",
      analyzedAt: new Date().toISOString(),
    };
  }

  return baseline;
}
