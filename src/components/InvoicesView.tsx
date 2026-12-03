"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Plus,
  Printer,
  Receipt,
  Send,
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
import { makeId } from "@/lib/firestore-service";
import type { Currency, Invoice, InvoiceLineItem, InvoiceStatus } from "@/lib/types";

const INVOICE_STATUSES: InvoiceStatus[] = ["Draft", "Sent", "Overdue", "Paid"];

function effectiveInvoiceStatus(inv: Invoice): string {
  if (inv.status === "Sent" && isPastDue(inv.due_date)) return "Overdue";
  return inv.status;
}

export function InvoicesView() {
  const { store, searchQuery, createInvoice, updateInvoice, deleteInvoice, showToast } =
    useCrm();

  const invoices = store?.invoices ?? [];
  const clients = store?.clients ?? [];
  const projects = store?.projects ?? [];

  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);

  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([
    { id: "li_init", description: "Project Milestone / Services", quantity: 1, unit_price: 0 },
  ]);
  const [form, setForm] = useState({
    client_id: clients[0]?.id ?? "",
    project_id: "",
    currency: "USD" as Currency,
    status: "Sent" as InvoiceStatus,
    issue_date: todayISO(),
    due_date: addDaysISO(15),
    payment_terms: "Net 15",
    tax_rate: "0",
    discount: "0",
    notes: "",
  });

  const subtotal = lineItems.reduce(
    (s, item) => s + Number(item.quantity || 0) * Number(item.unit_price || 0),
    0
  );
  const taxAmt = subtotal * (Number(form.tax_rate || 0) / 100);
  const discountAmt = Number(form.discount || 0);
  const computedTotal = Math.max(0, Math.round((subtotal + taxAmt - discountAmt) * 100) / 100);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      const eff = effectiveInvoiceStatus(inv);
      if (statusFilter !== "All" && eff !== statusFilter && inv.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        inv.invoice_number.toLowerCase().includes(q) ||
        (inv.client_name ?? "").toLowerCase().includes(q) ||
        (inv.project_name ?? "").toLowerCase().includes(q) ||
        inv.notes.toLowerCase().includes(q)
      );
    });
  }, [invoices, searchQuery, statusFilter]);

  const paidUsd = invoices
    .filter((i) => i.status === "Paid")
    .reduce((s, i) => s + toUSD(i.amount, i.currency), 0);
  const sentUsd = invoices
    .filter((i) => i.status === "Sent" && !isPastDue(i.due_date))
    .reduce((s, i) => s + toUSD(i.amount, i.currency), 0);
  const overdueUsd = invoices
    .filter((i) => i.status === "Overdue" || (i.status === "Sent" && isPastDue(i.due_date)))
    .reduce((s, i) => s + toUSD(i.amount, i.currency), 0);

  const selectedInvoice = invoices.find((i) => i.id === selectedId) ?? null;
  const selectedClient = selectedInvoice
    ? clients.find((c) => c.id === selectedInvoice.client_id) ?? null
    : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clientId = form.client_id || clients[0]?.id;
    if (!clientId || computedTotal <= 0) return;
    const nextNum = `INV-${new Date().getFullYear()}-${String(
      invoices.length + 101
    ).padStart(3, "0")}`;
    await createInvoice({
      invoice_number: nextNum,
      client_id: clientId,
      project_id: form.project_id || null,
      amount: computedTotal,
      currency: form.currency,
      status: form.status,
      issue_date: form.issue_date,
      due_date: form.due_date,
      paid_date: form.status === "Paid" ? form.issue_date : "",
      line_items: lineItems.filter((li) => li.description.trim() || li.unit_price > 0),
      tax_rate: Number(form.tax_rate || 0),
      discount: Number(form.discount || 0),
      payment_terms: form.payment_terms,
      notes: form.notes.trim(),
    });
    setLineItems([
      { id: makeId("li"), description: "Project Milestone / Services", quantity: 1, unit_price: 0 },
    ]);
    setForm((prev) => ({ ...prev, tax_rate: "0", discount: "0", notes: "" }));
    setModalOpen(false);
  }

  function handleExportCsv() {
    downloadCsv(
      `solvane-invoices-${todayISO()}.csv`,
      [
        "Invoice #",
        "Client",
        "Project",
        "Amount",
        "Currency",
        "Status",
        "Issue Date",
        "Due Date",
        "Paid Date",
      ],
      filtered.map((inv) => [
        inv.invoice_number,
        inv.client_name ?? "",
        inv.project_name || "Retainer",
        inv.amount,
        inv.currency,
        effectiveInvoiceStatus(inv),
        inv.issue_date,
        inv.due_date,
        inv.paid_date,
      ])
    );
    showToast(`Exported ${filtered.length} invoice(s) to CSV`);
  }

  return (
    <div className="space-y-7">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        <Card className="p-7">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Collected Revenue (USD eq.)
          </p>
          <p className="mt-3 font-mono text-3xl font-semibold text-emerald-500 tabular-nums">
            {formatMoney(paidUsd, "USD")}
          </p>
        </Card>
        <Card className="p-7">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Awaiting Payment (USD eq.)
          </p>
          <p className="mt-3 font-mono text-3xl font-semibold text-[#4f46e5] tabular-nums">
            {formatMoney(sentUsd, "USD")}
          </p>
        </Card>
        <Card className="p-7">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Overdue Receivables (USD eq.)
          </p>
          <p className="mt-3 font-mono text-3xl font-semibold text-rose-500 tabular-nums">
            {formatMoney(overdueUsd, "USD")}
          </p>
        </Card>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {["All", ...INVOICE_STATUSES].map((st) => {
            const count =
              st === "All"
                ? invoices.length
                : invoices.filter((i) => effectiveInvoiceStatus(i) === st).length;
            return (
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
                {st} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          {filtered.length > 0 && (
            <Button variant="secondary" onClick={handleExportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          )}
          <Button
            variant="indigo"
            onClick={() => {
              const firstClient = clients[0];
              setForm((p) => ({
                ...p,
                client_id: p.client_id || firstClient?.id || "",
                currency: firstClient?.currency ?? p.currency,
              }));
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Issue Invoice
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={invoices.length === 0 ? "No invoices issued yet" : "No matching invoices"}
          description={
            invoices.length === 0
              ? "Issue itemized client invoices, track due dates, and export printable PDF statements."
              : "Try switching status filters or clearing your search query."
          }
          action={
            invoices.length === 0 ? (
              <Button variant="indigo" onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Issue First Invoice
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3.5">Invoice &amp; Due</th>
                  <th className="px-5 py-3.5">Client &amp; Project</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((inv) => {
                  const effStatus = effectiveInvoiceStatus(inv);
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => setSelectedId(inv.id)}
                      className="hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <td className="px-5 py-4 whitespace-nowrap">
                        <p className="font-mono font-semibold text-[var(--text-primary)]">
                          {inv.invoice_number}
                        </p>
                        <p
                          className={`text-[11px] ${
                            effStatus === "Overdue"
                              ? "text-rose-500 font-medium"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          Due {formatShortDate(inv.due_date)}
                        </p>
                      </td>
                      <td className="px-5 py-4 max-w-[260px]">
                        <p className="truncate font-medium text-[var(--text-primary)]">
                          {inv.client_name}
                        </p>
                        <p className="truncate text-[11px] text-[var(--text-muted)]">
                          {inv.project_name || "General Retainer"}
                        </p>
                      </td>
                      <td className="px-5 py-4 font-mono font-semibold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                        {formatMoney(inv.amount, inv.currency)}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <Badge>{effStatus}</Badge>
                      </td>
                      <td
                        className="px-5 py-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-2">
                          {inv.status === "Draft" && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => updateInvoice(inv.id, { status: "Sent" })}
                            >
                              <Send className="h-3 w-3" />
                              Send
                            </Button>
                          )}
                          {inv.status !== "Paid" && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                updateInvoice(inv.id, {
                                  status: "Paid",
                                  paid_date: todayISO(),
                                })
                              }
                            >
                              <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                              Mark Paid
                            </Button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(inv)}
                            className="p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Printable Invoice Detail Drawer */}
      <Drawer
        open={Boolean(selectedInvoice)}
        onClose={() => setSelectedId(null)}
        title={selectedInvoice?.invoice_number ?? ""}
        subtitle={
          selectedInvoice
            ? `${selectedInvoice.client_name} • Issued ${formatShortDate(
                selectedInvoice.issue_date
              )}`
            : ""
        }
        maxWidth="max-w-2xl"
        headerActions={
          selectedInvoice && (
            <Button size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </Button>
          )
        }
      >
        {selectedInvoice && (
          <div className="space-y-6">
            {/* Quick Status Bar */}
            <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
              <div className="flex items-center gap-2">
                <Badge>{effectiveInvoiceStatus(selectedInvoice)}</Badge>
                {selectedInvoice.paid_date && (
                  <span className="text-[11px] text-emerald-500">
                    Paid on {formatShortDate(selectedInvoice.paid_date)}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedInvoice.status === "Draft" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => updateInvoice(selectedInvoice.id, { status: "Sent" })}
                  >
                    <Send className="h-3.5 w-3.5" />
                    Mark Sent
                  </Button>
                )}
                {selectedInvoice.status === "Sent" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      updateInvoice(selectedInvoice.id, { status: "Overdue" })
                    }
                  >
                    <AlertCircle className="h-3.5 w-3.5 text-rose-500" />
                    Mark Overdue
                  </Button>
                )}
                {selectedInvoice.status !== "Paid" && (
                  <Button
                    size="sm"
                    variant="indigo"
                    onClick={() =>
                      updateInvoice(selectedInvoice.id, {
                        status: "Paid",
                        paid_date: todayISO(),
                      })
                    }
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Paid
                  </Button>
                )}
              </div>
            </div>

            {/* Printable Invoice Sheet */}
            <div className="print-only-sheet rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-7 space-y-6">
              <div className="flex items-start justify-between border-b border-[var(--border-subtle)] pb-5">
                <div>
                  <p className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                    Solvane Technologies
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    B2B Engineering, ERP &amp; Growth Studio
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#4f46e5]">
                    Invoice
                  </p>
                  <p className="mt-1 font-mono text-base font-bold text-[var(--text-primary)]">
                    {selectedInvoice.invoice_number}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6 text-xs">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Bill To
                  </p>
                  <p className="mt-1 font-semibold text-[var(--text-primary)]">
                    {selectedInvoice.client_name}
                  </p>
                  {selectedClient && (
                    <>
                      <p className="text-[var(--text-secondary)]">
                        {selectedClient.contact_name}
                      </p>
                      <p className="text-[var(--text-muted)]">
                        {selectedClient.city}, {selectedClient.country}
                      </p>
                      {selectedClient.email && (
                        <p className="text-[var(--text-muted)]">{selectedClient.email}</p>
                      )}
                    </>
                  )}
                </div>
                <div className="space-y-1.5 text-right">
                  <div>
                    <span className="text-[var(--text-muted)]">Issue Date: </span>
                    <span className="font-medium text-[var(--text-primary)]">
                      {formatShortDate(selectedInvoice.issue_date)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Due Date: </span>
                    <span className="font-medium text-[var(--text-primary)]">
                      {formatShortDate(selectedInvoice.due_date)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Terms: </span>
                    <span className="font-medium text-[var(--text-primary)]">
                      {selectedInvoice.payment_terms || "Net 15"}
                    </span>
                  </div>
                  {selectedInvoice.project_name && (
                    <div>
                      <span className="text-[var(--text-muted)]">Project: </span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {selectedInvoice.project_name}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Line Items Table */}
              <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-4 py-3 text-right">Qty</th>
                      <th className="px-4 py-3 text-right">Rate</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {(selectedInvoice.line_items && selectedInvoice.line_items.length > 0
                      ? selectedInvoice.line_items
                      : [
                          {
                            id: "single",
                            description:
                              selectedInvoice.project_name ||
                              selectedInvoice.notes ||
                              "Professional Services",
                            quantity: 1,
                            unit_price: selectedInvoice.amount,
                          },
                        ]
                    ).map((li) => (
                      <tr key={li.id}>
                        <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                          {li.description}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                          {li.quantity}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                          {formatMoney(li.unit_price, selectedInvoice.currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-[var(--text-primary)]">
                          {formatMoney(
                            li.quantity * li.unit_price,
                            selectedInvoice.currency
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <div className="w-64 space-y-2 text-xs">
                  {Number(selectedInvoice.tax_rate || 0) > 0 && (
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <span>Tax ({selectedInvoice.tax_rate}%)</span>
                      <span>Included</span>
                    </div>
                  )}
                  {Number(selectedInvoice.discount || 0) > 0 && (
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <span>Discount</span>
                      <span className="font-mono">
                        -{formatMoney(Number(selectedInvoice.discount), selectedInvoice.currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2 text-sm font-bold text-[var(--text-primary)]">
                    <span>Total Due</span>
                    <span className="font-mono tabular-nums text-[#4f46e5]">
                      {formatMoney(selectedInvoice.amount, selectedInvoice.currency)}
                    </span>
                  </div>
                </div>
              </div>

              {selectedInvoice.notes && (
                <div className="border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-secondary)]">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Notes
                  </p>
                  <p className="mt-1">{selectedInvoice.notes}</p>
                </div>
              )}
            </div>

            <div className="no-print flex justify-between border-t border-[var(--border-subtle)] pt-4">
              <Button
                variant="danger"
                size="sm"
                onClick={() => setDeleteTarget(selectedInvoice)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Invoice
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setSelectedId(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Invoice?"
        message={`Permanently delete invoice ${deleteTarget?.invoice_number ?? ""}?`}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteInvoice(deleteTarget.id);
            if (selectedId === deleteTarget.id) setSelectedId(null);
          }
        }}
      />

      {/* Issue Invoice Modal with Line Items */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Issue Client Invoice"
        subtitle="Build an itemized invoice across USD, PKR, GBP, or AED"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Client Account">
              <select
                required
                className={inputCls}
                value={form.client_id}
                onChange={(e) => {
                  const cid = e.target.value;
                  const cli = clients.find((c) => c.id === cid);
                  setForm({
                    ...form,
                    client_id: cid,
                    currency: cli?.currency ?? form.currency,
                  });
                }}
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
            <Field label="Project (Optional)">
              <select
                className={inputCls}
                value={form.project_id}
                onChange={(e) => setForm({ ...form, project_id: e.target.value })}
              >
                <option value="">General Retainer</option>
                {projects
                  .filter((p) => !form.client_id || p.client_id === form.client_id)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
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
            <Field label="Initial Status">
              <select
                className={inputCls}
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as InvoiceStatus })
                }
              >
                <option value="Draft">Draft</option>
                <option value="Sent">Sent</option>
                <option value="Paid">Paid</option>
              </select>
            </Field>
            <Field label="Issue Date">
              <input
                type="date"
                className={inputCls}
                value={form.issue_date}
                onChange={(e) => setForm({ ...form, issue_date: e.target.value })}
              />
            </Field>
            <Field label="Due Date">
              <input
                type="date"
                className={inputCls}
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              />
            </Field>
          </div>

          {/* Line Items */}
          <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                Line Items
              </span>
              <button
                type="button"
                onClick={() =>
                  setLineItems((prev) => [
                    ...prev,
                    { id: makeId("li"), description: "", quantity: 1, unit_price: 0 },
                  ])
                }
                className="text-xs font-medium text-[#4f46e5] hover:underline cursor-pointer"
              >
                + Add Line Item
              </button>
            </div>
            {lineItems.map((item, idx) => (
              <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
                <input
                  required
                  className={`${inputCls} col-span-6`}
                  placeholder="Service or milestone description"
                  value={item.description}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((li, i) =>
                        i === idx ? { ...li, description: e.target.value } : li
                      )
                    )
                  }
                />
                <input
                  type="number"
                  min="1"
                  className={`${inputCls} col-span-2`}
                  placeholder="Qty"
                  value={item.quantity}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((li, i) =>
                        i === idx ? { ...li, quantity: Number(e.target.value || 1) } : li
                      )
                    )
                  }
                />
                <input
                  type="number"
                  min="0"
                  required
                  className={`${inputCls} col-span-3`}
                  placeholder="Rate"
                  value={item.unit_price || ""}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((li, i) =>
                        i === idx
                          ? { ...li, unit_price: Number(e.target.value || 0) }
                          : li
                      )
                    )
                  }
                />
                <button
                  type="button"
                  disabled={lineItems.length === 1}
                  onClick={() =>
                    setLineItems((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="col-span-1 flex justify-center text-[var(--text-muted)] hover:text-rose-500 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Payment Terms">
              <select
                className={inputCls}
                value={form.payment_terms}
                onChange={(e) => setForm({ ...form, payment_terms: e.target.value })}
              >
                <option value="Due on Receipt">Due on Receipt</option>
                <option value="Net 7">Net 7</option>
                <option value="Net 15">Net 15</option>
                <option value="Net 30">Net 30</option>
              </select>
            </Field>
            <Field label="Tax Rate (%)">
              <input
                type="number"
                min="0"
                step="0.1"
                className={inputCls}
                value={form.tax_rate}
                onChange={(e) => setForm({ ...form, tax_rate: e.target.value })}
              />
            </Field>
            <Field label={`Discount (${form.currency})`}>
              <input
                type="number"
                min="0"
                className={inputCls}
                value={form.discount}
                onChange={(e) => setForm({ ...form, discount: e.target.value })}
              />
            </Field>
          </div>

          <Field label="Invoice Notes / Bank Instructions">
            <textarea
              rows={2}
              className={textareaCls}
              placeholder="Wire instructions, milestone reference, or thank you note..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>

          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
            <div className="text-xs">
              <span className="text-[var(--text-secondary)]">Invoice Total: </span>
              <span className="font-mono text-base font-bold text-[#4f46e5] tabular-nums">
                {formatMoney(computedTotal, form.currency)}
              </span>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="indigo" disabled={computedTotal <= 0}>
                Create Invoice
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
