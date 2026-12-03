"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRightCircle,
  Briefcase,
  Columns3,
  Download,
  List,
  Pencil,
  Plus,
  Receipt,
  Save,
  Trash2,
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
import {
  addDaysISO,
  downloadCsv,
  formatMoney,
  formatShortDate,
  isPastDue,
  todayISO,
  toUSD,
} from "@/lib/format";
import type { Currency, Deal, DealStage, LeadSource, ServiceLine } from "@/lib/types";

const STAGES: DealStage[] = [
  "Lead",
  "Qualified",
  "Proposal Sent",
  "Negotiation",
  "Won",
  "Lost",
];

const SERVICE_LINES: ServiceLine[] = [
  "Web & App Development",
  "Custom ERP & POS",
  "SEO & Search Optimization",
  "Digital Marketing",
];

const LEAD_SOURCES: LeadSource[] = [
  "Inbound Web",
  "Referral",
  "LinkedIn",
  "Outbound",
  "Partner",
  "Upwork / Clutch",
  "Event",
];

const STAGE_PROB: Record<DealStage, number> = {
  Lead: 20,
  Qualified: 45,
  "Proposal Sent": 65,
  Negotiation: 80,
  Won: 100,
  Lost: 0,
};

function buildDealEdit(d: Deal) {
  return {
    title: d.title,
    client_id: d.client_id,
    service_line: d.service_line,
    stage: d.stage,
    value: String(d.value),
    currency: d.currency,
    probability: String(d.probability),
    owner_id: d.owner_id ?? "",
    expected_close_date: d.expected_close_date || addDaysISO(21),
    next_action: d.next_action || "",
    next_action_date: d.next_action_date || "",
    lead_source: (d.lead_source ?? "Inbound Web") as LeadSource,
    lost_reason: d.lost_reason ?? "",
    notes: d.notes || "",
  };
}

