"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderKanban,
  GitBranch,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Drawer,
  EmptyState,
  Field,
  Modal,
  inputCls,
  textareaCls,
} from "./ui";
import { useCrm } from "./CrmContext";
import { addDaysISO, formatMoney, formatShortDate, todayISO } from "@/lib/format";
import type {
  Currency,
  Project,
  ProjectHealth,
  ProjectStatus,
  ServiceLine,
  TaskPriority,
  TaskStatus,
} from "@/lib/types";

const PROJECT_STATUSES: ProjectStatus[] = [
  "Planning",
  "In Progress",
  "QA & Review",
  "Blocked",
  "Completed",
];
const HEALTH_STATES: ProjectHealth[] = ["On Track", "At Risk", "Delayed"];
const TASK_STATUS_CYCLE: TaskStatus[] = ["Todo", "In Progress", "Review", "Done"];

function buildProjectEdit(p: Project) {
  return {
    name: p.name,
    client_id: p.client_id,
    service_line: p.service_line,
    lead_id: p.lead_id ?? "",
    budget: String(p.budget),
    currency: p.currency,
    start_date: p.start_date || todayISO(),
    due_date: p.due_date || addDaysISO(30),
    repo_url: p.repo_url || "",
    live_url: p.live_url || "",
    description: p.description || "",
  };
}

