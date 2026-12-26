"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  KanbanSquare,
  Users,
  ShieldAlert,
  Calculator,
  ShieldCheck,
  ShieldBan,
  Download,
  Sparkles,
  Menu,
  X,
  Lock,
} from "lucide-react";
import { useState } from "react";
import { useApp } from "./app-provider";
import { ChannelSimulatorDrawer } from "./channel-simulator-drawer";
import { ZeroTrustGate } from "./zero-trust-gate";
import { Button } from "./ui/button";
import type { Role } from "@/lib/types";
import { ROLE_META, cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Workspace", icon: LayoutDashboard, adminOnly: false },
  { href: "/pipeline", label: "Pipeline", icon: KanbanSquare, adminOnly: false },
  { href: "/students", label: "Students", icon: Users, adminOnly: false },
  { href: "/security", label: "Security & Sentinel", icon: ShieldAlert, adminOnly: true },
  { href: "/economics", label: "Seat Economics", icon: Calculator, adminOnly: false },
];

export function AppShell({
  children,
  bypassGate = false,
}: {
  children: React.ReactNode;
  bypassGate?: boolean;
}) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const {
    session,
    busy,
    switchRole,
    toggleSecurityMode,
    triggerBulkExport,
    setSimulatorOpen,
  } = useApp();

  const isAllowed = session.accessAllowed;
  const shouldGate = !isAllowed && !bypassGate;
  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || session.user.role === "admin"
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white sticky top-0 h-screen">
        <div className="flex h-16 items-center gap-2.5 px-5 border-b border-slate-200/80">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f2942] text-white shadow-xs">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900">
              EduCRM
            </div>
            <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">
              Zero-Trust Admissions
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
                  active
                    ? "bg-[#0f2942] text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200/80 space-y-2.5">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Data Adapter
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {session.dataSource === "supabase" ? "Supabase" : "Local Seed"}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0f2942] text-[11px] font-semibold text-white">
                {session.user.avatarInitials}
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-900">
                  {session.user.fullName}
                </div>
                <div className="truncate text-[10px] text-slate-500">
                  {session.user.email}
                </div>
              </div>
            </div>
          </div>

          <div className="px-1 text-[10px] text-slate-400 leading-relaxed">
            DPDP Act 2023 • NOVA &apos;26 Case
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Nav */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/35"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="flex h-16 items-center justify-between px-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0f2942] text-white">
                  <Lock className="h-3.5 w-3.5" />
                </div>
                <span className="text-sm font-bold text-slate-900">EduCRM</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="p-3 space-y-1">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium",
                      active
                        ? "bg-[#0f2942] text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Zero-Trust Control Bar */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white/95 backdrop-blur px-4 sm:px-6 py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Visible Demo Security Toggle */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => toggleSecurityMode("registered_office")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer",
                  isAllowed
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                )}
                title="Simulate Registered Office IP (10.24.16.42) + Valid Device Token"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Office Device</span>
                <span className="sm:hidden">Allowed</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => toggleSecurityMode("outside_unregistered")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer",
                  !isAllowed
                    ? "bg-rose-600 text-white shadow-xs"
                    : "text-slate-500 hover:text-rose-700"
                )}
                title="Simulate Outside IP (103.184.92.14) + Unregistered Device"
              >
                <ShieldBan className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Outside IP</span>
                <span className="sm:hidden">Blocked</span>
              </button>
            </div>

            <span className="hidden xl:inline-flex items-center font-mono text-[11px] text-slate-500 bg-slate-100 border border-slate-200 rounded-md px-2 py-1">
              {session.simulatedIp} • {session.deviceTokenPrefix}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Role Switcher */}
            <div className="flex items-center gap-1.5">
              <span className="hidden md:inline text-[11px] font-medium text-slate-500">
                Role:
              </span>
              <select
                aria-label="Switch Role View"
                value={session.user.role}
                disabled={busy}
                onChange={(e) => switchRole(e.target.value as Role)}
                className={cn(
                  "h-8 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30",
                  ROLE_META[session.user.role].badgeClass
                )}
              >
                <option value="counsellor" className="bg-white text-slate-900">
                  Counsellor (Priya)
                </option>
                <option value="team_lead" className="bg-white text-slate-900">
                  Team Lead (Arjun)
                </option>
                <option value="admin" className="bg-white text-slate-900">
                  Manager / Admin (Kavya)
                </option>
              </select>
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={triggerBulkExport}
              className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
              title="Test DPDP Export Guard (returns 403 + logs audit event)"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Bulk Export</span>
            </Button>

            <Button
              size="sm"
              variant="primary"
              disabled={!isAllowed}
              onClick={() => setSimulatorOpen(true, null)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Simulate Event</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {shouldGate ? <ZeroTrustGate /> : children}
        </main>
      </div>

      <ChannelSimulatorDrawer />
    </div>
  );
}