export function PipelineView() {
  const router = useRouter();
  const {
    store,
    currentEmployee,
    searchQuery,
    createDeal,
    updateDeal,
    deleteDeal,
    convertDealToProject,
    createInvoice,
    showToast,
  } = useCrm();

  const deals = store?.deals ?? [];
  const clients = store?.clients ?? [];
  const employees = store?.employees ?? [];
  const invoices = store?.invoices ?? [];

  const [viewMode, setViewMode] = useState<"board" | "table">("board");
  const [serviceFilter, setServiceFilter] = useState<string>("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [dragDealId, setDragDealId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<DealStage | null>(null);

  const [selectedDealId, setSelectedDealId] = useState<string | null>(null);
  const [editingDeal, setEditingDeal] = useState(false);
  const [editForm, setEditForm] = useState<ReturnType<typeof buildDealEdit> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Deal | null>(null);

  const [form, setForm] = useState({
    title: "",
    client_id: clients[0]?.id ?? "",
    service_line: "Web & App Development" as ServiceLine,
    stage: "Lead" as DealStage,
    value: "",
    currency: "USD" as Currency,
    owner_id: employees[0]?.id ?? "",
    expected_close_date: addDaysISO(21),
    next_action: "",
    next_action_date: addDaysISO(3),
    lead_source: "Inbound Web" as LeadSource,
    notes: "",
  });

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deals.filter((d) => {
      if (serviceFilter !== "All" && d.service_line !== serviceFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        (d.client_name ?? "").toLowerCase().includes(q) ||
        d.service_line.toLowerCase().includes(q) ||
        (d.owner_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [deals, searchQuery, serviceFilter]);

  const openDeals = filtered.filter((d) => d.stage !== "Won" && d.stage !== "Lost");
  const openUsd = openDeals.reduce((s, d) => s + toUSD(d.value, d.currency), 0);
  const weightedUsd = openDeals.reduce(
    (s, d) => s + toUSD(d.value, d.currency) * (d.probability / 100),
    0
  );
  const wonCount = filtered.filter((d) => d.stage === "Won").length;
  const lostCount = filtered.filter((d) => d.stage === "Lost").length;
  const winRate =
    wonCount + lostCount > 0
      ? Math.round((wonCount / (wonCount + lostCount)) * 100)
      : 0;

  const selectedDeal = deals.find((d) => d.id === selectedDealId) ?? null;

  function openDealDrawer(deal: Deal, startEdit = false) {
    setSelectedDealId(deal.id);
    setEditingDeal(startEdit);
    setEditForm(buildDealEdit(deal));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.client_id) return;
    await createDeal({
      title: form.title.trim(),
      client_id: form.client_id,
      service_line: form.service_line,
      stage: form.stage,
      value: Number(form.value || 0),
      currency: form.currency,
      probability: STAGE_PROB[form.stage],
      owner_id: form.owner_id || null,
      expected_close_date: form.expected_close_date,
      next_action: form.next_action.trim(),
      next_action_date: form.next_action_date || undefined,
      lead_source: form.lead_source,
      notes: form.notes.trim(),
    });
    setForm((prev) => ({
      ...prev,
      title: "",
      value: "",
      next_action: "",
      notes: "",
    }));
    setModalOpen(false);
  }

  async function handleSaveDealEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDeal || !editForm) return;
    await updateDeal(selectedDeal.id, {
      title: editForm.title.trim(),
      client_id: editForm.client_id,
      service_line: editForm.service_line,
      stage: editForm.stage,
      value: Number(editForm.value || 0),
      currency: editForm.currency,
      probability: Math.min(100, Math.max(0, Number(editForm.probability || 0))),
      owner_id: editForm.owner_id || null,
      expected_close_date: editForm.expected_close_date,
      next_action: editForm.next_action.trim(),
      next_action_date: editForm.next_action_date || undefined,
      lead_source: editForm.lead_source,
      lost_reason: editForm.stage === "Lost" ? editForm.lost_reason.trim() : "",
      notes: editForm.notes.trim(),
    });
    setEditingDeal(false);
  }

  async function handleDropOnStage(stage: DealStage) {
    setDragOverStage(null);
    if (!dragDealId) return;
    const deal = deals.find((d) => d.id === dragDealId);
    setDragDealId(null);
    if (!deal || deal.stage === stage) return;
    await updateDeal(deal.id, {
      stage,
      probability: STAGE_PROB[stage],
    });
  }

  async function handleCreateInvoiceFromDeal(deal: Deal) {
    const nextNum = `INV-${new Date().getFullYear()}-${String(invoices.length + 101).padStart(
      3,
      "0"
    )}`;
    await createInvoice({
      invoice_number: nextNum,
      client_id: deal.client_id,
      project_id: deal.project_id ?? null,
      amount: deal.value,
      currency: deal.currency,
      status: "Draft",
      issue_date: todayISO(),
      due_date: addDaysISO(15),
      paid_date: "",
      payment_terms: "Net 15",
      tax_rate: 0,
      line_items: [
        {
          id: `li_${Date.now().toString(36)}`,
          description: deal.title,
          quantity: 1,
          unit_price: deal.value,
        },
      ],
      notes: `Generated from won deal: ${deal.title}`,
    });
    router.push("/invoices");
  }

  function handleExportCsv() {
    downloadCsv(
      `solvane-pipeline-${todayISO()}.csv`,
      [
        "Deal Title",
        "Client",
        "Service Line",
        "Stage",
        "Value",
        "Currency",
        "Probability %",
        "Owner",
        "Expected Close",
        "Lead Source",
      ],
      filtered.map((d) => [
        d.title,
        d.client_name ?? "",
        d.service_line,
        d.stage,
        d.value,
        d.currency,
        d.probability,
        d.owner_name ?? "",
        d.expected_close_date,
        d.lead_source ?? "",
      ])
    );
    showToast(`Exported ${filtered.length} deal(s) to CSV`);
  }

  return (
    <div className="space-y-7">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs">
            <span className="text-[var(--text-secondary)]">Open: </span>
            <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
              {formatMoney(openUsd, "USD")}
            </span>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs">
            <span className="text-[var(--text-secondary)]">Weighted: </span>
            <span className="font-mono font-semibold text-[#4f46e5] tabular-nums">
              {formatMoney(weightedUsd, "USD")}
            </span>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs">
            <span className="text-[var(--text-secondary)]">Win Rate: </span>
            <span className="font-mono font-semibold text-emerald-500 tabular-nums">
              {winRate}%
            </span>
          </div>
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] focus:border-[#4f46e5] focus:outline-none"
          >
            <option value="All">All Service Lines</option>
            {SERVICE_LINES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {filtered.length > 0 && (
            <Button variant="secondary" onClick={handleExportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          )}
          <div className="flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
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
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                viewMode === "table"
                  ? "bg-[var(--invert-bg)] text-[var(--invert-text)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>
          <Button
            variant="indigo"
            onClick={() => {
              setForm((prev) => ({
                ...prev,
                client_id: prev.client_id || clients[0]?.id || "",
                owner_id: prev.owner_id || currentEmployee?.id || employees[0]?.id || "",
              }));
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Deal
          </Button>
        </div>
      </div>

      {deals.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No deals in your pipeline yet"
          description="Create your first opportunity to track deal stages, weighted revenue forecast, and one-click project conversion."
          action={
            <Button
              variant="indigo"
              onClick={() => {
                setForm((prev) => ({
                  ...prev,
                  client_id: prev.client_id || clients[0]?.id || "",
                  owner_id: prev.owner_id || currentEmployee?.id || employees[0]?.id || "",
                }));
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add First Deal
            </Button>
          }
        />
      ) : viewMode === "board" ? (
        <div className="flex gap-5 overflow-x-auto pb-4">
          {STAGES.map((stage) => {
            const stageDeals = filtered.filter((d) => d.stage === stage);
            const stageUsd = stageDeals.reduce((s, d) => s + toUSD(d.value, d.currency), 0);
            const isOver = dragOverStage === stage;
            return (
              <div
                key={stage}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverStage !== stage) setDragOverStage(stage);
                }}
                onDragLeave={() => {
                  if (dragOverStage === stage) setDragOverStage(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOnStage(stage);
                }}
                className={`flex min-w-[285px] flex-1 flex-col rounded-2xl border p-4 transition-colors ${
                  isOver
                    ? "border-[#4f46e5] bg-[var(--accent-soft)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                }`}
              >
                <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {stage}
                      </span>
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)] tabular-nums">
                        {stageDeals.length}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                      {formatMoney(stageUsd, "USD")}
                    </p>
                  </div>
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    {STAGE_PROB[stage]}%
                  </span>
                </div>

                <div className="flex-1 space-y-3.5">
                  {stageDeals.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--border-subtle)] py-8 text-center text-xs text-[var(--text-muted)]">
                      Drop deal here
                    </div>
                  ) : (
                    stageDeals.map((deal) => {
                      const overdue =
                        deal.stage !== "Won" &&
                        deal.stage !== "Lost" &&
                        isPastDue(deal.expected_close_date);
                      return (
                        <div
                          key={deal.id}
                          draggable
                          onDragStart={() => setDragDealId(deal.id)}
                          onDragEnd={() => {
                            setDragDealId(null);
                            setDragOverStage(null);
                          }}
                          className="cursor-grab active:cursor-grabbing"
                        >
                          <Card className="p-4 hover:border-[var(--border-strong)] transition-colors">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#4f46e5]">
                                {deal.service_line}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openDealDrawer(deal, false)}
                                  className="text-[var(--text-muted)] hover:text-[#4f46e5] cursor-pointer"
                                  title="Open deal details"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(deal)}
                                  className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                                  title="Delete deal"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => openDealDrawer(deal, false)}
                              className="mt-2 text-left text-sm font-semibold text-[var(--text-primary)] leading-snug hover:text-[#4f46e5] cursor-pointer"
                            >
                              {deal.title}
                            </button>
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">
                              {deal.client_name}
                            </p>

                            <div className="mt-4 flex items-center justify-between">
                              <span className="font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                                {formatMoney(deal.value, deal.currency)}
                              </span>
                              <span
                                className={`text-[11px] tabular-nums ${
                                  overdue ? "text-rose-500 font-medium" : "text-[var(--text-muted)]"
                                }`}
                              >
                                {deal.probability}% •{" "}
                                {formatShortDate(deal.expected_close_date)}
                              </span>
                            </div>

                            {deal.next_action && (
                              <p className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                                {deal.next_action}
                              </p>
                            )}

                            <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                              <select
                                value={deal.stage}
                                onChange={(e) =>
                                  updateDeal(deal.id, {
                                    stage: e.target.value as DealStage,
                                    probability: STAGE_PROB[e.target.value as DealStage],
                                  })
                                }
                                className="h-8 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[11px] text-[var(--text-primary)] focus:border-[#4f46e5] focus:outline-none"
                              >
                                {STAGES.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                              {deal.stage === "Won" && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (deal.project_id) {
                                      router.push("/projects");
                                    } else {
                                      await convertDealToProject(deal);
                                      router.push("/projects");
                                    }
                                  }}
                                  title={
                                    deal.project_id
                                      ? "View linked project"
                                      : "Convert to Project"
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#4f46e5] px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-indigo-500 cursor-pointer"
                                >
                                  <ArrowRightCircle className="h-3.5 w-3.5" />
                                  {deal.project_id ? "Project" : "Launch"}
                                </button>
                              )}
                            </div>
                          </Card>
                        </div>
                      );
                    })
                  )}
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
                  <th className="px-5 py-4">Opportunity</th>
                  <th className="px-5 py-4">Client</th>
                  <th className="px-5 py-4">Service</th>
                  <th className="px-5 py-4">Stage</th>
                  <th className="px-5 py-4">Value</th>
                  <th className="px-5 py-4">Owner</th>
                  <th className="px-5 py-4">Target Close</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((deal) => (
                  <tr
                    key={deal.id}
                    onClick={() => openDealDrawer(deal, false)}
                    className="hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <td className="px-5 py-4 font-semibold text-[var(--text-primary)]">
                      {deal.title}
                    </td>
                    <td className="px-5 py-4 text-[var(--text-secondary)]">
                      {deal.client_name}
                    </td>
                    <td className="px-5 py-4 text-[var(--text-secondary)]">
                      {deal.service_line}
                    </td>
                    <td className="px-5 py-4">
                      <Badge>{deal.stage}</Badge>
                    </td>
                    <td className="px-5 py-4 font-mono font-medium text-[var(--text-primary)] tabular-nums">
                      {formatMoney(deal.value, deal.currency)}
                    </td>
                    <td className="px-5 py-4 text-[var(--text-secondary)]">
                      {deal.owner_name}
                    </td>
                    <td className="px-5 py-4 text-[var(--text-secondary)]">
                      {formatShortDate(deal.expected_close_date)}
                    </td>
                    <td
                      className="px-5 py-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(deal)}
                        className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Deal Detail & Edit Drawer */}
      <Drawer
        open={Boolean(selectedDeal)}
        onClose={() => {
          setSelectedDealId(null);
          setEditingDeal(false);
        }}
        title={selectedDeal?.title ?? ""}
        subtitle={
          selectedDeal
            ? `${selectedDeal.client_name} • ${selectedDeal.service_line}`
            : ""
        }
        headerActions={
          selectedDeal && (
            <Button
              size="sm"
              variant={editingDeal ? "secondary" : "indigo"}
              onClick={() => {
                if (!editingDeal) setEditForm(buildDealEdit(selectedDeal));
                setEditingDeal((p) => !p);
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
              {editingDeal ? "Cancel" : "Edit Deal"}
            </Button>
          )
        }
      >
        {selectedDeal &&
          (editingDeal && editForm ? (
            <form onSubmit={handleSaveDealEdit} className="space-y-4">
              <Field label="Deal Title">
                <input
                  required
                  className={inputCls}
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                />
              </Field>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Client Account">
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
                    {SERVICE_LINES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Stage">
                  <select
                    className={inputCls}
                    value={editForm.stage}
                    onChange={(e) => {
                      const nextStage = e.target.value as DealStage;
                      setEditForm({
                        ...editForm,
                        stage: nextStage,
                        probability: String(STAGE_PROB[nextStage]),
                      });
                    }}
                  >
                    {STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Probability (%)">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className={inputCls}
                    value={editForm.probability}
                    onChange={(e) =>
                      setEditForm({ ...editForm, probability: e.target.value })
                    }
                  />
                </Field>
                <Field label="Lead Source">
                  <select
                    className={inputCls}
                    value={editForm.lead_source}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        lead_source: e.target.value as LeadSource,
                      })
                    }
                  >
                    {LEAD_SOURCES.map((ls) => (
                      <option key={ls} value={ls}>
                        {ls}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Deal Value">
                  <input
                    type="number"
                    min="0"
                    className={inputCls}
                    value={editForm.value}
                    onChange={(e) => setEditForm({ ...editForm, value: e.target.value })}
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
                <Field label="Deal Owner">
                  <select
                    className={inputCls}
                    value={editForm.owner_id}
                    onChange={(e) => setEditForm({ ...editForm, owner_id: e.target.value })}
                  >
                    <option value="">Unassigned</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Expected Close Date">
                  <input
                    type="date"
                    className={inputCls}
                    value={editForm.expected_close_date}
                    onChange={(e) =>
                      setEditForm({ ...editForm, expected_close_date: e.target.value })
                    }
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Next Action">
                  <input
                    className={inputCls}
                    value={editForm.next_action}
                    onChange={(e) =>
                      setEditForm({ ...editForm, next_action: e.target.value })
                    }
                  />
                </Field>
                <Field label="Next Action Date">
                  <input
                    type="date"
                    className={inputCls}
                    value={editForm.next_action_date}
                    onChange={(e) =>
                      setEditForm({ ...editForm, next_action_date: e.target.value })
                    }
                  />
                </Field>
              </div>
              {editForm.stage === "Lost" && (
                <Field label="Lost Reason">
                  <input
                    className={inputCls}
                    placeholder="e.g., Budget constraints, timing, competitor"
                    value={editForm.lost_reason}
                    onChange={(e) =>
                      setEditForm({ ...editForm, lost_reason: e.target.value })
                    }
                  />
                </Field>
              )}
              <Field label="Deal Notes">
                <textarea
                  rows={3}
                  className={textareaCls}
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                />
              </Field>
              <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setEditingDeal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="indigo">
                  <Save className="h-4 w-4" />
                  Save Deal
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                  <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Deal Value
                  </p>
                  <p className="mt-1 font-mono text-base font-semibold text-[var(--text-primary)] tabular-nums">
                    {formatMoney(selectedDeal.value, selectedDeal.currency)}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                  <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Weighted
                  </p>
                  <p className="mt-1 font-mono text-base font-semibold text-[#4f46e5] tabular-nums">
                    {formatMoney(
                      toUSD(selectedDeal.value, selectedDeal.currency) *
                        (selectedDeal.probability / 100),
                      "USD"
                    )}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                  <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Win Prob.
                  </p>
                  <p className="mt-1 font-mono text-base font-semibold text-emerald-500 tabular-nums">
                    {selectedDeal.probability}%
                  </p>
                </div>
              </div>

              <Field label="Pipeline Stage">
                <select
                  className={inputCls}
                  value={selectedDeal.stage}
                  onChange={(e) => {
                    const nextStage = e.target.value as DealStage;
                    updateDeal(selectedDeal.id, {
                      stage: nextStage,
                      probability: STAGE_PROB[nextStage],
                    });
                  }}
                >
                  {STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s} ({STAGE_PROB[s]}%)
                    </option>
                  ))}
                </select>
              </Field>

              <Card className="p-5 space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Deal Owner</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {selectedDeal.owner_name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Expected Close</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {formatShortDate(selectedDeal.expected_close_date)}
                  </span>
                </div>
                {selectedDeal.lead_source && (
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Lead Source</span>
                    <Badge tone="sky">{selectedDeal.lead_source}</Badge>
                  </div>
                )}
                {selectedDeal.next_action && (
                  <div className="border-t border-[var(--border-subtle)] pt-3">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      Next Action{" "}
                      {selectedDeal.next_action_date
                        ? `• ${formatShortDate(selectedDeal.next_action_date)}`
                        : ""}
                    </p>
                    <p className="mt-1 text-[var(--text-primary)]">
                      {selectedDeal.next_action}
                    </p>
                  </div>
                )}
                {selectedDeal.lost_reason && (
                  <div className="border-t border-[var(--border-subtle)] pt-3">
                    <p className="text-[10px] uppercase tracking-wider text-rose-500">
                      Lost Reason
                    </p>
                    <p className="mt-1 text-[var(--text-primary)]">
                      {selectedDeal.lost_reason}
                    </p>
                  </div>
                )}
                {selectedDeal.notes && (
                  <div className="border-t border-[var(--border-subtle)] pt-3">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      Notes
                    </p>
                    <p className="mt-1 whitespace-pre-line text-[var(--text-secondary)]">
                      {selectedDeal.notes}
                    </p>
                  </div>
                )}
              </Card>

              {selectedDeal.stage === "Won" && (
                <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4 space-y-3">
                  <p className="text-xs font-semibold text-emerald-500">
                    Deal Won — Next Workflows
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="indigo"
                      onClick={async () => {
                        if (selectedDeal.project_id) {
                          router.push("/projects");
                        } else {
                          await convertDealToProject(selectedDeal);
                          router.push("/projects");
                        }
                      }}
                    >
                      <ArrowRightCircle className="h-3.5 w-3.5" />
                      {selectedDeal.project_id
                        ? "Open Linked Project"
                        : "Convert to Project"}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleCreateInvoiceFromDeal(selectedDeal)}
                    >
                      <Receipt className="h-3.5 w-3.5 text-emerald-500" />
                      Create Draft Invoice
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex justify-between border-t border-[var(--border-subtle)] pt-5">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setDeleteTarget(selectedDeal)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Deal
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setSelectedDealId(null)}
                >
                  Close
                </Button>
              </div>
            </div>
          ))}
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Opportunity?"
        message={`Remove "${deleteTarget?.title ?? ""}" from the sales pipeline? This cannot be undone.`}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteDeal(deleteTarget.id);
            if (selectedDealId === deleteTarget.id) setSelectedDealId(null);
          }
        }}
      />

      {/* New Deal Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Sales Opportunity"
        subtitle="Track a new client deal through your sales pipeline"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Deal Title">
            <input
              required
              className={inputCls}
              placeholder="e.g., Fleet Dispatch & Warehouse ERP Phase 2"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Client Account">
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
                {SERVICE_LINES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Deal Value">
              <input
                type="number"
                required
                min="0"
                className={inputCls}
                placeholder="15000"
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
              />
            </Field>
            <Field label="Currency">
              <select
                className={inputCls}
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value as Currency })}
              >
                <option value="USD">USD ($)</option>
                <option value="PKR">PKR</option>
                <option value="GBP">GBP (£)</option>
                <option value="AED">AED</option>
              </select>
            </Field>
            <Field label="Stage">
              <select
                className={inputCls}
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value as DealStage })}
              >
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Deal Owner">
              <select
                className={inputCls}
                value={form.owner_id}
                onChange={(e) => setForm({ ...form, owner_id: e.target.value })}
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Expected Close Date">
              <input
                type="date"
                className={inputCls}
                value={form.expected_close_date}
                onChange={(e) =>
                  setForm({ ...form, expected_close_date: e.target.value })
                }
              />
            </Field>
            <Field label="Lead Source">
              <select
                className={inputCls}
                value={form.lead_source}
                onChange={(e) =>
                  setForm({ ...form, lead_source: e.target.value as LeadSource })
                }
              >
                {LEAD_SOURCES.map((ls) => (
                  <option key={ls} value={ls}>
                    {ls}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Next Action">
              <input
                className={inputCls}
                placeholder="e.g., Send technical proposal & milestone quote"
                value={form.next_action}
                onChange={(e) => setForm({ ...form, next_action: e.target.value })}
              />
            </Field>
            <Field label="Next Action Date">
              <input
                type="date"
                className={inputCls}
                value={form.next_action_date}
                onChange={(e) => setForm({ ...form, next_action_date: e.target.value })}
              />
            </Field>
          </div>

          <Field label="Notes">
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
              Create Deal
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
