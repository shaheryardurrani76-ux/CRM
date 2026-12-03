"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  Clock,
  Cloud,
  FolderKanban,
  Laptop,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Receipt,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  StickyNote,
  Sun,
  Trash2,
  UserCog,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useCrm } from "./CrmContext";
import { useTheme } from "./ThemeContext";
import { SolvaneLogo } from "./SolvaneLogo";
import { LoginView } from "./LoginView";
import { CommandPalette } from "./CommandPalette";
import { Button, Card, ConfirmDialog, Modal } from "./ui";

const ADMIN_NAV_GROUPS: Array<{
  label: string;
  items: Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}> = [
  {
    label: "Overview",
    items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Sales & Clients",
    items: [
      { href: "/pipeline", label: "Sales Pipeline", icon: Briefcase },
      { href: "/clients", label: "Clients & Accounts", icon: Building2 },
      { href: "/invoices", label: "Invoices & Billing", icon: Receipt },
    ],
  },
  {
    label: "Delivery",
    items: [
      { href: "/projects", label: "Projects", icon: FolderKanban },
      { href: "/tasks", label: "Tasks", icon: ListChecks },
      { href: "/events", label: "Calendar & Events", icon: Calendar },
    ],
  },
  {
    label: "People & HR",
    items: [
      { href: "/team", label: "Team Directory", icon: Users },
      { href: "/hours", label: "Timesheets", icon: Clock },
      { href: "/leaves", label: "Time Off & PTO", icon: CalendarClock },
    ],
  },
  {
    label: "Finance & Ops",
    items: [
      { href: "/finance", label: "Expenses & Capital", icon: Wallet },
      { href: "/assets", label: "Assets & Inventory", icon: Laptop },
      { href: "/notes", label: "Notes & SOPs", icon: StickyNote },
    ],
  },
];

const EMPLOYEE_NAV_GROUPS: Array<{
  label: string;
  items: Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}> = [
  {
    label: "My Workspace",
    items: [
      { href: "/", label: "My Dashboard", icon: LayoutDashboard },
      { href: "/tasks", label: "My Tasks", icon: ListChecks },
      { href: "/hours", label: "Timesheets", icon: Clock },
      { href: "/leaves", label: "Time Off & PTO", icon: CalendarClock },
      { href: "/profile", label: "My Profile", icon: UserCog },
    ],
  },
  {
    label: "Organization",
    items: [
      { href: "/events", label: "Calendar & Events", icon: Calendar },
      { href: "/team", label: "Team Directory", icon: Users },
    ],
  },
];

const ADMIN_ONLY_ROUTES = [
  "/pipeline",
  "/projects",
  "/clients",
  "/invoices",
  "/finance",
  "/assets",
  "/notes",
];

const ROUTE_META: Record<
  string,
  {
    admin: { title: string; subtitle: string };
    employee?: { title: string; subtitle: string };
  }
