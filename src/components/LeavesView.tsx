"use client";

import React, { useState } from "react";
import { Check, Plus, Trash2, X } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Field,
  Modal,
  inputCls,
  textareaCls,
} from "./ui";
import { useCrm } from "./CrmContext";
import { daysBetween, formatShortDate, todayISO } from "@/lib/format";
import type { LeaveRequest, LeaveType } from "@/lib/types";

export function LeavesView() {
  const {
    store,
    isAdmin,
    currentEmployee,
    createLeave,
    reviewLeave,
    deleteLeave,
  } = useCrm();

  const leaves = store?.leaves ?? [];
  const employees = store?.employees ?? [];

  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LeaveRequest | null>(null);
  const [form, setForm] = useState({
    employee_id: currentEmployee?.id ?? employees[0]?.id ?? "",
    leave_type: "Casual" as LeaveType,
    start_date: todayISO(),
    end_date: todayISO(),
    reason: "",
  });

  const computedDays = daysBetween(form.start_date, form.end_date);
  const visibleEmployees = isAdmin
    ? employees
    : currentEmployee
    ? [currentEmployee]
    : [];
  const visibleLeaves = isAdmin
    ? leaves
    : currentEmployee
    ? leaves.filter((l) => l.employee_id === currentEmployee.id)
    : [];
  const pendingLeaves = isAdmin
    ? leaves.filter((l) => l.status === "Pending")
    : [];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const empId = isAdmin
      ? form.employee_id || employees[0]?.id
      : currentEmployee?.id;
    if (!empId) return;
    await createLeave({
      employee_id: empId,
      leave_type: form.leave_type,
      start_date: form.start_date,
      end_date: form.end_date,
      days: computedDays,
      reason: form.reason.trim(),
      status: "Pending",
      reviewed_by: "",
    });
    setForm((prev) => ({ ...prev, reason: "" }));
    setModalOpen(false);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
            {isAdmin
              ? "Time Off & Leave Allowances"
              : "My Leave Balances & Requests"}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {isAdmin
              ? "Track annual, sick, and casual leave balances and approve pending requests"
              : "Check your remaining annual, sick, and casual leave days and submit time-off requests"}
          </p>
        </div>
        <Button
          variant="indigo"
          onClick={() => {
            setForm((p) => ({
              ...p,
              employee_id: isAdmin
                ? p.employee_id || employees[0]?.id || ""
                : currentEmployee?.id || "",
            }));
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Request Time Off
        </Button>
      </div>

      {/* Admin Pending Approvals */}
      {isAdmin && pendingLeaves.length > 0 && (
        <Card className="p-7">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-amber-500">
            Pending Approvals ({pendingLeaves.length})
          </h3>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {pendingLeaves.map((lv) => (
              <div
                key={lv.id}
                className="flex items-start justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-5"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {lv.employee_name}
                    </span>
                    <Badge>{lv.leave_type}</Badge>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                    {formatShortDate(lv.start_date)} → {formatShortDate(lv.end_date)} (
                    <strong className="text-[var(--text-primary)]">{lv.days}d</strong>)
                  </p>
                  {lv.reason && (
                    <p className="mt-2 text-xs text-[var(--text-muted)]">{lv.reason}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    onClick={() => reviewLeave(lv.id, "Approved")}
                    className="bg-emerald-600 text-white hover:bg-emerald-500"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => reviewLeave(lv.id, "Rejected")}
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Vacation Quota Matrix */}
      <Card className="overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] px-6 py-4">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-[var(--text-muted)]">
            {isAdmin
              ? "Team Leave Quota Matrix (Remaining / Total Days)"
              : "My Available Leave Balances (Remaining / Total Days)"}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th className="px-6 py-4">Team Member</th>
                <th className="px-6 py-4">Role</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Annual Left</th>
                <th className="px-6 py-4">Sick Left</th>
                <th className="px-6 py-4">Casual Left</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {visibleEmployees.map((emp) => {
                const annLeft = Math.max(
                  0,
                  emp.annual_leave_quota - (emp.used_annual_days ?? 0)
                );
                const sickLeft = Math.max(
                  0,
                  emp.sick_leave_quota - (emp.used_sick_days ?? 0)
                );
                const casLeft = Math.max(
                  0,
                  emp.casual_leave_quota - (emp.used_casual_days ?? 0)
                );
                return (
                  <tr key={emp.id} className="hover:bg-[var(--bg-hover)]">
                    <td className="px-6 py-4 font-semibold text-[var(--text-primary)]">
                      {emp.name}
                    </td>
                    <td className="px-6 py-4 text-[var(--text-secondary)]">{emp.role}</td>
                    <td className="px-6 py-4">
                      <Badge>{emp.status}</Badge>
                    </td>
                    <td className="px-6 py-4 font-mono font-medium text-emerald-500 tabular-nums">
                      {annLeft} / {emp.annual_leave_quota}d
                    </td>
                    <td className="px-6 py-4 font-mono text-[var(--text-primary)] tabular-nums">
                      {sickLeft} / {emp.sick_leave_quota}d
                    </td>
                    <td className="px-6 py-4 font-mono text-[var(--text-primary)] tabular-nums">
                      {casLeft} / {emp.casual_leave_quota}d
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Leave History */}
      <Card className="overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] px-6 py-4">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-[var(--text-muted)]">
            {isAdmin ? "Leave Requests & History" : "My Leave History"}
          </h3>
        </div>
        {visibleLeaves.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--text-muted)]">
            No leave requests submitted yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-6 py-4">Team Member</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Dates</th>
                  <th className="px-6 py-4">Days</th>
                  <th className="px-6 py-4">Reason</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Reviewed By</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {visibleLeaves.map((lv) => (
                  <tr key={lv.id} className="hover:bg-[var(--bg-hover)]">
                    <td className="px-6 py-4 font-semibold text-[var(--text-primary)]">
                      {lv.employee_name}
                    </td>
                    <td className="px-6 py-4 text-[var(--text-secondary)]">
                      {lv.leave_type}
                    </td>
                    <td className="px-6 py-4 text-[var(--text-secondary)] whitespace-nowrap">
                      {formatShortDate(lv.start_date)} – {formatShortDate(lv.end_date)}
                    </td>
                    <td className="px-6 py-4 font-mono font-medium text-[var(--text-primary)] tabular-nums">
                      {lv.days}d
                    </td>
                    <td className="px-6 py-4 text-[var(--text-secondary)] max-w-xs truncate">
                      {lv.reason}
                    </td>
                    <td className="px-6 py-4">
                      <Badge>{lv.status}</Badge>
                    </td>
                    <td className="px-6 py-4 text-[var(--text-muted)]">
                      {lv.reviewed_by || "—"}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {(isAdmin || lv.status === "Pending") && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(lv)}
                          className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Leave Request?"
        message={`Remove ${deleteTarget?.leave_type ?? ""} leave request for ${
          deleteTarget?.employee_name ?? ""
        }?`}
        onConfirm={async () => {
          if (deleteTarget) await deleteLeave(deleteTarget.id);
        }}
      />

      {/* Request Leave Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Request Time Off"
        subtitle={`Duration auto-calculated: ${computedDays} day(s)`}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Team Member">
              {isAdmin ? (
                <select
                  className={inputCls}
                  value={form.employee_id}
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
            <Field label="Leave Type">
              <select
                className={inputCls}
                value={form.leave_type}
                onChange={(e) =>
                  setForm({ ...form, leave_type: e.target.value as LeaveType })
                }
              >
                <option value="Casual">Casual</option>
                <option value="Annual">Annual Vacation</option>
                <option value="Sick">Sick</option>
                <option value="Unpaid">Unpaid</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Start Date">
              <input
                type="date"
                className={inputCls}
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              />
            </Field>
            <Field label="End Date">
              <input
                type="date"
                className={inputCls}
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Reason">
            <textarea
              rows={2}
              required
              className={textareaCls}
              placeholder="Brief reason for time off..."
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="indigo">
              Submit Request ({computedDays}d)
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
