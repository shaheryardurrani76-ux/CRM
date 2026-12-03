"use client";

import React, { useMemo, useState } from "react";
import { Calendar, Clock, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Modal,
  inputCls,
  textareaCls,
} from "./ui";
import { useCrm } from "./CrmContext";
import { formatShortDate, todayISO } from "@/lib/format";
import type { EventCategory, OfficeEvent } from "@/lib/types";

const CATEGORIES: EventCategory[] = [
  "Client Meeting",
  "Company Event",
  "Project Milestone",
  "Team Sync",
  "Deadline",
];

export function EventsView() {
  const {
    store,
    isAdmin,
    currentEmployee,
    searchQuery,
    createEvent,
    updateEvent,
    deleteEvent,
  } = useCrm();
  const events = store?.events ?? [];

  const [categoryFilter, setCategoryFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<OfficeEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OfficeEvent | null>(null);

  const [form, setForm] = useState({
    title: "",
    category: "Client Meeting" as EventCategory,
    date: todayISO(),
    time: "11:00",
    location: "",
    notes: "",
  });

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (categoryFilter !== "All" && ev.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q) ||
        ev.notes.toLowerCase().includes(q)
      );
    });
  }, [events, categoryFilter, searchQuery]);

  function openCreateModal() {
    setEditingEvent(null);
    setForm({
      title: "",
      category: "Client Meeting",
      date: todayISO(),
      time: "11:00",
      location: "",
      notes: "",
    });
    setModalOpen(true);
  }

  function openEditModal(ev: OfficeEvent) {
    setEditingEvent(ev);
    setForm({
      title: ev.title,
      category: ev.category,
      date: ev.date,
      time: ev.time,
      location: ev.location,
      notes: ev.notes,
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    if (editingEvent) {
      await updateEvent(editingEvent.id, {
        title: form.title.trim(),
        category: form.category,
        date: form.date,
        time: form.time,
        location: form.location.trim() || "Office / Google Meet",
        notes: form.notes.trim(),
      });
    } else {
      await createEvent({
        title: form.title.trim(),
        category: form.category,
        date: form.date,
        time: form.time,
        location: form.location.trim() || "Office / Google Meet",
        notes: form.notes.trim(),
        created_by: currentEmployee?.name || "Admin",
      });
    }
    setEditingEvent(null);
    setModalOpen(false);
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {["All", ...CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                categoryFilter === cat
                  ? "bg-[var(--invert-bg)] text-[var(--invert-text)]"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        {isAdmin && (
          <Button variant="indigo" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Schedule Event
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No scheduled events"
          description={
            isAdmin
              ? "Schedule client meetings, sprint launches, and team milestones to keep everyone aligned."
              : "Upcoming meetings, milestones, and company dates will appear here."
          }
          action={
            isAdmin ? (
              <Button variant="indigo" onClick={openCreateModal}>
                <Plus className="h-4 w-4" />
                Schedule Event
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((ev) => (
            <Card key={ev.id} className="flex flex-col justify-between p-6">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Badge tone="indigo">{ev.category}</Badge>
                  {isAdmin && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(ev)}
                        className="text-[var(--text-muted)] hover:text-[#4f46e5] cursor-pointer"
                        title="Edit event"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ev)}
                        className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                        title="Delete event"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                  {ev.title}
                </h3>
                {ev.notes && (
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {ev.notes}
                  </p>
                )}
              </div>

              <div className="mt-5 space-y-2 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-secondary)]">
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-[#4f46e5]" />
                  <span>{formatShortDate(ev.date)}</span>
                  {ev.time && (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--text-muted)]">
                      <Clock className="h-3 w-3" />
                      {ev.time}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <span className="truncate">{ev.location || "Office / Remote"}</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Event?"
        message={`Remove "${deleteTarget?.title ?? ""}" from the calendar?`}
        onConfirm={async () => {
          if (deleteTarget) await deleteEvent(deleteTarget.id);
        }}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEvent ? "Edit Scheduled Event" : "Schedule Event"}
        subtitle="Visible across the team calendar"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Event Title">
            <input
              required
              className={inputCls}
              placeholder="e.g., Client Architecture Sign-Off"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Category">
              <select
                className={inputCls}
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as EventCategory })
                }
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Date">
              <input
                type="date"
                required
                className={inputCls}
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </Field>
            <Field label="Time">
              <input
                type="time"
                className={inputCls}
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Location or Meeting Link">
            <input
              className={inputCls}
              placeholder="Main Office / Google Meet URL"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </Field>
          <Field label="Agenda / Notes">
            <textarea
              rows={2}
              className={textareaCls}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="indigo">
              {editingEvent ? "Save Changes" : "Save Event"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
