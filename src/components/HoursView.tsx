"use client";

import React, { useMemo, useState } from "react";
import { Check, Clock, Download, Plus, Trash2 } from "lucide-react";
import { Badge, Button, Card, ConfirmDialog, Field, inputCls } from "./ui";
import { useCrm } from "./CrmContext";
import { computeHours, downloadCsv, formatShortDate, todayISO } from "@/lib/format";
import type { TimeLog } from "@/lib/types";

export function HoursView() {
  const {
    store,
    isAdmin,
    currentEmployee,
    searchQuery,
    createLog,
    approveLog,
    deleteLog,
    showToast,
  } = useCrm();

  const timeLogs = store?.timeLogs ?? [];
  const employees = store?.employees ?? [];
  const projects = store?.projects ?? [];

  const [employeeFilter, setEmployeeFilter] = useState("All");
  const [deleteTarget, setDeleteTarget] = useState<TimeLog | null>(null);
  const [form, setForm] = useState({
    employee_id: currentEmployee?.id ?? employees[0]?.id ?? "",
    project_id: projects[0]?.id ?? "",
    date: todayISO(),
    clock_in: "09:30",
    clock_out: "18:00",
    billable: true,
    description: "",
  });

  const previewHours = computeHours(form.clock_in, form.clock_out);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return timeLogs.filter((t) => {
      if (!isAdmin && currentEmployee && t.employee_id !== currentEmployee.id) {
        return false;
      }
      if (isAdmin && employeeFilter !== "All" && t.employee_id !== employeeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (t.employee_name ?? "").toLowerCase().includes(q) ||
        (t.project_name ?? "").toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [timeLogs, isAdmin, currentEmployee, searchQuery, employeeFilter]);

  const totalHours = filtered.reduce((s, t) => s + Number(t.hours || 0), 0);
  const billableHours = filtered
    .filter((t) => t.billable)
    .reduce((s, t) => s + Number(t.hours || 0), 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const empId = isAdmin
      ? form.employee_id || employees[0]?.id
      : currentEmployee?.id;
    if (!empId) return;
    await createLog({
      employee_id: empId,
      project_id: form.project_id || null,
      date: form.date,
      clock_in: form.clock_in,
      clock_out: form.clock_out,
      hours: previewHours > 0 ? previewHours : 8,
      billable: form.billable,
      description: form.description.trim() || "Engineering & project delivery",
      status: "Logged",
    });
    setForm((prev) => ({ ...prev, description: "" }));
  }

  function handleExportCsv() {
    downloadCsv(
      `solvane-timesheets-${todayISO()}.csv`,
      ["Date", "Employee", "Project", "Clock In", "Clock Out", "Hours", "Billable", "Status", "Notes"],
      filtered.map((t) => [
        t.date,
        t.employee_name ?? "",
        t.project_name ?? "Internal",
        t.clock_in,
        t.clock_out,
        t.hours,
        t.billable ? "Yes" : "No",
        t.status,
        t.description,
      ])
    );
    showToast(`Exported ${filtered.length} time log(s) to CSV`);
  }

  return (
    <div className="space-y-8">
      {/* Clock-In / Log Hours Form */}
      <Card className="p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
              Log Work Hours &amp; Attendance
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Record daily shift clock-in/out and allocate billable time to projects
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-mono font-medium text-[var(--text-primary)] tabular-nums">
            <Clock className="h-3.5 w-3.5 text-[#4f46e5]" />
            {previewHours}h computed
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12"
        >
          <div className="min-w-0 lg:col-span-4">
            <Field label="Team Member">
              {isAdmin ? (
                <select
                  className={inputCls}
                  value={form.employee_id || employees[0]?.id || ""}
                  onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  disabled
                  className={`${inputCls} opacity-75`}
                  value={currentEmployee?.name ?? ""}
                />
              )}
            </Field>
          </div>

          <div className="min-w-0 lg:col-span-4">
            <Field label="Project">
              <select
                className={inputCls}
                value={form.project_id}
                onChange={(e) => setForm({ ...form, project_id: e.target.value })}
              >
                <option value="">Internal / Admin</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="min-w-0 lg:col-span-4">
            <Field label="Date">
              <input
                type="date"
                className={inputCls}
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </Field>
          </div>

          <div className="min-w-0 lg:col-span-2">
            <Field label="Clock In">
              <input
                type="time"
                className={inputCls}
                value={form.clock_in}
                onChange={(e) => setForm({ ...form, clock_in: e.target.value })}
              />
            </Field>
          </div>

          <div className="min-w-0 lg:col-span-2">
            <Field label="Clock Out">
              <input
                type="time"
                className={inputCls}
                value={form.clock_out}
                onChange={(e) => setForm({ ...form, clock_out: e.target.value })}
              />
            </Field>
          </div>

          <div className="min-w-0 sm:col-span-2 lg:col-span-5">
            <Field label="Work Summary">
              <input
                className={inputCls}
                placeholder="What did you work on?"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </Field>
          </div>

          <div className="flex min-w-0 items-end gap-2.5 sm:col-span-2 lg:col-span-3">
            <label className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={form.billable}
                onChange={(e) => setForm({ ...form, billable: e.target.checked })}
                className="accent-[#4f46e5]"
              />
              Billable
            </label>
            <Button type="submit" variant="indigo" className="min-w-0 flex-1">
              <Plus className="h-4 w-4 shrink-0" />
              Log Hours
            </Button>
          </div>
        </form>
      </Card>

      {/* Admin Per-Employee Summary Strip */}
      {isAdmin && employees.length > 0 && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {employees.map((emp) => (
            <button
              key={emp.id}
              type="button"
              onClick={() =>
                setEmployeeFilter((prev) => (prev === emp.id ? "All" : emp.id))
              }
              className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                employeeFilter === emp.id
                  ? "border-[#4f46e5] bg-[var(--accent-soft)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
              }`}
            >
              <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                {emp.name}
              </p>
              <p className="mt-1.5 font-mono text-xl font-semibold text-[#4f46e5] tabular-nums">
                {emp.hours_this_month ?? 0}h
              </p>
              <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">Click to filter</p>
            </button>
          ))}
        </div>
      )}

      {/* Summary & Export */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-[var(--text-secondary)]">
          Showing <strong className="text-[var(--text-primary)]">{filtered.length}</strong>{" "}
          entries • Total:{" "}
          <strong className="font-mono text-[var(--text-primary)] tabular-nums">
            {Math.round(totalHours * 10) / 10}h
          </strong>{" "}
          (<span className="text-emerald-500">{Math.round(billableHours * 10) / 10}h billable</span>)
        </span>
        <div className="flex items-center gap-3">
          {isAdmin && employeeFilter !== "All" && (
            <button
              type="button"
              onClick={() => setEmployeeFilter("All")}
              className="font-medium text-[#4f46e5] hover:underline cursor-pointer"
            >
              Clear filter
            </button>
          )}
          {filtered.length > 0 && (
            <Button size="sm" variant="secondary" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="p-10 text-center text-xs text-[var(--text-muted)]">
          No work hours logged yet. Use the form above to log your first shift.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3.5">Date &amp; Shift</th>
                  <th className="px-5 py-3.5">Team Member</th>
                  <th className="px-5 py-3.5">Project &amp; Work Notes</th>
                  <th className="px-5 py-3.5">Hours</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-[var(--bg-hover)]">
                    <td className="px-5 py-4 whitespace-nowrap">
                      <p className="font-medium text-[var(--text-primary)]">
                        {formatShortDate(log.date)}
                      </p>
                      <p className="font-mono text-[11px] text-[var(--text-muted)]">
                        {log.clock_in}–{log.clock_out}
                      </p>
                    </td>
                    <td className="px-5 py-4 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      {log.employee_name}
                    </td>
                    <td className="px-5 py-4 max-w-sm">
                      <p className="truncate font-medium text-[var(--text-primary)]">
                        {log.project_name}
                      </p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">
                        {log.description}
                      </p>
                    </td>
                    <td className="px-5 py-4 font-mono font-semibold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                      {log.hours}h{" "}
                      {!log.billable && (
                        <span className="ml-1 text-[10px] font-normal text-[var(--text-muted)]">
                          (int)
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <Badge>{log.status}</Badge>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {isAdmin && log.status !== "Approved" && (
                          <button
                            type="button"
                            onClick={() => approveLog(log.id)}
                            title="Approve timesheet"
                            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-1.5 text-emerald-500 hover:bg-emerald-500/20 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {(isAdmin || log.status !== "Approved") && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(log)}
                            title="Delete entry"
                            className="p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Time Entry?"
        message={`Remove ${deleteTarget?.hours ?? 0}h entry from ${formatShortDate(
          deleteTarget?.date ?? ""
        )}?`}
        onConfirm={async () => {
          if (deleteTarget) await deleteLog(deleteTarget.id);
        }}
      />
    </div>
  );
}
