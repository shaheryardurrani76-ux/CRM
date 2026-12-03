"use client";

import React, { useMemo, useState } from "react";
import { Armchair, BookOpen, Laptop, Plus, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  ConfirmDialog,
  Field,
  Modal,
  inputCls,
  textareaCls,
} from "./ui";
import { useCrm } from "./CrmContext";
import { formatMoney, todayISO, toUSD } from "@/lib/format";
import type { AssetCondition, AssetKind, Currency, OfficeAsset } from "@/lib/types";

export function AssetsView() {
  const { store, searchQuery, createAsset, updateAsset, deleteAsset } = useCrm();
  const assets = store?.assets ?? [];
  const employees = store?.employees ?? [];

  const [activeKind, setActiveKind] = useState<AssetKind>("Asset");
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<OfficeAsset | null>(null);

  const [form, setForm] = useState({
    kind: "Asset" as AssetKind,
    name: "",
    category: "",
    serial_or_url: "",
    assigned_to: "Shared Office",
    location: "Main Office",
    condition: "New" as AssetCondition,
    value: "",
    currency: "USD" as Currency,
    purchase_date: todayISO(),
    notes: "",
  });

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assets.filter((a) => {
      if (a.kind !== activeKind) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.assigned_to.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q)
      );
    });
  }, [assets, activeKind, searchQuery]);

  const totalAssetsUsd = assets
    .filter((a) => a.kind === "Asset")
    .reduce((s, a) => s + toUSD(a.value, a.currency), 0);
  const totalFurnitureUsd = assets
    .filter((a) => a.kind === "Furniture")
    .reduce((s, a) => s + toUSD(a.value, a.currency), 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    await createAsset({
      kind: form.kind,
      name: form.name.trim(),
      category:
        form.category.trim() ||
        (form.kind === "Asset"
          ? "Hardware"
          : form.kind === "Furniture"
          ? "Seating & Desks"
          : "SOP / Tooling"),
      serial_or_url: form.serial_or_url.trim(),
      assigned_to: form.assigned_to.trim() || "Shared Office",
      location: form.location.trim() || "Main Office",
      condition: form.condition,
      value: Number(form.value || 0),
      currency: form.currency,
      purchase_date: form.purchase_date,
      notes: form.notes.trim(),
    });
    setForm((prev) => ({
      ...prev,
      name: "",
      category: "",
      serial_or_url: "",
      value: "",
      notes: "",
    }));
    setModalOpen(false);
  }

  return (
    <div className="space-y-8">
      {/* Top Inventory Value Cards */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        <Card className="p-6">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>IT Assets &amp; Hardware</span>
            <Laptop className="h-4 w-4 text-[#4f46e5]" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {assets.filter((a) => a.kind === "Asset").length} items
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Est. value {formatMoney(totalAssetsUsd, "USD")}
          </p>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Office Furniture &amp; Fixtures</span>
            <Armchair className="h-4 w-4 text-[#4f46e5]" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {assets.filter((a) => a.kind === "Furniture").length} items
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Est. value {formatMoney(totalFurnitureUsd, "USD")}
          </p>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Company Resources &amp; Docs</span>
            <BookOpen className="h-4 w-4 text-[#4f46e5]" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {assets.filter((a) => a.kind === "Resource").length} resources
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Domains, brand kits, SOPs, accounts
          </p>
        </Card>
      </div>

      {/* Tabs + Add */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
          {(
            [
              { kind: "Asset", label: "IT Assets" },
              { kind: "Furniture", label: "Furniture" },
              { kind: "Resource", label: "Resources" },
            ] as const
          ).map((t) => (
            <button
              key={t.kind}
              type="button"
              onClick={() => setActiveKind(t.kind)}
              className={`rounded-lg px-4 py-2 text-xs font-medium cursor-pointer transition-colors ${
                activeKind === t.kind
                  ? "bg-[var(--invert-bg)] text-[var(--invert-text)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t.label} ({assets.filter((a) => a.kind === t.kind).length})
            </button>
          ))}
        </div>

        <Button
          variant="indigo"
          onClick={() => {
            setForm((prev) => ({ ...prev, kind: activeKind }));
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add {activeKind}
        </Button>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <Card className="p-12 text-center text-xs text-[var(--text-muted)]">
          No {activeKind.toLowerCase()} records added yet. Click &ldquo;Add {activeKind}
          &rdquo; to register your office inventory.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3.5">Item &amp; Category</th>
                  <th className="px-5 py-3.5">
                    {activeKind === "Resource" ? "URL / Reference" : "Serial / Tag"}
                  </th>
                  <th className="px-5 py-3.5">Assigned / Location</th>
                  {activeKind !== "Resource" && <th className="px-5 py-3.5">Condition</th>}
                  <th className="px-5 py-3.5">Value</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--bg-hover)]">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-[var(--text-primary)]">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {item.category}
                      </p>
                    </td>
                    <td className="px-5 py-4 font-mono text-[11px] text-[var(--text-secondary)]">
                      {item.serial_or_url || "—"}
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-[var(--text-primary)]">{item.assigned_to}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {item.location}
                      </p>
                    </td>
                    {activeKind !== "Resource" && (
                      <td className="px-5 py-4">
                        <select
                          value={item.condition}
                          onChange={(e) =>
                            updateAsset(item.id, {
                              condition: e.target.value as AssetCondition,
                            })
                          }
                          className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--text-primary)]"
                        >
                          <option value="New">New</option>
                          <option value="Good">Good</option>
                          <option value="Needs Repair">Needs Repair</option>
                          <option value="Retired">Retired</option>
                        </select>
                      </td>
                    )}
                    <td className="px-5 py-4 font-mono font-medium text-[var(--text-primary)] tabular-nums">
                      {item.value > 0 ? formatMoney(item.value, item.currency) : "—"}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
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
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Remove Inventory Item?"
        message={`Remove "${deleteTarget?.name ?? ""}" from office inventory?`}
        onConfirm={async () => {
          if (deleteTarget) await deleteAsset(deleteTarget.id);
        }}
      />

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Register ${form.kind}`}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Record Type">
              <select
                className={inputCls}
                value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value as AssetKind })}
              >
                <option value="Asset">IT Asset / Hardware</option>
                <option value="Furniture">Office Furniture</option>
                <option value="Resource">Company Resource / Tool</option>
              </select>
            </Field>
            <Field label="Name">
              <input
                required
                className={inputCls}
                placeholder={
                  form.kind === "Asset"
                    ? "e.g., MacBook Pro M3"
                    : form.kind === "Furniture"
                    ? "e.g., Executive Mesh Chair"
                    : "e.g., Brand Kit / Capability Deck"
                }
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Category">
              <input
                className={inputCls}
                placeholder="Laptop / Desk / Domain / Hosting"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </Field>
            <Field
              label={form.kind === "Resource" ? "URL / Reference" : "Serial Number / Tag"}
            >
              <input
                className={inputCls}
                value={form.serial_or_url}
                onChange={(e) => setForm({ ...form, serial_or_url: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Assigned To">
              <input
                list="employee-suggestions"
                className={inputCls}
                value={form.assigned_to}
                onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
              />
              <datalist id="employee-suggestions">
                <option value="Shared Office" />
                {employees.map((e) => (
                  <option key={e.id} value={e.name} />
                ))}
              </datalist>
            </Field>
            <Field label="Office Room / Location">
              <input
                className={inputCls}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Value / Cost">
              <input
                type="number"
                className={inputCls}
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
                <option value="USD">USD</option>
                <option value="PKR">PKR</option>
                <option value="GBP">GBP</option>
                <option value="AED">AED</option>
              </select>
            </Field>
            <Field label="Condition">
              <select
                className={inputCls}
                value={form.condition}
                onChange={(e) =>
                  setForm({ ...form, condition: e.target.value as AssetCondition })
                }
              >
                <option value="New">New</option>
                <option value="Good">Good</option>
                <option value="Needs Repair">Needs Repair</option>
              </select>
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
              Save {form.kind}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
