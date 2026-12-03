"use client";

import React, { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Download, Plus, Trash2, Wallet } from "lucide-react";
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
import { downloadCsv, formatMoney, formatShortDate, todayISO, toUSD } from "@/lib/format";
import type { Currency, Expense, ExpenseCategory, Investment, InvestmentType } from "@/lib/types";

const EXPENSE_CATS: ExpenseCategory[] = [
  "Office Rent & Utilities",
  "Software & Cloud",
  "Payroll & Contractors",
  "Marketing & Ads",
  "Equipment & Supplies",
  "Travel & Operations",
];

const INVESTMENT_TYPES: InvestmentType[] = [
  "Founder Capital",
  "Equipment & CapEx",
  "Product R&D",
  "Marketing Growth",
  "External / Angel",
];

export function FinanceView() {
  const {
    store,
    currentEmployee,
    searchQuery,
    createExpense,
    deleteExpense,
    createInvestment,
    deleteInvestment,
    showToast,
  } = useCrm();

  const expenses = store?.expenses ?? [];
  const investments = store?.investments ?? [];
  const invoices = store?.invoices ?? [];

  const [tab, setTab] = useState<"expenses" | "investments">("expenses");
  const [expModalOpen, setExpModalOpen] = useState(false);
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [deleteExpTarget, setDeleteExpTarget] = useState<Expense | null>(null);
  const [deleteInvTarget, setDeleteInvTarget] = useState<Investment | null>(null);

  const [expForm, setExpForm] = useState({
    title: "",
    category: "Office Rent & Utilities" as ExpenseCategory,
    amount: "",
    currency: "USD" as Currency,
    date: todayISO(),
    paid_by: currentEmployee?.name || "Company Account",
    recurring: false,
    notes: "",
  });

  const [invForm, setInvForm] = useState({
    title: "",
    investment_type: "Founder Capital" as InvestmentType,
    investor_name: currentEmployee?.name || "Founders",
    amount: "",
    currency: "USD" as Currency,
    date: todayISO(),
    notes: "",
  });

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter(
      (e) =>
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.paid_by.toLowerCase().includes(q)
    );
  }, [expenses, searchQuery]);

  const filteredInvestments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return investments.filter(
      (i) =>
        !q ||
        i.title.toLowerCase().includes(q) ||
        i.investor_name.toLowerCase().includes(q) ||
        i.investment_type.toLowerCase().includes(q)
    );
  }, [investments, searchQuery]);

  const totalExpensesUsd = expenses.reduce(
    (s, e) => s + toUSD(e.amount, e.currency),
    0
  );
  const totalInvestmentsUsd = investments.reduce(
    (s, i) => s + toUSD(i.amount, i.currency),
    0
  );
  const collectedRevUsd = invoices
    .filter((i) => i.status === "Paid")
    .reduce((s, i) => s + toUSD(i.amount, i.currency), 0);

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!expForm.title.trim() || !expForm.amount) return;
    await createExpense({
      title: expForm.title.trim(),
      category: expForm.category,
      amount: Number(expForm.amount),
      currency: expForm.currency,
      date: expForm.date,
      paid_by: expForm.paid_by.trim() || "Company",
      recurring: expForm.recurring,
      notes: expForm.notes.trim(),
    });
    setExpForm((prev) => ({ ...prev, title: "", amount: "", notes: "" }));
    setExpModalOpen(false);
  }

  async function handleAddInvestment(e: React.FormEvent) {
    e.preventDefault();
    if (!invForm.title.trim() || !invForm.amount) return;
    await createInvestment({
      title: invForm.title.trim(),
      investment_type: invForm.investment_type,
      investor_name: invForm.investor_name.trim() || "Founders",
      amount: Number(invForm.amount),
      currency: invForm.currency,
      date: invForm.date,
      notes: invForm.notes.trim(),
    });
    setInvForm((prev) => ({ ...prev, title: "", amount: "", notes: "" }));
    setInvModalOpen(false);
  }

  function handleExportCsv() {
    if (tab === "expenses") {
      downloadCsv(
        `solvane-expenses-${todayISO()}.csv`,
        ["Date", "Description", "Category", "Paid By", "Amount", "Currency", "Recurring", "Notes"],
        filteredExpenses.map((e) => [
          e.date,
          e.title,
          e.category,
          e.paid_by,
          e.amount,
          e.currency,
          e.recurring ? "Monthly" : "One-Time",
          e.notes,
        ])
      );
      showToast(`Exported ${filteredExpenses.length} expense(s) to CSV`);
    } else {
      downloadCsv(
        `solvane-capital-${todayISO()}.csv`,
        ["Date", "Title", "Type", "Source", "Amount", "Currency", "Notes"],
        filteredInvestments.map((i) => [
          i.date,
          i.title,
          i.investment_type,
          i.investor_name,
          i.amount,
          i.currency,
          i.notes,
        ])
      );
      showToast(`Exported ${filteredInvestments.length} capital record(s) to CSV`);
    }
  }

  return (
    <div className="space-y-8">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        <Card className="p-7">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Operating Expenses (USD eq.)</span>
            <ArrowDownRight className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold text-[var(--text-primary)] tabular-nums">
            {formatMoney(totalExpensesUsd, "USD")}
          </p>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            {expenses.length} recorded expense entries
          </p>
        </Card>

        <Card className="p-7">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Capital &amp; Investments (USD eq.)</span>
            <ArrowUpRight className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold text-[var(--text-primary)] tabular-nums">
            {formatMoney(totalInvestmentsUsd, "USD")}
          </p>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            {investments.length} capital injections &amp; capex
          </p>
        </Card>

        <Card className="p-7">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Net Capital + Revenue vs. Spend</span>
            <Wallet className="h-4 w-4 text-[#4f46e5]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold text-[#4f46e5] tabular-nums">
            {formatMoney(totalInvestmentsUsd + collectedRevUsd - totalExpensesUsd, "USD")}
          </p>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            Includes {formatMoney(collectedRevUsd, "USD")} collected invoices
          </p>
        </Card>
      </div>

      {/* Tab Switcher + Action */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
          <button
            type="button"
            onClick={() => setTab("expenses")}
            className={`rounded-lg px-4 py-2 text-xs font-medium cursor-pointer transition-colors ${
              tab === "expenses"
                ? "bg-[var(--invert-bg)] text-[var(--invert-text)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Operating Expenses ({filteredExpenses.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("investments")}
            className={`rounded-lg px-4 py-2 text-xs font-medium cursor-pointer transition-colors ${
              tab === "investments"
                ? "bg-[var(--invert-bg)] text-[var(--invert-text)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Capital &amp; Investments ({filteredInvestments.length})
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          {((tab === "expenses" && filteredExpenses.length > 0) ||
            (tab === "investments" && filteredInvestments.length > 0)) && (
            <Button variant="secondary" onClick={handleExportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          )}
          <Button
            variant="indigo"
            onClick={() =>
              tab === "expenses" ? setExpModalOpen(true) : setInvModalOpen(true)
            }
          >
            <Plus className="h-4 w-4" />
            {tab === "expenses" ? "Record Expense" : "Record Capital"}
          </Button>
        </div>
      </div>

      {/* Tables */}
      {tab === "expenses" ? (
        filteredExpenses.length === 0 ? (
          <Card className="p-12 text-center text-xs text-[var(--text-muted)]">
            No expenses recorded yet. Click &ldquo;Record Expense&rdquo; to track office
            rent, subscriptions, or operational spend.
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-3.5">Date</th>
                    <th className="px-5 py-3.5">Description</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Paid By</th>
                    <th className="px-5 py-3.5">Amount</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredExpenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-[var(--bg-hover)]">
                      <td className="px-5 py-4 text-[var(--text-secondary)] whitespace-nowrap">
                        {formatShortDate(exp.date)}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[var(--text-primary)]">
                          {exp.title}
                        </p>
                        {exp.notes && (
                          <p className="text-[11px] text-[var(--text-muted)]">{exp.notes}</p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <Badge>{exp.category}</Badge>
                      </td>
                      <td className="px-5 py-4 text-[var(--text-secondary)]">
                        {exp.paid_by}
                      </td>
                      <td className="px-5 py-4 font-mono font-semibold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                        {formatMoney(exp.amount, exp.currency)}
                        {exp.recurring && (
                          <span className="ml-1.5 text-[10px] font-normal text-[#4f46e5]">
                            /mo
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => setDeleteExpTarget(exp)}
                          className="p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : filteredInvestments.length === 0 ? (
        <Card className="p-12 text-center text-xs text-[var(--text-muted)]">
          No capital entries recorded yet. Click &ldquo;Record Capital&rdquo; to log founder
          capital or strategic allocations.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Description</th>
                  <th className="px-5 py-3.5">Type</th>
                  <th className="px-5 py-3.5">Source / Partner</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredInvestments.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[var(--bg-hover)]">
                    <td className="px-5 py-4 text-[var(--text-secondary)] whitespace-nowrap">
                      {formatShortDate(inv.date)}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-[var(--text-primary)]">{inv.title}</p>
                      {inv.notes && (
                        <p className="text-[11px] text-[var(--text-muted)]">{inv.notes}</p>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <Badge tone="indigo">{inv.investment_type}</Badge>
                    </td>
                    <td className="px-5 py-4 text-[var(--text-secondary)]">
                      {inv.investor_name}
                    </td>
                    <td className="px-5 py-4 font-mono font-semibold text-emerald-500 tabular-nums whitespace-nowrap">
                      {formatMoney(inv.amount, inv.currency)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteInvTarget(inv)}
                        className="p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(deleteExpTarget)}
        onClose={() => setDeleteExpTarget(null)}
        title="Delete Expense?"
        message={`Remove expense "${deleteExpTarget?.title ?? ""}"?`}
        onConfirm={async () => {
          if (deleteExpTarget) await deleteExpense(deleteExpTarget.id);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteInvTarget)}
        onClose={() => setDeleteInvTarget(null)}
        title="Delete Capital Entry?"
        message={`Remove capital entry "${deleteInvTarget?.title ?? ""}"?`}
        onConfirm={async () => {
          if (deleteInvTarget) await deleteInvestment(deleteInvTarget.id);
        }}
      />

      {/* Expense Modal */}
      <Modal
        open={expModalOpen}
        onClose={() => setExpModalOpen(false)}
        title="Record Operating Expense"
      >
        <form onSubmit={handleAddExpense} className="space-y-4">
          <Field label="Expense Title">
            <input
              required
              className={inputCls}
              placeholder="e.g., Cloud Hosting & Infrastructure"
              value={expForm.title}
              onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Category">
              <select
                className={inputCls}
                value={expForm.category}
                onChange={(e) =>
                  setExpForm({ ...expForm, category: e.target.value as ExpenseCategory })
                }
              >
                {EXPENSE_CATS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Paid By">
              <input
                className={inputCls}
                value={expForm.paid_by}
                onChange={(e) => setExpForm({ ...expForm, paid_by: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Amount">
              <input
                type="number"
                required
                className={inputCls}
                value={expForm.amount}
                onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
              />
            </Field>
            <Field label="Currency">
              <select
                className={inputCls}
                value={expForm.currency}
                onChange={(e) =>
                  setExpForm({ ...expForm, currency: e.target.value as Currency })
                }
              >
                <option value="USD">USD</option>
                <option value="PKR">PKR</option>
                <option value="GBP">GBP</option>
                <option value="AED">AED</option>
              </select>
            </Field>
            <Field label="Date">
              <input
                type="date"
                className={inputCls}
                value={expForm.date}
                onChange={(e) => setExpForm({ ...expForm, date: e.target.value })}
              />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={expForm.recurring}
              onChange={(e) => setExpForm({ ...expForm, recurring: e.target.checked })}
              className="accent-[#4f46e5]"
            />
            Recurring monthly expense
          </label>
          <Field label="Notes">
            <textarea
              rows={2}
              className={textareaCls}
              value={expForm.notes}
              onChange={(e) => setExpForm({ ...expForm, notes: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setExpModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="indigo">
              Save Expense
            </Button>
          </div>
        </form>
      </Modal>

      {/* Investment Modal */}
      <Modal
        open={invModalOpen}
        onClose={() => setInvModalOpen(false)}
        title="Record Investment / Capital"
      >
        <form onSubmit={handleAddInvestment} className="space-y-4">
          <Field label="Capital Title">
            <input
              required
              className={inputCls}
              placeholder="e.g., Operating Reserve & Studio CapEx"
              value={invForm.title}
              onChange={(e) => setInvForm({ ...invForm, title: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Type">
              <select
                className={inputCls}
                value={invForm.investment_type}
                onChange={(e) =>
                  setInvForm({
                    ...invForm,
                    investment_type: e.target.value as InvestmentType,
                  })
                }
              >
                {INVESTMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Partner / Investor">
              <input
                className={inputCls}
                value={invForm.investor_name}
                onChange={(e) => setInvForm({ ...invForm, investor_name: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Amount">
              <input
                type="number"
                required
                className={inputCls}
                value={invForm.amount}
                onChange={(e) => setInvForm({ ...invForm, amount: e.target.value })}
              />
            </Field>
            <Field label="Currency">
              <select
                className={inputCls}
                value={invForm.currency}
                onChange={(e) =>
                  setInvForm({ ...invForm, currency: e.target.value as Currency })
                }
              >
                <option value="USD">USD</option>
                <option value="PKR">PKR</option>
                <option value="GBP">GBP</option>
                <option value="AED">AED</option>
              </select>
            </Field>
            <Field label="Date">
              <input
                type="date"
                className={inputCls}
                value={invForm.date}
                onChange={(e) => setInvForm({ ...invForm, date: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Notes">
            <textarea
              rows={2}
              className={textareaCls}
              value={invForm.notes}
              onChange={(e) => setInvForm({ ...invForm, notes: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setInvModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="indigo">
              Save Capital Entry
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
