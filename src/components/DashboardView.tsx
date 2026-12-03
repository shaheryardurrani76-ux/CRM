"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity as ActivityIcon,
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  Calendar,
  CalendarClock,
  Check,
  DollarSign,
  FolderKanban,
  Layers,
  Receipt,
  Sparkles,
  StickyNote,
  Wallet,
  X,
} from "lucide-react";
import { Badge, Button, Card } from "./ui";
import { formatMoney, formatRelativeTime, formatShortDate } from "@/lib/format";
import { useCrm } from "./CrmContext";

export function DashboardView() {
  const { dashboard, reviewLeave, seedDemoData } = useCrm();
  const [seeding, setSeeding] = useState(false);

  if (!dashboard) {
    return (
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="h-36 animate-pulse" />
        ))}
      </div>
    );
  }

  const { kpis } = dashboard;
  const maxStageUsd = Math.max(...dashboard.pipelineByStage.map((s) => s.usdValue), 1);
  const isFreshWorkspace =
    kpis.activeClients === 0 &&
    kpis.prospectsCount === 0 &&
    kpis.openDealsCount === 0 &&
    kpis.activeProjectsCount === 0;

  return (
    <div className="space-y-8">
      {/* Executive Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-7 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="inline-block h-2 w-2 rounded-full bg-[#4f46e5]" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4f46e5]">
              Solvane CRM • Executive Overview
            </span>
          </div>
          <p className="text-sm text-[var(--text-secondary)]">
            <span className="font-medium text-[var(--text-primary)]">
              {kpis.activeProjectsCount} active project(s)
            </span>{" "}
            • {kpis.openDealsCount} open deal(s) • {kpis.activeClients} active client(s) •{" "}
            {kpis.employeesCount} team member(s)
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {isFreshWorkspace && (
            <Button
              variant="secondary"
              size="sm"
              disabled={seeding}
              onClick={async () => {
                setSeeding(true);
                await seedDemoData();
                setSeeding(false);
              }}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#4f46e5]" />
              {seeding ? "Loading..." : "Load Sample Demo Data"}
            </Button>
          )}
          <Link
            href="/clients"
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            Clients
          </Link>
          <Link
            href="/invoices"
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            Invoices
          </Link>
          <Link
            href="/pipeline"
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--invert-bg)] px-4 py-2.5 text-xs font-medium text-[var(--invert-text)] hover:opacity-90"
          >
            Sales Pipeline
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* 4 Clean Executive KPIs */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-7">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Open Sales Pipeline</span>
            <Briefcase className="h-4 w-4 text-[#4f46e5]" />
          </div>
          <div className="mt-4">
            <span className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
              {formatMoney(kpis.openPipelineUsd, "USD")}
            </span>
          </div>
          <p className="mt-3 text-xs text-[var(--text-muted)] tabular-nums">
            <span className="font-medium text-[var(--text-primary)]">
              {formatMoney(kpis.weightedPipelineUsd, "USD")}
            </span>{" "}
            weighted • {kpis.winRate}% win rate
          </p>
        </Card>

        <Card className="p-7">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Revenue Collected</span>
            <DollarSign className="h-4 w-4 text-[#4f46e5]" />
          </div>
          <div className="mt-4">
            <span className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
              {formatMoney(kpis.collectedUsd, "USD")}
            </span>
          </div>
          <p className="mt-3 text-xs text-[var(--text-muted)] tabular-nums">
            <span className="font-medium text-amber-500">
              {formatMoney(kpis.outstandingUsd, "USD")}
            </span>{" "}
            outstanding
            {kpis.overdueInvoicesCount > 0 && (
              <span className="ml-1.5 text-rose-500 font-medium">
                ({kpis.overdueInvoicesCount} overdue)
              </span>
            )}
          </p>
        </Card>

        <Card className="p-7">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Operating Expenses</span>
            <Wallet className="h-4 w-4 text-[#4f46e5]" />
          </div>
          <div className="mt-4">
            <span className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
              {formatMoney(kpis.totalExpensesUsd, "USD")}
            </span>
          </div>
          <p className="mt-3 text-xs text-[var(--text-muted)] tabular-nums">
            <span className="font-medium text-emerald-500">
              {formatMoney(kpis.netCashflowUsd, "USD")}
            </span>{" "}
            net cash position
          </p>
        </Card>

        <Card className="p-7">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Active Projects &amp; Utilization</span>
            <FolderKanban className="h-4 w-4 text-[#4f46e5]" />
          </div>
          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
              {kpis.activeProjectsCount}
            </span>
            {kpis.atRiskProjectsCount > 0 ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-500">
                <AlertTriangle className="h-3.5 w-3.5" />
                {kpis.atRiskProjectsCount} at risk
              </span>
            ) : (
              <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums">
                {kpis.totalHoursLogged}h ({kpis.billableRatio}% billable)
              </span>
            )}
          </div>
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            {kpis.activeClients} active • {kpis.prospectsCount} prospect(s)
          </p>
        </Card>
      </div>

      {/* Pipeline Distribution + Service Line Mix + Upcoming Events */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-7 lg:col-span-2 space-y-7">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                  Sales Pipeline Funnel
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Normalized USD across active and won stages
                </p>
              </div>
              <Link
                href="/pipeline"
                className="text-xs font-medium text-[#4f46e5] hover:underline"
              >
                Open Board →
              </Link>
            </div>

            <div className="mt-6 space-y-4">
              {dashboard.pipelineByStage.map((item) => {
                const pct = Math.max(4, Math.round((item.usdValue / maxStageUsd) * 100));
                return (
                  <div key={item.stage} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <span className="font-medium text-[var(--text-primary)]">
                          {item.stage}
                        </span>
                        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)] tabular-nums">
                          {item.count}
                        </span>
                      </div>
                      <span className="font-mono font-medium text-[var(--text-primary)] tabular-nums">
                        {formatMoney(item.usdValue, "USD")}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                      <div
                        className="h-full rounded-full bg-[#4f46e5] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-6">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#4f46e5]" />
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Performance by Service Line
              </h3>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {dashboard.revenueByService.map((svc) => (
                <div
                  key={svc.service}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"
                >
                  <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                    {svc.service}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                    <span>{svc.activeProjects} active proj.</span>
                    <span className="font-mono font-medium text-[#4f46e5] tabular-nums">
                      {formatMoney(svc.pipelineUsd, "USD")} pipe
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-[#4f46e5]" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Unpaid Invoices
                </h2>
              </div>
              <Link
                href="/invoices"
                className="text-xs font-medium text-[#4f46e5] hover:underline"
              >
                Billing →
              </Link>
            </div>
            {dashboard.invoices.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--text-muted)]">
                No unpaid invoices pending.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {dashboard.invoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate font-semibold text-[var(--text-primary)]">
                        {inv.client_name}
                      </p>
                      <p className="font-mono text-[11px] text-[var(--text-muted)]">
                        {inv.invoice_number} • Due {formatShortDate(inv.due_date)}
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <p className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                        {formatMoney(inv.amount, inv.currency)}
                      </p>
                      <Badge>{inv.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#4f46e5]" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Upcoming Schedule
                </h2>
              </div>
              <Link
                href="/events"
                className="text-xs font-medium text-[#4f46e5] hover:underline"
              >
                All →
              </Link>
            </div>
            {dashboard.upcomingEvents.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--text-muted)]">
                No upcoming events scheduled.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {dashboard.upcomingEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {ev.title}
                      </span>
                      <Badge tone="indigo">{ev.category}</Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      {formatShortDate(ev.date)} {ev.time ? `• ${ev.time}` : ""} •{" "}
                      {ev.location}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Bottom Row: Active Projects + Activity Feed + Approvals & Notes */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card className="p-7">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                  Active Projects
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Client delivery health and milestone progress
                </p>
              </div>
              <Link
                href="/projects"
                className="text-xs font-medium text-[#4f46e5] hover:underline"
              >
                All Projects →
              </Link>
            </div>

            {dashboard.activeProjects.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-[var(--border-subtle)] px-6 py-10 text-center">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No active projects yet
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Convert a won deal or create a project to track delivery.
                </p>
              </div>
            ) : (
              <div className="mt-5 divide-y divide-[var(--border-subtle)]">
                {dashboard.activeProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {proj.name}
                        </span>
                        <Badge>{proj.health}</Badge>
                        <Badge>{proj.status}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        {proj.client_name} • Lead: {proj.lead_name ?? "Unassigned"} • Due{" "}
                        {formatShortDate(proj.due_date)}
                      </p>
                    </div>
                    <div className="w-32 shrink-0">
                      <div className="flex justify-between text-[11px] text-[var(--text-secondary)] tabular-nums">
                        <span>{proj.progress}%</span>
                        <span>{proj.logged_hours ?? 0}h</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                        <div
                          className="h-full rounded-full bg-[#4f46e5]"
                          style={{ width: `${proj.progress}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-7">
            <div className="flex items-center gap-2">
              <ActivityIcon className="h-4 w-4 text-[#4f46e5]" />
              <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                Recent Workspace Activity
              </h2>
            </div>
            {dashboard.recentActivities.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--text-muted)]">
                Workspace actions across deals, clients, and delivery will appear here.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-[var(--border-subtle)]">
                {dashboard.recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--text-primary)]">
                        {act.summary}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        by {act.actor_name}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
                      {formatRelativeTime(act.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-[#4f46e5]" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Leave Approvals
                </h2>
              </div>
              <Link
                href="/leaves"
                className="text-xs font-medium text-[#4f46e5] hover:underline"
              >
                Manage
              </Link>
            </div>
            {dashboard.pendingLeaves.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--text-muted)]">
                No pending time-off requests.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {dashboard.pendingLeaves.map((lv) => (
                  <div
                    key={lv.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {lv.employee_name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                          {lv.leave_type} • {lv.days}d ({formatShortDate(lv.start_date)})
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => reviewLeave(lv.id, "Approved")}
                          title="Approve"
                          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-1.5 text-emerald-500 hover:bg-emerald-500/20 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => reviewLeave(lv.id, "Rejected")}
                          title="Reject"
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <StickyNote className="h-4 w-4 text-[#4f46e5]" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Pinned Notes &amp; SOPs
                </h2>
              </div>
              <Link
                href="/notes"
                className="text-xs font-medium text-[#4f46e5] hover:underline"
              >
                Notes →
              </Link>
            </div>
            {dashboard.pinnedNotes.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--text-muted)]">
                Pin executive notes or SOPs to keep them visible here.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {dashboard.pinnedNotes.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5"
                  >
                    <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {note.title}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--text-muted)]">
                      {note.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
