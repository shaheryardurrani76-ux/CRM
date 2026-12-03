"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Check,
  Clock,
  KeyRound,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Save,
  Shield,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Drawer,
  Field,
  Modal,
  inputCls,
  textareaCls,
} from "./ui";
import { useCrm } from "./CrmContext";
import { formatMoney, formatShortDate } from "@/lib/format";
import {
  ALL_COMPANY_ROLES,
  COMPANY_ROLE_GROUPS,
  EXECUTIVE_ROLES,
  type Currency,
  type Department,
  type Employee,
  type EmployeeStatus,
  type EmploymentType,
  type SystemRole,
} from "@/lib/types";

const DEPARTMENTS: Department[] = [
  "Leadership",
  "Engineering",
  "ERP & Systems",
  "SEO & Growth",
  "Operations",
];

const CURRENCIES: Currency[] = ["PKR", "USD", "GBP", "AED"];

function isExecutiveRole(role: string): boolean {
  return (EXECUTIVE_ROLES as readonly string[]).includes(role);
}

function RoleSelectField({
  value,
  onChange,
}: {
  value: string;
  onChange: (nextRole: string) => void;
}) {
  const isPreset = ALL_COMPANY_ROLES.includes(value);
  const [customMode, setCustomMode] = useState(!isPreset && value !== "");

  useEffect(() => {
    if (ALL_COMPANY_ROLES.includes(value)) {
      setCustomMode(false);
    } else if (value !== "") {
      setCustomMode(true);
    }
  }, [value]);

  return (
    <div className="space-y-2">
      <select
        className={inputCls}
        value={customMode ? "__custom__" : isPreset ? value : ""}
        onChange={(e) => {
          const picked = e.target.value;
          if (picked === "__custom__") {
            setCustomMode(true);
            if (isPreset) onChange("");
          } else {
            setCustomMode(false);
            onChange(picked);
          }
        }}
      >
        <option value="" disabled>
          Select role...
        </option>
        {COMPANY_ROLE_GROUPS.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </optgroup>
        ))}
        <option value="__custom__">Custom Role...</option>
      </select>
      {customMode && (
        <input
          required
          className={inputCls}
          placeholder="Enter custom title (e.g., Product Designer)"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

function buildEditForm(emp: Employee) {
  return {
    name: emp.name,
    role: emp.role,
    system_role: emp.system_role,
    department: emp.department,
    email: emp.email,
    phone: emp.phone || "",
    address: emp.address || "",
    emergency_contact: emp.emergency_contact || "",
    employment_type: emp.employment_type,
    status: emp.status,
    hourly_rate: String(emp.hourly_rate ?? 0),
    monthly_salary: String(emp.monthly_salary ?? 0),
    currency: emp.currency || ("PKR" as Currency),
    join_date: emp.join_date || new Date().toISOString().slice(0, 10),
    skills: emp.skills || "",
    annual_leave_quota: String(emp.annual_leave_quota ?? 14),
    sick_leave_quota: String(emp.sick_leave_quota ?? 10),
    casual_leave_quota: String(emp.casual_leave_quota ?? 8),
    bio: emp.bio || "",
  };
}

export function TeamView() {
  const {
    store,
    isAdmin,
    searchQuery,
    createEmployee,
    updateEmployee,
    deleteEmployee,
    sendEmployeePasswordReset,
    provisionEmployeeLogin,
  } = useCrm();

  const employees = store?.employees ?? [];
  const timeLogs = store?.timeLogs ?? [];
  const leaves = store?.leaves ?? [];

  const [deptFilter, setDeptFilter] = useState("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<ReturnType<typeof buildEditForm> | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editNotice, setEditNotice] = useState<string | null>(null);
  const [provisionPassword, setProvisionPassword] = useState("");
  const [provisioning, setProvisioning] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: "",
    role: "Full-Stack Engineer",
    system_role: "employee" as SystemRole,
    department: "Engineering" as Department,
    email: "",
    loginPassword: "",
    phone: "",
    employment_type: "Full-Time" as EmploymentType,
    status: "Active" as EmployeeStatus,
    hourly_rate: "20",
    monthly_salary: "0",
    currency: "PKR" as Currency,
    join_date: new Date().toISOString().slice(0, 10),
    skills: "",
    annual_leave_quota: "14",
    sick_leave_quota: "10",
    casual_leave_quota: "8",
    bio: "",
  });

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees.filter((e) => {
      if (deptFilter !== "All" && e.department !== deptFilter) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.role.toLowerCase().includes(q) ||
        e.skills.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q)
      );
    });
  }, [employees, searchQuery, deptFilter]);

  const selected = employees.find((e) => e.id === selectedId) ?? null;

  function openEmployeeDrawer(emp: Employee, startEditing = false) {
    setSelectedId(emp.id);
    setEditing(startEditing);
    setEditForm(buildEditForm(emp));
    setEditError(null);
    setEditNotice(null);
    setProvisionPassword("");
  }

  function closeEmployeeDrawer() {
    setSelectedId(null);
    setEditing(false);
    setEditForm(null);
    setEditError(null);
    setEditNotice(null);
    setProvisionPassword("");
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !editForm) return;
    setEditError(null);
    setEditNotice(null);

    if (!editForm.name.trim() || !editForm.role.trim() || !editForm.email.trim()) {
      setEditError("Name, role, and email are required.");
      return;
    }

    setEditSaving(true);
    try {
      await updateEmployee(selected.id, {
        name: editForm.name.trim(),
        role: editForm.role.trim(),
        system_role: editForm.system_role,
        department: editForm.department,
        email: editForm.email.trim(),
        phone: editForm.phone.trim(),
        address: editForm.address.trim(),
        emergency_contact: editForm.emergency_contact.trim(),
        employment_type: editForm.employment_type,
        status: editForm.status,
        hourly_rate: Number(editForm.hourly_rate || 0),
        monthly_salary: Number(editForm.monthly_salary || 0),
        currency: editForm.currency,
        join_date: editForm.join_date,
        skills: editForm.skills.trim(),
        annual_leave_quota: Number(editForm.annual_leave_quota || 14),
        sick_leave_quota: Number(editForm.sick_leave_quota || 10),
        casual_leave_quota: Number(editForm.casual_leave_quota || 8),
        bio: editForm.bio.trim(),
      });
      setEditing(false);
      setEditNotice("Profile and role updated.");
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Failed to save profile changes."
      );
    } finally {
      setEditSaving(false);
    }
  }

  async function handleProvisionLogin() {
    if (!selected) return;
    setEditError(null);
    setEditNotice(null);
    if (provisionPassword.length < 6) {
      setEditError("Portal password must be at least 6 characters.");
      return;
    }
    setProvisioning(true);
    try {
      await provisionEmployeeLogin(selected.id, provisionPassword);
      setProvisionPassword("");
      setEditNotice(`Portal login created for ${selected.email}.`);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Unable to provision login."
      );
    } finally {
      setProvisioning(false);
    }
  }

  async function handleSendReset() {
    if (!selected?.email) return;
    setEditError(null);
    setEditNotice(null);
    try {
      await sendEmployeePasswordReset(selected.email);
      setEditNotice(`Password reset email sent to ${selected.email}.`);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Failed to send password reset email."
      );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!form.name.trim() || !form.role.trim() || !form.email.trim()) {
      setFormError("Name, role, and email are required.");
      return;
    }
    if (form.loginPassword && form.loginPassword.length < 6) {
      setFormError("Login password must be at least 6 characters.");
      return;
    }

    const initials = form.name
      .trim()
      .split(/\s+/)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .slice(0, 2)
      .join("");

    setSubmitting(true);
    try {
      await createEmployee({
        name: form.name.trim(),
        role: form.role.trim(),
        system_role: form.system_role,
        department: form.department,
        email: form.email.trim(),
        phone: form.phone.trim(),
        employment_type: form.employment_type,
        status: form.status,
        hourly_rate: Number(form.hourly_rate || 0),
        monthly_salary: Number(form.monthly_salary || 0),
        currency: form.currency,
        join_date: form.join_date,
        skills: form.skills.trim(),
        annual_leave_quota: Number(form.annual_leave_quota || 14),
        sick_leave_quota: Number(form.sick_leave_quota || 10),
        casual_leave_quota: Number(form.casual_leave_quota || 8),
        avatar_initials: initials,
        bio: form.bio.trim(),
        loginPassword: form.loginPassword || undefined,
      });
      setForm((prev) => ({
        ...prev,
        name: "",
        role: "Full-Stack Engineer",
        email: "",
        loginPassword: "",
        phone: "",
        skills: "",
        bio: "",
      }));
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to create employee credentials."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {["All", ...DEPARTMENTS].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDeptFilter(d)}
              className={`rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                deptFilter === d
                  ? "bg-[var(--invert-bg)] text-[var(--invert-text)]"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {d}
            </button>
          ))}
        </div>

        {isAdmin && (
          <Button variant="indigo" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Employee &amp; Login
          </Button>
        )}
      </div>

      {/* Team Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((emp) => {
          const annualLeft = Math.max(
            0,
            emp.annual_leave_quota - (emp.used_annual_days ?? 0)
          );
          return (
            <Card
              key={emp.id}
              className={`p-6 transition-colors ${
                isAdmin ? "hover:border-[var(--border-strong)] cursor-pointer" : ""
              }`}
            >
              <div onClick={() => isAdmin && openEmployeeDrawer(emp, false)}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--invert-bg)] font-mono text-sm font-semibold text-[var(--invert-text)]">
                      {emp.avatar_initials}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {emp.name}
                      </h3>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {emp.role}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Badge>{emp.status}</Badge>
                    {isAdmin && (
                      <button
                        type="button"
                        title="Edit profile & role"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEmployeeDrawer(emp, true);
                        }}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1.5 text-[var(--text-secondary)] hover:border-[#4f46e5] hover:text-[#4f46e5] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Badge tone="zinc">{emp.department}</Badge>
                  <Badge tone={emp.system_role === "admin" ? "indigo" : "zinc"}>
                    {emp.system_role === "admin" ? "Admin" : "Employee"}
                  </Badge>
                  {isExecutiveRole(emp.role) && <Badge tone="sky">Executive</Badge>}
                  {isAdmin && emp.uid && <Badge tone="emerald">Login Active</Badge>}
                </div>

                {emp.skills && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {emp.skills
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .slice(0, 4)
                      .map((skill) => (
                        <span
                          key={skill}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)]"
                        >
                          {skill}
                        </span>
                      ))}
                  </div>
                )}

                {isAdmin ? (
                  <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[var(--border-subtle)] pt-4 text-xs">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Logged
                      </p>
                      <p className="mt-0.5 font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                        {emp.hours_this_month ?? 0}h
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Annual Left
                      </p>
                      <p className="mt-0.5 font-mono font-semibold text-emerald-500 tabular-nums">
                        {annualLeft}/{emp.annual_leave_quota}d
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Comp
                      </p>
                      <p className="mt-0.5 font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                        {emp.monthly_salary > 0
                          ? `${formatMoney(emp.monthly_salary, emp.currency)}/mo`
                          : `${formatMoney(emp.hourly_rate, emp.currency)}/hr`}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 space-y-1.5 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-secondary)]">
                    {emp.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-[#4f46e5]" />
                        <span className="truncate">{emp.email}</span>
                      </div>
                    )}
                    {emp.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        <span>{emp.phone}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Admin Employee Full Profile Drawer */}
      <Drawer
        open={Boolean(isAdmin && selected)}
        onClose={closeEmployeeDrawer}
        title={selected?.name ?? ""}
        subtitle={selected ? `${selected.role} • ${selected.department}` : ""}
      >
        {selected && (
          <div className="space-y-6">
            {/* Mode Switch Header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Badge tone={selected.system_role === "admin" ? "indigo" : "zinc"}>
                  {selected.system_role === "admin" ? "Admin Access" : "Employee Portal"}
                </Badge>
                <Badge>{selected.status}</Badge>
              </div>
              <Button
                type="button"
                variant={editing ? "secondary" : "indigo"}
                size="sm"
                onClick={() => {
                  setEditError(null);
                  setEditNotice(null);
                  if (!editing) {
                    setEditForm(buildEditForm(selected));
                  }
                  setEditing((prev) => !prev);
                }}
              >
                {editing ? (
                  <>
                    <X className="h-3.5 w-3.5" />
                    Cancel Edit
                  </>
                ) : (
                  <>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Profile &amp; Role
                  </>
                )}
              </Button>
            </div>

            {editError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-500">
                {editError}
              </div>
            )}

            {editNotice && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-500">
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>{editNotice}</span>
              </div>
            )}

            {editing && editForm ? (
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Full Name">
                    <input
                      required
                      className={inputCls}
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    />
                  </Field>
                  <Field label="Company Role / Title">
                    <RoleSelectField
                      value={editForm.role}
                      onChange={(nextRole) =>
                        setEditForm({
                          ...editForm,
                          role: nextRole,
                          department: isExecutiveRole(nextRole)
                            ? "Leadership"
                            : editForm.department,
                        })
                      }
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Field label="Portal Access Role">
                    <select
                      className={inputCls}
                      value={editForm.system_role}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          system_role: e.target.value as SystemRole,
                        })
                      }
                    >
                      <option value="employee">Employee Portal</option>
                      <option value="admin">Admin (Full CRM)</option>
                    </select>
                  </Field>
                  <Field label="Department">
                    <select
                      className={inputCls}
                      value={editForm.department}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          department: e.target.value as Department,
                        })
                      }
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Status">
                    <select
                      className={inputCls}
                      value={editForm.status}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          status: e.target.value as EmployeeStatus,
                        })
                      }
                    >
                      <option value="Active">Active</option>
                      <option value="Remote">Remote</option>
                      <option value="On Leave">On Leave</option>
                    </select>
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Field label="Employment Type">
                    <select
                      className={inputCls}
                      value={editForm.employment_type}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          employment_type: e.target.value as EmploymentType,
                        })
                      }
                    >
                      <option value="Full-Time">Full-Time</option>
                      <option value="Contract">Contract</option>
                      <option value="Part-Time">Part-Time</option>
                    </select>
                  </Field>
                  <Field label="Join Date">
                    <input
                      type="date"
                      className={inputCls}
                      value={editForm.join_date}
                      onChange={(e) =>
                        setEditForm({ ...editForm, join_date: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Currency">
                    <select
                      className={inputCls}
                      value={editForm.currency}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          currency: e.target.value as Currency,
                        })
                      }
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Work Email">
                    <input
                      type="email"
                      required
                      className={inputCls}
                      value={editForm.email}
                      onChange={(e) =>
                        setEditForm({ ...editForm, email: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Phone">
                    <input
                      className={inputCls}
                      placeholder="+92 3xx xxxxxxx"
                      value={editForm.phone}
                      onChange={(e) =>
                        setEditForm({ ...editForm, phone: e.target.value })
                      }
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Address">
                    <input
                      className={inputCls}
                      placeholder="Karachi, Pakistan"
                      value={editForm.address}
                      onChange={(e) =>
                        setEditForm({ ...editForm, address: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Emergency Contact">
                    <input
                      className={inputCls}
                      placeholder="Name & phone"
                      value={editForm.emergency_contact}
                      onChange={(e) =>
                        setEditForm({ ...editForm, emergency_contact: e.target.value })
                      }
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Monthly Salary">
                    <input
                      type="number"
                      min="0"
                      className={inputCls}
                      value={editForm.monthly_salary}
                      onChange={(e) =>
                        setEditForm({ ...editForm, monthly_salary: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Hourly Rate">
                    <input
                      type="number"
                      min="0"
                      className={inputCls}
                      value={editForm.hourly_rate}
                      onChange={(e) =>
                        setEditForm({ ...editForm, hourly_rate: e.target.value })
                      }
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Field label="Annual Quota (d)">
                    <input
                      type="number"
                      min="0"
                      className={inputCls}
                      value={editForm.annual_leave_quota}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          annual_leave_quota: e.target.value,
                        })
                      }
                    />
                  </Field>
                  <Field label="Sick Quota (d)">
                    <input
                      type="number"
                      min="0"
                      className={inputCls}
                      value={editForm.sick_leave_quota}
                      onChange={(e) =>
                        setEditForm({ ...editForm, sick_leave_quota: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Casual Quota (d)">
                    <input
                      type="number"
                      min="0"
                      className={inputCls}
                      value={editForm.casual_leave_quota}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          casual_leave_quota: e.target.value,
                        })
                      }
                    />
                  </Field>
                </div>

                <Field label="Skills (comma separated)">
                  <input
                    className={inputCls}
                    placeholder="Next.js, TypeScript, Firebase"
                    value={editForm.skills}
                    onChange={(e) => setEditForm({ ...editForm, skills: e.target.value })}
                  />
                </Field>

                <Field label="Notes / Bio">
                  <textarea
                    rows={3}
                    className={textareaCls}
                    value={editForm.bio}
                    onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                  />
                </Field>

                <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setEditing(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="indigo" disabled={editSaving}>
                    <Save className="h-4 w-4" />
                    {editSaving ? "Saving..." : "Save Profile Changes"}
                  </Button>
                </div>
              </form>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Field label="Portal Role">
                    <select
                      className={inputCls}
                      value={selected.system_role}
                      onChange={(e) =>
                        updateEmployee(selected.id, {
                          system_role: e.target.value as SystemRole,
                        })
                      }
                    >
                      <option value="employee">Employee</option>
                      <option value="admin">Admin</option>
                    </select>
                  </Field>
                  <Field label="Status">
                    <select
                      className={inputCls}
                      value={selected.status}
                      onChange={(e) =>
                        updateEmployee(selected.id, {
                          status: e.target.value as EmployeeStatus,
                        })
                      }
                    >
                      <option value="Active">Active</option>
                      <option value="Remote">Remote</option>
                      <option value="On Leave">On Leave</option>
                    </select>
                  </Field>
                  <Field label="Type">
                    <select
                      className={inputCls}
                      value={selected.employment_type}
                      onChange={(e) =>
                        updateEmployee(selected.id, {
                          employment_type: e.target.value as EmploymentType,
                        })
                      }
                    >
                      <option value="Full-Time">Full-Time</option>
                      <option value="Contract">Contract</option>
                      <option value="Part-Time">Part-Time</option>
                    </select>
                  </Field>
                </div>

                <Card className="p-5 space-y-3 text-xs">
                  {selected.bio && (
                    <p className="text-[var(--text-primary)] leading-relaxed">
                      {selected.bio}
                    </p>
                  )}
                  <div className="grid grid-cols-1 gap-2.5 pt-1 text-[var(--text-secondary)] sm:grid-cols-2">
                    <div className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-[#4f46e5]" />
                      <span className="truncate">{selected.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-[#4f46e5]" />
                      <span>{selected.phone || "—"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      <span>Joined {formatShortDate(selected.join_date)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      <span>
                        {selected.monthly_salary > 0
                          ? `${formatMoney(selected.monthly_salary, selected.currency)}/mo`
                          : `${formatMoney(selected.hourly_rate, selected.currency)}/hr`}
                      </span>
                    </div>
                    {selected.address && (
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        <span className="truncate">{selected.address}</span>
                      </div>
                    )}
                    {selected.emergency_contact && (
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        <span className="truncate">
                          Emergency: {selected.emergency_contact}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Shield className="h-3.5 w-3.5 text-[#4f46e5]" />
                        <span>
                          Firebase Login:{" "}
                          <strong className="text-[var(--text-primary)]">
                            {selected.uid ? "Linked & Active" : "Not provisioned yet"}
                          </strong>
                        </span>
                      </div>
                      {selected.uid && selected.email && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={handleSendReset}
                        >
                          <KeyRound className="h-3 w-3" />
                          Send Reset Email
                        </Button>
                      )}
                    </div>

                    {!selected.uid && selected.email && (
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="password"
                          className={inputCls}
                          placeholder="Set initial password (min 6 chars)"
                          value={provisionPassword}
                          onChange={(e) => setProvisionPassword(e.target.value)}
                        />
                        <Button
                          type="button"
                          variant="indigo"
                          size="sm"
                          disabled={provisioning}
                          onClick={handleProvisionLogin}
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          {provisioning ? "Creating..." : "Create Login"}
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Leave Balances
                  </h4>
                  <div className="mt-3 space-y-3">
                    {[
                      {
                        label: "Annual Leave",
                        used: selected.used_annual_days ?? 0,
                        quota: selected.annual_leave_quota,
                      },
                      {
                        label: "Sick Leave",
                        used: selected.used_sick_days ?? 0,
                        quota: selected.sick_leave_quota,
                      },
                      {
                        label: "Casual Leave",
                        used: selected.used_casual_days ?? 0,
                        quota: selected.casual_leave_quota,
                      },
                    ].map((b) => {
                      const pct = Math.min(
                        100,
                        b.quota > 0 ? Math.round((b.used / b.quota) * 100) : 0
                      );
                      return (
                        <div
                          key={b.label}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"
                        >
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-[var(--text-primary)]">
                              {b.label}
                            </span>
                            <span className="font-mono text-[var(--text-secondary)] tabular-nums">
                              {Math.max(0, b.quota - b.used)} remaining ({b.used}/{b.quota})
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                            <div
                              className="h-full rounded-full bg-[#4f46e5]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Recent Work Logs (
                    {timeLogs.filter((t) => t.employee_id === selected.id).length})
                  </h4>
                  <div className="mt-2.5 space-y-2">
                    {timeLogs
                      .filter((t) => t.employee_id === selected.id)
                      .slice(0, 5)
                      .map((log) => (
                        <div
                          key={log.id}
                          className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="truncate font-medium text-[var(--text-primary)]">
                              {log.project_name ?? "Internal"}
                            </p>
                            <p className="truncate text-[11px] text-[var(--text-muted)]">
                              {formatShortDate(log.date)} • {log.description}
                            </p>
                          </div>
                          <span className="font-mono font-medium text-[#4f46e5] tabular-nums shrink-0">
                            {log.hours}h
                          </span>
                        </div>
                      ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Leave Requests
                  </h4>
                  <div className="mt-2.5 space-y-2">
                    {leaves
                      .filter((l) => l.employee_id === selected.id)
                      .map((lv) => (
                        <div
                          key={lv.id}
                          className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-medium text-[var(--text-primary)]">
                              {lv.leave_type} ({lv.days}d)
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {formatShortDate(lv.start_date)} →{" "}
                              {formatShortDate(lv.end_date)}
                            </p>
                          </div>
                          <Badge>{lv.status}</Badge>
                        </div>
                      ))}
                  </div>
                </div>

                <div className="flex justify-between border-t border-[var(--border-subtle)] pt-5">
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setConfirmRemoveOpen(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove Profile
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={closeEmployeeDrawer}
                  >
                    Close
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={confirmRemoveOpen}
        onClose={() => setConfirmRemoveOpen(false)}
        title="Remove Team Member?"
        message={`Remove ${selected?.name ?? "this team member"} from the directory? This does not delete historical time logs.`}
        confirmLabel="Remove Profile"
        onConfirm={async () => {
          if (selected) {
            await deleteEmployee(selected.id);
            closeEmployeeDrawer();
          }
        }}
      />

      {/* Admin Provision Employee & Credentials Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Employee & Portal Credentials"
        subtitle="Creates a Firebase Email/Password login so they can open their Employee Portal"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Full Name">
              <input
                required
                className={inputCls}
                placeholder="e.g., Hamza Tariq"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="Company Role / Title">
              <RoleSelectField
                value={form.role}
                onChange={(nextRole) =>
                  setForm({
                    ...form,
                    role: nextRole,
                    department: isExecutiveRole(nextRole)
                      ? "Leadership"
                      : form.department,
                  })
                }
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Work Email (Login)">
              <input
                type="email"
                required
                className={inputCls}
                placeholder="hamza@solvanetech.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Field>
            <Field label="Initial Portal Password">
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  type="password"
                  className={`${inputCls} pl-9`}
                  placeholder="Min 6 chars (creates login)"
                  value={form.loginPassword}
                  onChange={(e) => setForm({ ...form, loginPassword: e.target.value })}
                />
              </div>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Portal Access Role">
              <select
                className={inputCls}
                value={form.system_role}
                onChange={(e) =>
                  setForm({ ...form, system_role: e.target.value as SystemRole })
                }
              >
                <option value="employee">Employee Portal</option>
                <option value="admin">Admin (Full CRM)</option>
              </select>
            </Field>
            <Field label="Department">
              <select
                className={inputCls}
                value={form.department}
                onChange={(e) =>
                  setForm({ ...form, department: e.target.value as Department })
                }
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Join Date">
              <input
                type="date"
                className={inputCls}
                value={form.join_date}
                onChange={(e) => setForm({ ...form, join_date: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Annual Vacation (d)">
              <input
                type="number"
                className={inputCls}
                value={form.annual_leave_quota}
                onChange={(e) =>
                  setForm({ ...form, annual_leave_quota: e.target.value })
                }
              />
            </Field>
            <Field label="Sick Quota (d)">
              <input
                type="number"
                className={inputCls}
                value={form.sick_leave_quota}
                onChange={(e) =>
                  setForm({ ...form, sick_leave_quota: e.target.value })
                }
              />
            </Field>
            <Field label="Casual Quota (d)">
              <input
                type="number"
                className={inputCls}
                value={form.casual_leave_quota}
                onChange={(e) =>
                  setForm({ ...form, casual_leave_quota: e.target.value })
                }
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Phone">
              <input
                className={inputCls}
                placeholder="+92 3xx xxxxxxx"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Field>
            <Field label="Monthly Salary">
              <input
                type="number"
                className={inputCls}
                value={form.monthly_salary}
                onChange={(e) => setForm({ ...form, monthly_salary: e.target.value })}
              />
            </Field>
            <Field label="Currency">
              <select
                className={inputCls}
                value={form.currency}
                onChange={(e) =>
                  setForm({ ...form, currency: e.target.value as Currency })
                }
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Skills (comma separated)">
            <input
              className={inputCls}
              placeholder="Next.js, TypeScript, Firebase"
              value={form.skills}
              onChange={(e) => setForm({ ...form, skills: e.target.value })}
            />
          </Field>

          <Field label="Notes / Bio">
            <textarea
              rows={2}
              className={textareaCls}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </Field>

          {formError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-500">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="indigo" disabled={submitting}>
              {submitting ? "Provisioning..." : "Create Profile & Credentials"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
