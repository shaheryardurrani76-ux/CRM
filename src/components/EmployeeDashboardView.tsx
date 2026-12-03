"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  ListChecks,
  UserCog,
} from "lucide-react";
import { Badge, Card } from "./ui";
import { useCrm } from "./CrmContext";
import { formatShortDate, todayISO } from "@/lib/format";
import type { TaskStatus } from "@/lib/types";

const TASK_STATUS_CYCLE: TaskStatus[] = ["Todo", "In Progress", "Review", "Done"];

export function EmployeeDashboardView() {
  const { currentEmployee, store, updateTask } = useCrm();

  if (!currentEmployee || !store) return null;

  const myTasks = store.tasks.filter((t) => t.assignee_id === currentEmployee.id);
  const openTasks = myTasks.filter((t) => t.status !== "Done");
  const myLogs = store.timeLogs.filter((t) => t.employee_id === currentEmployee.id);
  const today = todayISO();
  const upcomingEvents = store.events.filter((e) => !e.date || e.date >= today).slice(0, 3);

  const annualLeft = Math.max(
    0,
    currentEmployee.annual_leave_quota - (currentEmployee.used_annual_days ?? 0)
  );
  const sickLeft = Math.max(
    0,
    currentEmployee.sick_leave_quota - (currentEmployee.used_sick_days ?? 0)
  );
  const casualLeft = Math.max(
    0,
    currentEmployee.casual_leave_quota - (currentEmployee.used_casual_days ?? 0)
  );

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-7 py-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-[#4f46e5]" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4f46e5]">
              Team Portal • {currentEmployee.department}
            </span>
          </div>
          <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Welcome, {currentEmployee.name}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {currentEmployee.role} • {openTasks.length} open task(s) •{" "}
            {currentEmployee.hours_this_month ?? 0}h logged
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/hours"
            className="inline-flex items-center gap-2 rounded-xl bg-[#4f46e5] px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-500 transition-colors"
          >
            <Clock className="h-3.5 w-3.5" />
            Log Time
          </Link>
          <Link
            href="/leaves"
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Request Time Off
          </Link>
          <Link
            href="/profile"
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <UserCog className="h-3.5 w-3.5" />
            Edit Profile
          </Link>
        </div>
      </div>

      {/* My Available Leaves */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Available Leave Balances
          </h3>
          <Link href="/leaves" className="text-xs font-medium text-[#4f46e5] hover:underline">
            View &amp; apply →
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          {[
            {
              label: "Annual Leave",
              left: annualLeft,
              used: currentEmployee.used_annual_days ?? 0,
              quota: currentEmployee.annual_leave_quota,
            },
            {
              label: "Sick Leave",
              left: sickLeft,
              used: currentEmployee.used_sick_days ?? 0,
              quota: currentEmployee.sick_leave_quota,
            },
            {
              label: "Casual Leave",
              left: casualLeft,
              used: currentEmployee.used_casual_days ?? 0,
              quota: currentEmployee.casual_leave_quota,
            },
          ].map((item) => {
            const pct =
              item.quota > 0
                ? Math.min(100, Math.round((item.left / item.quota) * 100))
                : 0;
            return (
              <Card key={item.label} className="p-6">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span>{item.label}</span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {item.used} used
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
                    {item.left}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    / {item.quota} days available
                  </span>
                </div>
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                  <div
                    className="h-full rounded-full bg-[#4f46e5]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Tasks, Hours & Upcoming Events */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="p-7 xl:col-span-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ListChecks className="h-4 w-4 text-[#4f46e5]" />
              <h3 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                Assigned Tasks
              </h3>
            </div>
            <Link href="/tasks" className="text-xs font-medium text-[#4f46e5] hover:underline">
              All Tasks →
            </Link>
          </div>

          {myTasks.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-[var(--border-subtle)] px-6 py-10 text-center">
              <CheckCircle2 className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
              <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                No tasks assigned yet
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Deliverables assigned to you by your project lead or administrator will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-5 divide-y divide-[var(--border-subtle)]">
              {myTasks.slice(0, 6).map((task) => {
                const nextStatus =
                  TASK_STATUS_CYCLE[
                    (TASK_STATUS_CYCLE.indexOf(task.status) + 1) % TASK_STATUS_CYCLE.length
                  ];
                return (
                  <div
                    key={task.id}
                    className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          task.status === "Done"
                            ? "text-[var(--text-muted)] line-through"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {task.project_name} • Due {formatShortDate(task.due_date)} •{" "}
                        {task.estimated_hours}h est.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge>{task.priority}</Badge>
                      <button
                        type="button"
                        onClick={() => updateTask(task.id, { status: nextStatus })}
                        title={`Click to move to ${nextStatus}`}
                        className="cursor-pointer"
                      >
                        <Badge>{task.status}</Badge>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="p-7">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Recent Timesheets
              </h3>
              <Link href="/hours" className="text-xs font-medium text-[#4f46e5] hover:underline">
                Log Time <ArrowRight className="inline h-3 w-3" />
              </Link>
            </div>
            {myLogs.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--text-muted)]">
                No hours logged yet.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {myLogs.slice(0, 4).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate font-medium text-[var(--text-primary)]">
                        {log.project_name}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {formatShortDate(log.date)} • {log.clock_in}–{log.clock_out}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-[#4f46e5] tabular-nums">
                      {log.hours}h
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#4f46e5]" />
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Upcoming Schedule
                </h3>
              </div>
              <Link href="/events" className="text-xs font-medium text-[#4f46e5] hover:underline">
                View →
              </Link>
            </div>
            {upcomingEvents.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--text-muted)]">
                No upcoming company events.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {upcomingEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs"
                  >
                    <p className="font-medium text-[var(--text-primary)]">{ev.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {formatShortDate(ev.date)} • {ev.location}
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