> = {
  "/": {
    admin: {
      title: "Executive Dashboard",
      subtitle: "Pipeline velocity, revenue, project health, and team capacity.",
    },
    employee: {
      title: "My Workspace",
      subtitle: "Assigned deliverables, leave balances, schedule, and logged hours.",
    },
  },
  "/pipeline": {
    admin: {
      title: "Sales Pipeline",
      subtitle: "Manage opportunities from lead capture through closed-won delivery.",
    },
  },
  "/clients": {
    admin: {
      title: "Clients & Accounts",
      subtitle: "Account directory, stakeholders, communication logs, and billing history.",
    },
  },
  "/invoices": {
    admin: {
      title: "Invoices & Billing",
      subtitle: "Itemized client billing, receivables, and payment tracking.",
    },
  },
  "/projects": {
    admin: {
      title: "Projects",
      subtitle: "Active engagements, delivery health, milestones, and hour burn.",
    },
  },
  "/tasks": {
    admin: {
      title: "Tasks",
      subtitle: "Assign, prioritize, and track deliverables across active projects.",
    },
    employee: {
      title: "My Tasks",
      subtitle: "Deliverables assigned to you across active engagements.",
    },
  },
  "/events": {
    admin: {
      title: "Calendar & Events",
      subtitle: "Client meetings, launches, deadlines, and team milestones.",
    },
    employee: {
      title: "Calendar & Events",
      subtitle: "Company milestones, meetings, and scheduled deadlines.",
    },
  },
  "/team": {
    admin: {
      title: "Team Directory",
      subtitle: "Manage roles, compensation, leave quotas, and portal credentials.",
    },
    employee: {
      title: "Team Directory",
      subtitle: "Roles, departments, and real-time team availability.",
    },
  },
  "/hours": {
    admin: {
      title: "Timesheets",
      subtitle: "Review and approve daily time entries and billable utilization.",
    },
    employee: {
      title: "Timesheets",
      subtitle: "Log daily shifts and allocate billable hours to projects.",
    },
  },
  "/leaves": {
    admin: {
      title: "Time Off & PTO",
      subtitle: "Manage leave balances and review pending time-off requests.",
    },
    employee: {
      title: "Time Off & PTO",
      subtitle: "View available leave balances and submit time-off requests.",
    },
  },
  "/profile": {
    admin: {
      title: "My Profile",
      subtitle: "Update your personal details, availability, and security settings.",
    },
    employee: {
      title: "My Profile",
      subtitle: "Update your contact details, emergency contact, bio, and skills.",
    },
  },
  "/finance": {
    admin: {
      title: "Expenses & Capital",
      subtitle: "Track operating expenses, recurring spend, and capital reserves.",
    },
  },
  "/assets": {
    admin: {
      title: "Assets & Inventory",
      subtitle: "Track company hardware, office furniture, and shared resources.",
    },
  },
  "/notes": {
    admin: {
      title: "Notes & SOPs",
      subtitle: "Pinned executive decisions, legal notes, and operational SOPs.",
    },
  },
};

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const { theme, toggleTheme } = useTheme();
  const {
    user,
    authReady,
    accessDenied,
    currentEmployee,
    isAdmin,
    store,
    syncMode,
    syncError,
    loading,
    searchQuery,
    setSearchQuery,
    refresh,
    logout,
    purgeWorkspace,
    seedDemoData,
  } = useCrm();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [confirmPurgeOpen, setConfirmPurgeOpen] = useState(false);
  const [purging, setPurging] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-xs tracking-wide text-[var(--text-secondary)]">
        Loading workspace...
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  if (accessDenied) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4">
        <Card className="max-w-md p-9 text-center">
          <ShieldAlert className="mx-auto h-9 w-9 text-rose-500" />
          <h2 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
            Account Not Provisioned
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            The email <strong>{user.email}</strong> has not been added to the workspace
            directory. Contact your workspace administrator to provision your account.
          </p>
          <Button variant="primary" className="mt-6 w-full" onClick={logout}>
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </Card>
      </div>
    );
  }

  const navGroups = isAdmin ? ADMIN_NAV_GROUPS : EMPLOYEE_NAV_GROUPS;
  const routeEntry = ROUTE_META[pathname] ?? ROUTE_META["/"];
  const meta = isAdmin
    ? routeEntry.admin
    : routeEntry.employee ?? routeEntry.admin;

  const isRestricted = !isAdmin && ADMIN_ONLY_ROUTES.includes(pathname);
  const pendingLeavesCount =
    store?.leaves.filter((l) => l.status === "Pending").length ?? 0;
  const myOpenTasksCount = currentEmployee
    ? (store?.tasks.filter(
        (t) => t.assignee_id === currentEmployee.id && t.status !== "Done"
      ).length ?? 0)
    : 0;

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Minimalist Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex h-screen w-64 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] transition-transform lg:sticky lg:top-0 lg:shrink-0 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-6 py-5">
          <Link href="/" className="flex items-center gap-3.5">
            <SolvaneLogo size={36} />
            <div>
              <p className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
                Solvane CRM
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {isAdmin ? "Admin Workspace" : "Team Portal"}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  const badgeCount =
                    isAdmin && item.href === "/leaves"
                      ? pendingLeavesCount
                      : !isAdmin && item.href === "/tasks"
                      ? myOpenTasksCount
                      : 0;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium transition-all ${
                        active
                          ? "bg-[var(--invert-bg)] text-[var(--invert-text)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-4 w-4 shrink-0" />
                        {item.label}
                      </span>
                      {badgeCount > 0 && (
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] tabular-nums ${
                            active
                              ? "bg-[#4f46e5] text-white"
                              : "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User Profile & Footer */}
        <div className="shrink-0 border-t border-[var(--border-subtle)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2.5">
            <Link href="/profile" className="min-w-0 flex-1 hover:opacity-80">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {currentEmployee?.name || user.displayName || "Team Member"}
                </p>
                <span className="rounded bg-[#4f46e5]/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#4f46e5]">
                  {isAdmin ? "Admin" : "Member"}
                </span>
              </div>
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                {user.email}
              </p>
            </Link>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-rose-500 cursor-pointer shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center justify-between px-1 text-[11px] text-[var(--text-muted)]">
            <span>Solvane Workspace</span>
            <span className="font-mono text-[10px] text-[#4f46e5]">v2.0</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 px-6 py-4 backdrop-blur-md lg:px-10">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-xl border border-[var(--border-subtle)] p-2 text-[var(--text-primary)] hover:bg-[var(--bg-hover)] lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  {meta.title}
                </h1>
                <p className="hidden text-xs text-[var(--text-secondary)] sm:block">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {pathname !== "/" && pathname !== "/profile" && !isRestricted ? (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter view..."
                    className="h-9 w-36 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#4f46e5] focus:outline-none sm:w-48"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2 top-2.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ) : null}

              {/* Global Command Search */}
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                title="Global search (Ctrl+K)"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Quick Jump</span>
                <kbd className="hidden rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)] sm:inline">
                  ⌘K
                </kbd>
              </button>

              {/* Light / Dark Mode Switch */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle Light/Dark Mode"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
              >
                {theme === "dark" ? (
                  <>
                    <Sun className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Dark</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSyncModalOpen(true)}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    syncMode === "firebase-live" ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
                <Cloud className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                <span className="hidden md:inline">
                  {syncMode === "firebase-live" ? "Synced" : "Offline Cache"}
                </span>
              </button>

              <button
                type="button"
                onClick={refresh}
                title="Refresh workspace"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-6 py-8 lg:px-10 lg:py-9">
          <div className="mx-auto max-w-[1440px]">
            {!store ? (
              <div className="flex h-72 items-center justify-center text-xs tracking-wide text-[var(--text-secondary)]">
                Connecting to workspace...
              </div>
            ) : isRestricted ? (
              <Card className="mx-auto max-w-md p-10 text-center">
                <ShieldAlert className="mx-auto h-8 w-8 text-[#4f46e5]" />
                <h2 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
                  Admin Access Required
                </h2>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                  This module is restricted to workspace administrators.
                </p>
                <Link
                  href="/"
                  className="mt-5 inline-flex items-center justify-center rounded-xl bg-[var(--invert-bg)] px-4 py-2.5 text-xs font-medium text-[var(--invert-text)]"
                >
                  Return to My Workspace
                </Link>
              </Card>
            ) : (
              children
            )}
          </div>
        </main>
      </div>

      {/* Global Command Palette */}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      {/* Workspace Sync & Demo Data Modal */}
      <Modal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        title="Workspace Sync & Demo Controls"
        subtitle="Manage cloud synchronization and presentation sample data"
      >
        <div className="space-y-4 text-xs text-[var(--text-secondary)]">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-1.5">
            <p>
              Connection Status:{" "}
              <strong className="text-[var(--text-primary)]">
                {syncMode === "firebase-live"
                  ? "Live Cloud Sync Active"
                  : "Local Browser Cache Mode"}
              </strong>
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              All clients, deals, projects, invoices, and team records sync automatically.
            </p>
          </div>

          {syncError && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-500">
              Sync note: <span className="font-mono">{syncError}</span>
            </div>
          )}

          {isAdmin && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-3">
              <div>
                <p className="font-semibold text-[var(--text-primary)]">
                  Client Pitch / Demo Mode
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  Populate realistic B2B clients, deals, projects, and invoices for live
                  walkthroughs without modifying team logins.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true);
                  await seedDemoData();
                  setSeeding(false);
                  setSyncModalOpen(false);
                }}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#4f46e5]" />
                {seeding ? "Loading Sample Data..." : "Load Sample B2B Demo Data"}
              </Button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4">
            {isAdmin ? (
              <Button
                variant="danger"
                size="sm"
                disabled={purging}
                onClick={() => setConfirmPurgeOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Reset All Workspace Data
              </Button>
            ) : (
              <span />
            )}
            <Button
              variant="indigo"
              size="sm"
              onClick={async () => {
                await refresh();
                setSyncModalOpen(false);
              }}
            >
              Sync Now
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmPurgeOpen}
        onClose={() => setConfirmPurgeOpen(false)}
        title="Reset Workspace Data?"
        message="This will permanently remove all clients, deals, projects, tasks, invoices, expenses, and logs from the workspace. This action cannot be undone."
        confirmLabel="Yes, Reset Workspace"
        loading={purging}
        onConfirm={async () => {
          setPurging(true);
          await purgeWorkspace();
          setPurging(false);
          setSyncModalOpen(false);
        }}
      />
    </div>
  );
}
