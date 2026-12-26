"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ShieldAlert, X, Info } from "lucide-react";
import type { DemoSecurityMode, Role, SessionContext } from "@/lib/types";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: "info" | "success" | "error";
}

interface AppContextValue {
  session: SessionContext;
  busy: boolean;
  dataVersion: number;
  simulatorOpen: boolean;
  simulatorStudentId: string | null;
  setSimulatorOpen: (open: boolean, studentId?: string | null) => void;
  refreshData: () => void;
  switchRole: (role: Role) => Promise<void>;
  toggleSecurityMode: (mode: DemoSecurityMode) => Promise<void>;
  triggerBulkExport: () => Promise<void>;
  pushToast: (toast: Omit<ToastItem, "id">) => void;
  lastBlockedAuditHash: string | null;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  initialSession,
  children,
}: {
  initialSession: SessionContext;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [session, setSession] = useState<SessionContext>(initialSession);
  const [busy, setBusy] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);
  const [simulatorOpen, setSimOpen] = useState(false);
  const [simulatorStudentId, setSimStudentId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lastBlockedAuditHash, setLastBlockedAuditHash] = useState<string | null>(null);

  const pushToast = useCallback((toast: Omit<ToastItem, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const refreshData = useCallback(() => {
    setDataVersion((v) => v + 1);
    router.refresh();
  }, [router]);

  const setSimulatorOpen = useCallback(
    (open: boolean, studentId?: string | null) => {
      setSimOpen(open);
      if (studentId !== undefined) setSimStudentId(studentId);
    },
    []
  );

  const switchRole = useCallback(
    async (role: Role) => {
      setBusy(true);
      try {
        const res = await fetch("/api/auth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role }),
        });
        const data = await res.json();
        if (res.ok && data.session) {
          setSession(data.session);
          setDataVersion((v) => v + 1);
          pushToast({
            variant: "info",
            title: `Switched view to ${data.session.user.fullName}`,
            description: `Active role: ${role.replace("_", " ").toUpperCase()}`,
          });
          router.refresh();
        }
      } finally {
        setBusy(false);
      }
    },
    [pushToast, router]
  );

  const toggleSecurityMode = useCallback(
    async (mode: DemoSecurityMode) => {
      setBusy(true);
      try {
        const res = await fetch("/api/security/demo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode }),
        });
        const data = await res.json();
        if (res.ok && data.session) {
          setSession(data.session);
          if (mode === "outside_unregistered") {
            setLastBlockedAuditHash(data.auditLog?.entryHash ?? null);
            pushToast({
              variant: "error",
              title: "Zero-Trust Gate Engaged (403)",
              description: `Blocked outside IP ${data.session.simulatedIp}. Logged as ${data.auditLog?.entryHash ?? "audit entry"}.`,
            });
          } else {
            pushToast({
              variant: "success",
              title: "Registered Office Device Verified",
              description: `${data.session.deviceTokenPrefix} • IP ${data.session.simulatedIp} allowed.`,
            });
          }
          setDataVersion((v) => v + 1);
          router.refresh();
        }
      } finally {
        setBusy(false);
      }
    },
    [pushToast, router]
  );

  const triggerBulkExport = useCallback(async () => {
    try {
      const res = await fetch("/api/export?format=csv_bulk_students", {
        method: "POST",
      });
      const data = await res.json();
      setLastBlockedAuditHash(data.entryHash ?? null);
      pushToast({
        variant: "error",
        title: `Bulk Export Blocked (HTTP ${res.status})`,
        description: `DPDP exfiltration guard triggered • Audit hash ${data.entryHash ?? "logged"}.`,
      });
      setDataVersion((v) => v + 1);
    } catch {
      pushToast({
        variant: "error",
        title: "Bulk Export Blocked",
        description: "Unable to reach export endpoint.",
      });
    }
  }, [pushToast]);

  const value = useMemo<AppContextValue>(
    () => ({
      session,
      busy,
      dataVersion,
      simulatorOpen,
      simulatorStudentId,
      setSimulatorOpen,
      refreshData,
      switchRole,
      toggleSecurityMode,
      triggerBulkExport,
      pushToast,
      lastBlockedAuditHash,
    }),
    [
      session,
      busy,
      dataVersion,
      simulatorOpen,
      simulatorStudentId,
      setSimulatorOpen,
      refreshData,
      switchRole,
      toggleSecurityMode,
      triggerBulkExport,
      pushToast,
      lastBlockedAuditHash,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {/* Crisp floating toast stack */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[80] flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-white p-3.5 shadow-lg transition-all ${
              toast.variant === "error"
                ? "border-rose-200 ring-1 ring-rose-100"
                : toast.variant === "success"
                ? "border-emerald-200 ring-1 ring-emerald-100"
                : "border-slate-200"
            }`}
          >
            {toast.variant === "error" ? (
              <ShieldAlert className="h-4 w-4 text-rose-600 mt-0.5 shrink-0" />
            ) : toast.variant === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
            ) : (
              <Info className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-900">{toast.title}</p>
              {toast.description && (
                <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
