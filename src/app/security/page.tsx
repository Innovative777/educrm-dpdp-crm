import Link from "next/link";
import { Lock } from "lucide-react";
import { SecurityDashboard } from "@/components/security-dashboard";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { appendAuditLog } from "@/lib/data/repository";
import { getSessionFromCookies, isAdminRole } from "@/lib/security/session";

export const dynamic = "force-dynamic";

export default async function SecurityPage() {
  const session = await getSessionFromCookies();

  // Defense-in-depth fail-closed check (proxy.ts also enforces HTTP 403)
  if (!isAdminRole(session.user.role)) {
    const entry = appendAuditLog({
      actorUserId: session.user.id,
      actorEmail: session.user.email,
      actorRole: session.user.role,
      action: "UNAUTHORIZED_ADMIN_ACCESS",
      resourceType: "admin_page",
      resourceId: "/security",
      ipAddress: session.simulatedIp,
      deviceTokenPrefix: session.deviceTokenPrefix,
      outcome: "blocked",
      severity: "critical",
      details: { reason: "Server component denied non-admin access to /security" },
    });

    return (
      <AppShell>
        <Card className="mx-auto max-w-lg p-8 text-center border-rose-200 bg-rose-50/40">
          <Lock className="h-8 w-8 text-rose-600 mx-auto" />
          <h1 className="mt-3 text-lg font-semibold text-slate-900">
            HTTP 403 Forbidden — Admin Isolation
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Only <strong>Manager / Admin</strong> may view Security &amp; Sentinel. This blocked attempt has been logged (<code className="font-mono text-xs">{entry.entryHash}</code>).
          </p>
          <div className="mt-5">
            <Button variant="default" size="sm" asChild>
              <Link href="/">Return to Workspace</Link>
            </Button>
          </div>
        </Card>
      </AppShell>
    );
  }

  return <SecurityDashboard />;
}