export function ProjectsView() {
  const {
    store,
    searchQuery,
    createProject,
    updateProject,
    deleteProject,
    createTask,
    updateTask,
    deleteTask,
  } = useCrm();

  const projects = store?.projects ?? [];
  const tasks = store?.tasks ?? [];
  const clients = store?.clients ?? [];
  const employees = store?.employees ?? [];

  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingProject, setEditingProject] = useState(false);
  const [editForm, setEditForm] = useState<ReturnType<typeof buildProjectEdit> | null>(
    null
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskAssignee, setNewTaskAssignee] = useState(employees[0]?.id ?? "");
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>("Medium");

  const [form, setForm] = useState({
    name: "",
    client_id: clients[0]?.id ?? "",
    service_line: "Web & App Development" as ServiceLine,
    status: "Planning" as ProjectStatus,
    health: "On Track" as ProjectHealth,
    lead_id: employees[0]?.id ?? "",
    budget: "",
    currency: "USD" as Currency,
    start_date: todayISO(),
    due_date: addDaysISO(30),
    repo_url: "",
    live_url: "",
    description: "",
  });

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== "All" && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.client_name ?? "").toLowerCase().includes(q) ||
        p.service_line.toLowerCase().includes(q)
      );
    });
  }, [projects, searchQuery, statusFilter]);

  const selectedProject = projects.find((p) => p.id === selectedId) ?? null;
  const projectTasks = tasks.filter((t) => t.project_id === selectedId);

  function openProjectDrawer(proj: Project) {
    setSelectedId(proj.id);
    setEditingProject(false);
    setEditForm(buildProjectEdit(proj));
  }

  async function handleAddProject(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.client_id) return;
    await createProject({
      name: form.name.trim(),
      client_id: form.client_id,
      service_line: form.service_line,
      status: form.status,
      health: form.health,
      lead_id: form.lead_id || null,
      budget: Number(form.budget || 0),
      currency: form.currency,
      progress: 0,
      start_date: form.start_date,
      due_date: form.due_date,
      repo_url: form.repo_url.trim(),
      live_url: form.live_url.trim(),
      description: form.description.trim(),
    });
    setForm((prev) => ({
      ...prev,
      name: "",
      budget: "",
      repo_url: "",
      live_url: "",
      description: "",
    }));
    setModalOpen(false);
  }

  async function handleSaveProjectEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProject || !editForm) return;
    await updateProject(selectedProject.id, {
      name: editForm.name.trim(),
      client_id: editForm.client_id,
      service_line: editForm.service_line,
      lead_id: editForm.lead_id || null,
      budget: Number(editForm.budget || 0),
      currency: editForm.currency,
      start_date: editForm.start_date,
      due_date: editForm.due_date,
      repo_url: editForm.repo_url.trim(),
      live_url: editForm.live_url.trim(),
      description: editForm.description.trim(),
    });
    setEditingProject(false);
  }

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProject || !newTaskTitle.trim()) return;
    await createTask({
      project_id: selectedProject.id,
      title: newTaskTitle.trim(),
      assignee_id: newTaskAssignee || employees[0]?.id || null,
      status: "Todo",
      priority: newTaskPriority,
      due_date: selectedProject.due_date,
      estimated_hours: 4,
    });
    setNewTaskTitle("");
  }

  return (
    <div className="space-y-7">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {["All", ...PROJECT_STATUSES].map((st) => {
            const count =
              st === "All"
                ? projects.length
                : projects.filter((p) => p.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === st
                    ? "bg-[var(--invert-bg)] text-[var(--invert-text)]"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {st} ({count})
              </button>
            );
          })}
        </div>
        <Button
          variant="indigo"
          onClick={() => {
            setForm((p) => ({
              ...p,
              client_id: p.client_id || clients[0]?.id || "",
              lead_id: p.lead_id || employees[0]?.id || "",
            }));
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Project
        </Button>
      </div>

      {/* Project Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={projects.length === 0 ? "No projects yet" : "No matching projects"}
          description={
            projects.length === 0
              ? "Launch a project manually or convert a won deal from your Sales Pipeline."
              : "Adjust your status filter or search query."
          }
          action={
            projects.length === 0 ? (
              <Button variant="indigo" onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Create First Project
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((proj) => (
            <Card
              key={proj.id}
              className="flex flex-col justify-between p-6 hover:border-[var(--border-strong)] transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4f46e5]">
                    {proj.service_line}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge>{proj.health}</Badge>
                    <Badge>{proj.status}</Badge>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openProjectDrawer(proj)}
                  className="mt-3 text-left text-base font-semibold tracking-tight text-[var(--text-primary)] hover:text-[#4f46e5] cursor-pointer transition-colors"
                >
                  {proj.name}
                </button>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {proj.client_name} • Lead: {proj.lead_name}
                </p>
                {proj.description && (
                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                    {proj.description}
                  </p>
                )}
              </div>

              <div className="mt-6 space-y-4 border-t border-[var(--border-subtle)] pt-5">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">Completion</span>
                    <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                      {proj.progress}%
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                    <div
                      className="h-full rounded-full bg-[#4f46e5] transition-all"
                      style={{ width: `${proj.progress}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#4f46e5]" />
                    {proj.done_task_count ?? 0}/{proj.task_count ?? 0} tasks
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Clock className="h-3.5 w-3.5" />
                    {proj.logged_hours ?? 0}h
                  </span>
                  <span>Due {formatShortDate(proj.due_date)}</span>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                    {proj.budget > 0 ? formatMoney(proj.budget, proj.currency) : "Internal"}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openProjectDrawer(proj)}
                  >
                    Open Workspace
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Project Workspace Drawer */}
      <Drawer
        open={Boolean(selectedProject)}
        onClose={() => {
          setSelectedId(null);
          setEditingProject(false);
        }}
        title={selectedProject?.name ?? ""}
        subtitle={
          selectedProject
            ? `${selectedProject.client_name} • ${selectedProject.service_line}`
            : ""
        }
        headerActions={
          selectedProject && (
            <Button
              size="sm"
              variant={editingProject ? "secondary" : "indigo"}
              onClick={() => {
                if (!editingProject) setEditForm(buildProjectEdit(selectedProject));
                setEditingProject((p) => !p);
              }}
            >
              {editingProject ? (
                <>
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </>
              ) : (
                <>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Details
                </>
              )}
            </Button>
          )
        }
      >
        {selectedProject &&
          (editingProject && editForm ? (
            <form onSubmit={handleSaveProjectEdit} className="space-y-4">
              <Field label="Project Name">
                <input
                  required
                  className={inputCls}
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                />
              </Field>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Client">
                  <select
                    className={inputCls}
                    value={editForm.client_id}
                    onChange={(e) =>
                      setEditForm({ ...editForm, client_id: e.target.value })
                    }
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.company_name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Service Line">
                  <select
                    className={inputCls}
                    value={editForm.service_line}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        service_line: e.target.value as ServiceLine,
                      })
                    }
                  >
                    <option value="Web & App Development">Web &amp; App Development</option>
                    <option value="Custom ERP & POS">Custom ERP &amp; POS</option>
                    <option value="SEO & Search Optimization">
                      SEO &amp; Search Optimization
                    </option>
                    <option value="Digital Marketing">Digital Marketing</option>
                  </select>
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Project Lead">
                  <select
                    className={inputCls}
                    value={editForm.lead_id}
                    onChange={(e) =>
                      setEditForm({ ...editForm, lead_id: e.target.value })
                    }
                  >
                    <option value="">Unassigned</option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Budget">
                  <input
                    type="number"
                    className={inputCls}
                    value={editForm.budget}
                    onChange={(e) => setEditForm({ ...editForm, budget: e.target.value })}
                  />
                </Field>
                <Field label="Currency">
                  <select
                    className={inputCls}
                    value={editForm.currency}
                    onChange={(e) =>
                      setEditForm({ ...editForm, currency: e.target.value as Currency })
                    }
                  >
                    <option value="USD">USD</option>
                    <option value="PKR">PKR</option>
                    <option value="GBP">GBP</option>
                    <option value="AED">AED</option>
                  </select>
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Start Date">
                  <input
                    type="date"
                    className={inputCls}
                    value={editForm.start_date}
                    onChange={(e) =>
                      setEditForm({ ...editForm, start_date: e.target.value })
                    }
                  />
                </Field>
                <Field label="Target Due Date">
                  <input
                    type="date"
                    className={inputCls}
                    value={editForm.due_date}
                    onChange={(e) =>
                      setEditForm({ ...editForm, due_date: e.target.value })
                    }
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Repository URL">
                  <input
                    className={inputCls}
                    value={editForm.repo_url}
                    onChange={(e) =>
                      setEditForm({ ...editForm, repo_url: e.target.value })
                    }
                  />
                </Field>
                <Field label="Live / Staging URL">
                  <input
                    className={inputCls}
                    value={editForm.live_url}
                    onChange={(e) =>
                      setEditForm({ ...editForm, live_url: e.target.value })
                    }
                  />
                </Field>
              </div>
              <Field label="Scope Summary">
                <textarea
                  rows={3}
                  className={textareaCls}
                  value={editForm.description}
                  onChange={(e) =>
                    setEditForm({ ...editForm, description: e.target.value })
                  }
                />
              </Field>
              <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setEditingProject(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="indigo">
                  <Save className="h-4 w-4" />
                  Save Changes
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <Field label="Delivery Status">
                  <select
                    className={inputCls}
                    value={selectedProject.status}
                    onChange={(e) =>
                      updateProject(selectedProject.id, {
                        status: e.target.value as ProjectStatus,
                      })
                    }
                  >
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Health">
                  <select
                    className={inputCls}
                    value={selectedProject.health}
                    onChange={(e) =>
                      updateProject(selectedProject.id, {
                        health: e.target.value as ProjectHealth,
                      })
                    }
                  >
                    {HEALTH_STATES.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">
                    Progress ({selectedProject.progress}%)
                  </span>
                  <span className="font-mono text-[var(--text-primary)] tabular-nums">
                    {selectedProject.logged_hours ?? 0}h logged
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={selectedProject.progress}
                  onChange={(e) =>
                    updateProject(selectedProject.id, { progress: Number(e.target.value) })
                  }
                  className="mt-2.5 w-full accent-[#4f46e5] cursor-pointer"
                />
              </div>

              {(selectedProject.repo_url || selectedProject.live_url) && (
                <div className="flex flex-wrap gap-2.5">
                  {selectedProject.repo_url && (
                    <a
                      href={selectedProject.repo_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                    >
                      <GitBranch className="h-3.5 w-3.5 text-[#4f46e5]" />
                      Repository
                    </a>
                  )}
                  {selectedProject.live_url && (
                    <a
                      href={selectedProject.live_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-emerald-500" />
                      Live / Staging
                    </a>
                  )}
                </div>
              )}

              <div className="border-t border-[var(--border-subtle)] pt-6">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  Project Tasks &amp; Milestones
                </h4>
                <form
                  onSubmit={handleAddTask}
                  className="mt-3 flex flex-col gap-2 sm:flex-row"
                >
                  <input
                    className={inputCls}
                    placeholder="Add a deliverable or task..."
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                  />
                  <select
                    className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
                    value={newTaskAssignee || employees[0]?.id || ""}
                    onChange={(e) => setNewTaskAssignee(e.target.value)}
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name.split(" ")[0]}
                      </option>
                    ))}
                  </select>
                  <select
                    className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                  <Button type="submit" variant="indigo">
                    Add
                  </Button>
                </form>

                <div className="mt-4 space-y-2.5">
                  {projectTasks.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">No tasks added yet.</p>
                  ) : (
                    projectTasks.map((task) => {
                      const nextStatus =
                        TASK_STATUS_CYCLE[
                          (TASK_STATUS_CYCLE.indexOf(task.status) + 1) %
                            TASK_STATUS_CYCLE.length
                        ];
                      return (
                        <div
                          key={task.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3"
                        >
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-xs font-medium ${
                                task.status === "Done"
                                  ? "text-[var(--text-muted)] line-through"
                                  : "text-[var(--text-primary)]"
                              }`}
                            >
                              {task.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                              {task.assignee_name} • Due {formatShortDate(task.due_date)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge>{task.priority}</Badge>
                            <button
                              type="button"
                              onClick={() => updateTask(task.id, { status: nextStatus })}
                              title={`Advance to ${nextStatus}`}
                              className="cursor-pointer"
                            >
                              <Badge>{task.status}</Badge>
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTask(task.id)}
                              className="p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="flex justify-between border-t border-[var(--border-subtle)] pt-5">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmDeleteOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Project
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setSelectedId(null)}
                >
                  Close
                </Button>
              </div>
            </div>
          ))}
      </Drawer>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Delete Project?"
        message={`Permanently delete "${selectedProject?.name ?? ""}"?`}
        onConfirm={async () => {
          if (selectedProject) {
            await deleteProject(selectedProject.id);
            setSelectedId(null);
          }
        }}
      />

      {/* New Project Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Launch New Project"
        subtitle="Track milestones, team lead, budget, and logged hours"
      >
        <form onSubmit={handleAddProject} className="space-y-4">
          <Field label="Project Name">
            <input
              required
              className={inputCls}
              placeholder="e.g., Northstar Warehouse Inventory Portal"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Client">
              <select
                required
                className={inputCls}
                value={form.client_id}
                onChange={(e) => setForm({ ...form, client_id: e.target.value })}
              >
                {clients.length === 0 && (
                  <option value="">Create a client in Clients first</option>
                )}
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.company_name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Service Line">
              <select
                className={inputCls}
                value={form.service_line}
                onChange={(e) =>
                  setForm({ ...form, service_line: e.target.value as ServiceLine })
                }
              >
                <option value="Web & App Development">Web &amp; App Development</option>
                <option value="Custom ERP & POS">Custom ERP &amp; POS</option>
                <option value="SEO & Search Optimization">
                  SEO &amp; Search Optimization
                </option>
                <option value="Digital Marketing">Digital Marketing</option>
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Project Lead">
              <select
                className={inputCls}
                value={form.lead_id}
                onChange={(e) => setForm({ ...form, lead_id: e.target.value })}
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Budget">
              <input
                type="number"
                className={inputCls}
                placeholder="12000"
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: e.target.value })}
              />
            </Field>
            <Field label="Currency">
              <select
                className={inputCls}
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value as Currency })}
              >
                <option value="USD">USD</option>
                <option value="PKR">PKR</option>
                <option value="GBP">GBP</option>
                <option value="AED">AED</option>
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
            <Field label="Target Due Date">
              <input
                type="date"
                className={inputCls}
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Repository URL (Optional)">
              <input
                className={inputCls}
                placeholder="https://github.com/..."
                value={form.repo_url}
                onChange={(e) => setForm({ ...form, repo_url: e.target.value })}
              />
            </Field>
            <Field label="Staging / Live URL (Optional)">
              <input
                className={inputCls}
                placeholder="https://..."
                value={form.live_url}
                onChange={(e) => setForm({ ...form, live_url: e.target.value })}
              />
            </Field>
          </div>

          <Field label="Scope Summary">
            <textarea
              rows={2}
              className={textareaCls}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="indigo">
              Create Project
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
