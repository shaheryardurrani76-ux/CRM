"use client";

import React, { useEffect, useState } from "react";
import { Check, KeyRound, Save } from "lucide-react";
import { Badge, Button, Card, Field, inputCls, textareaCls } from "./ui";
import { useCrm } from "./CrmContext";
import { formatShortDate } from "@/lib/format";
import type { EmployeeStatus } from "@/lib/types";

export function MyProfileView() {
  const { currentEmployee, updateMyProfile, sendMyPasswordReset } = useCrm();

  const [form, setForm] = useState({
    name: "",
    phone: "",
    address: "",
    emergency_contact: "",
    status: "Active" as EmployeeStatus,
    skills: "",
    bio: "",
  });
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    if (currentEmployee) {
      setForm({
        name: currentEmployee.name,
        phone: currentEmployee.phone || "",
        address: currentEmployee.address || "",
        emergency_contact: currentEmployee.emergency_contact || "",
        status: currentEmployee.status,
        skills: currentEmployee.skills || "",
        bio: currentEmployee.bio || "",
      });
    }
  }, [currentEmployee]);

  if (!currentEmployee) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    await updateMyProfile({
      name: form.name.trim() || currentEmployee!.name,
      phone: form.phone.trim(),
      address: form.address.trim(),
      emergency_contact: form.emergency_contact.trim(),
      status: form.status,
      skills: form.skills.trim(),
      bio: form.bio.trim(),
    });
    setSaving(false);
    setSavedNotice(true);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* Identity Summary */}
      <Card className="p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--invert-bg)] font-mono text-base font-semibold text-[var(--invert-text)]">
              {currentEmployee.avatar_initials}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                {currentEmployee.name}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {currentEmployee.role} • {currentEmployee.department}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                {currentEmployee.email} • Joined{" "}
                {formatShortDate(currentEmployee.join_date)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="indigo">
              {currentEmployee.system_role === "admin" ? "Admin" : "Employee"}
            </Badge>
            <Badge>{currentEmployee.status}</Badge>
          </div>
        </div>
      </Card>

      {/* Editable Profile Form */}
      <Card className="p-7">
        <h3 className="text-base font-semibold text-[var(--text-primary)]">
          Edit My Profile
        </h3>
        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
          Keep your contact details, availability status, and skills up to date.
        </p>

        <form onSubmit={handleSave} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Full Name">
              <input
                required
                className={inputCls}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="Availability Status">
              <select
                className={inputCls}
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as EmployeeStatus })
                }
              >
                <option value="Active">Active (In Office)</option>
                <option value="Remote">Remote</option>
                <option value="On Leave">On Leave</option>
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Phone Number">
              <input
                className={inputCls}
                placeholder="+92 3xx xxxxxxx"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Field>
            <Field label="Emergency Contact">
              <input
                className={inputCls}
                placeholder="Name & phone number"
                value={form.emergency_contact}
                onChange={(e) =>
                  setForm({ ...form, emergency_contact: e.target.value })
                }
              />
            </Field>
          </div>

          <Field label="Home / Mailing Address">
            <input
              className={inputCls}
              placeholder="Karachi, Pakistan"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </Field>

          <Field label="Skills (comma separated)">
            <input
              className={inputCls}
              placeholder="Next.js, TypeScript, Tailwind CSS, Firebase"
              value={form.skills}
              onChange={(e) => setForm({ ...form, skills: e.target.value })}
            />
          </Field>

          <Field label="Short Bio">
            <textarea
              rows={3}
              className={textareaCls}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </Field>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={async () => {
                await sendMyPasswordReset();
                setResetSent(true);
              }}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {resetSent
                ? `Password reset email sent to ${currentEmployee.email}`
                : "Send Password Reset Email"}
            </Button>

            <div className="flex items-center gap-3">
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-500">
                  <Check className="h-3.5 w-3.5" />
                  Saved
                </span>
              )}
              <Button type="submit" variant="indigo" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Profile"}
              </Button>
            </div>
          </div>
        </form>
      </Card>
    </div>
  );
}
