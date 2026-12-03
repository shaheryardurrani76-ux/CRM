"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Columns3,
  List,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Modal,
  inputCls,
} from "./ui";
import { useCrm } from "./CrmContext";
import { formatShortDate, isPastDue, todayISO } from "@/lib/format";
import type { ProjectTask, TaskPriority, TaskStatus } from "@/lib/types";

const STATUSES: TaskStatus[] = ["Todo", "In Progress", "Review", "Done"];

export function TasksView() {
  const {
    store,
    isAdmin,
    currentEmployee,
    searchQuery,
    createTask,
    updateTask,
    deleteTask,
  } = useCrm();

  const tasks = store?.tasks ?? [];
  const projects = store?.projects ?? [];
  const employees = store?.employees ?? [];

  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ProjectTask | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectTask | null>(null);

  const [form, setForm] = useState({
    project_id: projects[0]?.id ?? "",
    title: "",
    assignee_id: employees[0]?.id ?? "",
    priority: "Medium" as TaskPriority,
    status: "Todo" as TaskStatus,
    due_date: todayISO(),
    estimated_hours: "4",
  });

  const visibleTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (!isAdmin && currentEmployee && t.assignee_id !== currentEmployee.id) {
        return false;
      }
      if (isAdmin && assigneeFilter !== "All" && t.assignee_id !== assigneeFilter) {
        return false;
      }
      if (viewMode === "list" && statusFilter !== "All" && t.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        (t.project_name ?? "").toLowerCase().includes(q) ||
        (t.assignee_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [tasks, isAdmin, currentEmployee, assigneeFilter, statusFilter, viewMode, searchQuery]);

  function openCreateModal() {
    setEditingTask(null);
    setForm({
      project_id: projects[0]?.id ?? "",
      title: "",
      assignee_id: employees[0]?.id ?? "",
      priority: "Medium",
      status: "Todo",
      due_date: todayISO(),
      estimated_hours: "4",
    });
    setModalOpen(true);
  }

  function openEditModal(task: ProjectTask) {
    setEditingTask(task);
    setForm({
      project_id: task.project_id,
      title: task.title,
      assignee_id: task.assignee_id ?? "",
      priority: task.priority,
      status: task.status,
      due_date: task.due_date || todayISO(),
      estimated_hours: String(task.estimated_hours ?? 4),
    });
    setModalOpen(true);
  }

  async function handleSubmitTask(e: React.FormEvent) {
    e.preventDefault();
    const projectId = form.project_id || projects[0]?.id;
    if (!projectId || !form.title.trim()) return;

    if (editingTask) {
      await updateTask(editingTask.id, {
        project_id: projectId,
        title: form.title.trim(),
        assignee_id: form.assignee_id || null,
        status: form.status,
        priority: form.priority,
        due_date: form.due_date,
        estimated_hours: Number(form.estimated_hours || 4),
      });
    } else {
      await createTask({
        project_id: projectId,
        title: form.title.trim(),
        assignee_id: form.assignee_id || null,
        status: form.status,
        priority: form.priority,
        due_date: form.due_date,
        estimated_hours: Number(form.estimated_hours || 4),
      });
    }
    setEditingTask(null);
    setModalOpen(false);
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {viewMode === "list" &&
            ["All", ...STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                  statusFilter === st
                    ? "bg-[var(--invert-bg)] text-[var(--invert-text)]"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {st}
              </button>
            ))}

          {isAdmin && employees.length > 0 && (
            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] focus:border-[#4f46e5] focus:outline-none"
            >
              <option value="All">All Team Members</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                viewMode === "list"
                  ? "bg-[var(--invert-bg)] text-[var(--invert-text)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                viewMode === "board"
                  ? "bg-[var(--invert-bg)] text-[var(--invert-text)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" />
              Board
            </button>
          </div>

          {isAdmin && (
            <Button
              variant="indigo"
              disabled={projects.length === 0}
              onClick={openCreateModal}
            >
              <Plus className="h-4 w-4" />
              Assign Task
            </Button>
          )}
        </div>
      </div>

      {visibleTasks.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={isAdmin ? "No tasks found" : "No tasks assigned to you yet"}
          description={
            isAdmin
              ? projects.length === 0
                ? "Create a project first, then assign deliverables to your team."
                : "Create a task to assign work to any team member."
              : "Tasks assigned to you by an administrator will appear here."
          }
          action={
            isAdmin && projects.length > 0 ? (
              <Button variant="indigo" onClick={openCreateModal}>
                <Plus className="h-4 w-4" />
                Assign Task
              </Button>
            ) : undefined
          }
        />
      ) : viewMode === "board" ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {STATUSES.map((st) => {
            const colTasks = visibleTasks.filter((t) => t.status === st);
            return (
              <div
                key={st}
                className="flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"
              >
                <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {st}
                  </span>
                  <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)] tabular-nums">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {colTasks.map((task) => {
                    const overdue = task.status !== "Done" && isPastDue(task.due_date);
                    return (
                      <Card key={task.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <Badge>{task.priority}</Badge>
                          {isAdmin && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(task)}
                                className="p-1 text-[var(--text-muted)] hover:text-[#4f46e5] cursor-pointer"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(task)}
                                className="p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </div>
                        <p
                          className={`text-xs font-semibold leading-snug ${
                            task.status === "Done"
                              ? "text-[var(--text-muted)] line-through"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {task.project_name}
                        </p>
                        <div className="flex items-center justify-between text-[11px] pt-1">
                          <span className="text-[var(--text-secondary)]">
                            {task.assignee_name}
                          </span>
                          <span
                            className={
                              overdue
                                ? "font-medium text-rose-500"
                                : "text-[var(--text-muted)]"
                            }
                          >
                            {formatShortDate(task.due_date)}
                          </span>
                        </div>
                        <select
                          value={task.status}
                          onChange={(e) =>
                            updateTask(task.id, { status: e.target.value as TaskStatus })
                          }
                          className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[11px] text-[var(--text-primary)]"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3.5">Task &amp; Project</th>
                  {isAdmin && <th className="px-5 py-3.5">Assignee</th>}
                  <th className="px-5 py-3.5">Priority</th>
                  <th className="px-5 py-3.5">Due</th>
                  <th className="px-5 py-3.5">Est.</th>
                  <th className="px-5 py-3.5">Status</th>
                  {isAdmin && <th className="px-5 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {visibleTasks.map((task) => {
                  const overdue = task.status !== "Done" && isPastDue(task.due_date);
                  return (
                    <tr key={task.id} className="hover:bg-[var(--bg-hover)]">
                      <td className="px-5 py-4">
                        <p
                          className={`text-sm font-medium ${
                            task.status === "Done"
                              ? "text-[var(--text-muted)] line-through"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                          {task.project_name}
                        </p>
                      </td>
                      {isAdmin && (
                        <td className="px-5 py-4 font-medium text-[var(--text-primary)] whitespace-nowrap">
                          {task.assignee_name}
                        </td>
                      )}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <Badge>{task.priority}</Badge>
                      </td>
                      <td
                        className={`px-5 py-4 whitespace-nowrap ${
                          overdue
                            ? "font-medium text-rose-500"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {formatShortDate(task.due_date)}
                      </td>
                      <td className="px-5 py-4 font-mono text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                        {task.estimated_hours}h
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <select
                          value={task.status}
                          onChange={(e) =>
                            updateTask(task.id, { status: e.target.value as TaskStatus })
                          }
                          className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[#4f46e5] focus:outline-none"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      {isAdmin && (
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(task)}
                              className="p-1 text-[var(--text-muted)] hover:text-[#4f46e5] cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(task)}
                              className="p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Task?"
        message={`Remove task "${deleteTarget?.title ?? ""}"?`}
        onConfirm={async () => {
          if (deleteTarget) await deleteTask(deleteTarget.id);
        }}
      />

      {/* Create / Edit Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? "Edit Task" : "Assign Task"}
        subtitle={
          editingTask
            ? "Update task details, priority, or assignee"
            : "Assigned tasks appear immediately in the team member's portal"
        }
      >
        <form onSubmit={handleSubmitTask} className="space-y-4">
          <Field label="Task Title">
            <input
              required
              className={inputCls}
              placeholder="e.g., Implement product catalog API pagination"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Project">
              <select
                required
                className={inputCls}
                value={form.project_id}
                onChange={(e) => setForm({ ...form, project_id: e.target.value })}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Assign To">
              <select
                className={inputCls}
                value={form.assignee_id}
                onChange={(e) => setForm({ ...form, assignee_id: e.target.value })}
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.role})
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Field label="Status">
              <select
                className={inputCls}
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as TaskStatus })
                }
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Priority">
              <select
                className={inputCls}
                value={form.priority}
                onChange={(e) =>
                  setForm({ ...form, priority: e.target.value as TaskPriority })
                }
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </Field>
            <Field label="Due Date">
              <input
                type="date"
                className={inputCls}
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              />
            </Field>
            <Field label="Est. Hours">
              <input
                type="number"
                min="1"
                className={inputCls}
                value={form.estimated_hours}
                onChange={(e) => setForm({ ...form, estimated_hours: e.target.value })}
              />
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="indigo">
              {editingTask ? "Save Task" : "Assign Task"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
