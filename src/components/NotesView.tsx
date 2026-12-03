"use client";

import React, { useMemo, useState } from "react";
import { Pencil, Pin, Plus, StickyNote, Trash2 } from "lucide-react";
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
import { formatShortDate } from "@/lib/format";
import type { ImportantNote, NoteCategory } from "@/lib/types";

const NOTE_CATEGORIES: NoteCategory[] = [
  "Executive",
  "Operations",
  "Client",
  "Legal & Compliance",
  "Idea",
];

export function NotesView() {
  const { store, currentEmployee, searchQuery, createNote, updateNote, deleteNote } =
    useCrm();
  const notes = store?.notes ?? [];

  const [catFilter, setCatFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<ImportantNote | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ImportantNote | null>(null);
  const [form, setForm] = useState({
    title: "",
    category: "Executive" as NoteCategory,
    pinned: true,
    content: "",
  });

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (catFilter !== "All" && n.category !== catFilter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.author_name.toLowerCase().includes(q)
      );
    });
  }, [notes, catFilter, searchQuery]);

  function openCreateModal() {
    setEditingNote(null);
    setForm({ title: "", category: "Executive", pinned: true, content: "" });
    setModalOpen(true);
  }

  function openEditModal(note: ImportantNote) {
    setEditingNote(note);
    setForm({
      title: note.title,
      category: note.category,
      pinned: note.pinned,
      content: note.content,
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) return;
    if (editingNote) {
      await updateNote(editingNote.id, {
        title: form.title.trim(),
        category: form.category,
        pinned: form.pinned,
        content: form.content.trim(),
      });
    } else {
      await createNote({
        title: form.title.trim(),
        category: form.category,
        pinned: form.pinned,
        content: form.content.trim(),
        author_name: currentEmployee?.name || "Admin",
      });
    }
    setEditingNote(null);
    setModalOpen(false);
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {["All", ...NOTE_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                catFilter === cat
                  ? "bg-[var(--invert-bg)] text-[var(--invert-text)]"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <Button variant="indigo" onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          New Note
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={StickyNote}
          title="No notes or SOPs yet"
          description="Capture executive decisions, pricing floors, legal reminders, and operating SOPs."
          action={
            <Button variant="indigo" onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Create Note
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((note) => (
            <Card
              key={note.id}
              className={`flex flex-col justify-between p-6 ${
                note.pinned ? "border-[#4f46e5]/40" : ""
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Badge tone={note.pinned ? "indigo" : "zinc"}>{note.category}</Badge>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateNote(note.id, { pinned: !note.pinned })}
                      title={note.pinned ? "Unpin" : "Pin to dashboard"}
                      className={`rounded-lg p-1 cursor-pointer ${
                        note.pinned
                          ? "text-[#4f46e5]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(note)}
                      title="Edit note"
                      className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[#4f46e5] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(note)}
                      className="rounded-lg p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                  {note.title}
                </h3>
                <p className="mt-2.5 whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
                  {note.content}
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5 text-[11px] text-[var(--text-muted)]">
                <span>{note.author_name}</span>
                <span>{formatShortDate(note.updated_at.slice(0, 10))}</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Note?"
        message={`Permanently delete "${deleteTarget?.title ?? ""}"?`}
        onConfirm={async () => {
          if (deleteTarget) await deleteNote(deleteTarget.id);
        }}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingNote ? "Edit Note" : "Add Note / SOP"}
        subtitle="Executive & operational documentation"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Title">
            <input
              required
              className={inputCls}
              placeholder="e.g., Enterprise Pricing & Retainer Floors"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Category">
              <select
                className={inputCls}
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as NoteCategory })
                }
              >
                {NOTE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.pinned}
                  onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
                  className="accent-[#4f46e5]"
                />
                Pin to Dashboard
              </label>
            </div>
          </div>
          <Field label="Content">
            <textarea
              required
              rows={5}
              className={textareaCls}
              placeholder="Write details..."
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="indigo">
              {editingNote ? "Save Changes" : "Save Note"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
