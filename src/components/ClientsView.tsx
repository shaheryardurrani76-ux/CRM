"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Building2,
  Calendar,
  Download,
  ExternalLink,
  Globe,
  Mail,
  MessageSquarePlus,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Save,
  Trash2,
  UserPlus,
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
import {
  downloadCsv,
  formatMoney,
  formatShortDate,
  isPastDue,
  todayISO,
  toUSD,
} from "@/lib/format";
import { makeId } from "@/lib/firestore-service";
import type {
  Client,
  ClientContact,
  ClientStatus,
  ClientTier,
  Currency,
  InteractionType,
  LeadSource,
} from "@/lib/types";

const CLIENT_STATUSES: ClientStatus[] = ["Active", "Prospect", "Paused", "Churned"];
const CLIENT_TIERS: ClientTier[] = ["Enterprise", "Retainer", "Growth", "One-Time"];
const LEAD_SOURCES: LeadSource[] = [
  "Inbound Web",
  "Referral",
  "LinkedIn",
  "Outbound",
  "Partner",
  "Upwork / Clutch",
  "Event",
];
const INTERACTION_TYPES: InteractionType[] = [
  "Call",
  "Email",
  "Meeting",
  "Proposal",
  "Note",
];

function buildClientEditForm(c: Client) {
  return {
    company_name: c.company_name,
    contact_name: c.contact_name,
    email: c.email,
    phone: c.phone,
    website: c.website ?? "",
    country: c.country,
    city: c.city,
    industry: c.industry,
    tier: c.tier,
    status: c.status,
    currency: c.currency,
    lead_source: (c.lead_source ?? "Inbound Web") as LeadSource,
    account_owner_id: c.account_owner_id ?? "",
    follow_up_date: c.follow_up_date ?? "",
    notes: c.notes,
  };
}

export function ClientsView() {
  const router = useRouter();
  const {
    store,
    currentEmployee,
    searchQuery,
    createClient,
    updateClient,
    deleteClient,
    createInteraction,
    deleteInteraction,
    showToast,
  } = useCrm();

  const clients = store?.clients ?? [];
  const deals = store?.deals ?? [];
  const projects = store?.projects ?? [];
  const invoices = store?.invoices ?? [];
  const employees = store?.employees ?? [];
  const interactions = store?.interactions ?? [];

  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<ReturnType<typeof buildClientEditForm> | null>(
    null
  );
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Secondary contact form inside Client 360
  const [addingContact, setAddingContact] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: "",
    role: "",
    email: "",
    phone: "",
  });

  // Interaction log form inside Client 360
  const [intForm, setIntForm] = useState({
    type: "Call" as InteractionType,
    summary: "",
    outcome: "",
    date: todayISO(),
  });

  const [form, setForm] = useState({
    company_name: "",
    contact_name: "",
    email: "",
    phone: "",
    website: "",
    country: "Pakistan",
    city: "Karachi",
    industry: "",
    tier: "Growth" as ClientTier,
    status: "Active" as ClientStatus,
    currency: "USD" as Currency,
    lead_source: "Inbound Web" as LeadSource,
    account_owner_id: "",
    follow_up_date: "",
    notes: "",
  });

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.company_name.toLowerCase().includes(q) ||
        c.contact_name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q)
      );
    });
  }, [clients, searchQuery, statusFilter]);

  const selectedClient = clients.find((c) => c.id === selectedId) ?? null;
  const clientInteractions = useMemo(
    () =>
      selectedClient
        ? interactions.filter((i) => i.client_id === selectedClient.id)
        : [],
    [interactions, selectedClient]
  );

  function openClientDrawer(client: Client) {
    setSelectedId(client.id);
    setEditing(false);
    setEditForm(buildClientEditForm(client));
    setAddingContact(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.company_name.trim() || !form.contact_name.trim()) return;
    await createClient({
      ...form,
      company_name: form.company_name.trim(),
      contact_name: form.contact_name.trim(),
      website: form.website.trim(),
      account_owner_id: form.account_owner_id || null,
    });
    setForm((prev) => ({
      ...prev,
      company_name: "",
      contact_name: "",
      email: "",
      phone: "",
      website: "",
      industry: "",
      follow_up_date: "",
      notes: "",
    }));
    setModalOpen(false);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClient || !editForm) return;
    await updateClient(selectedClient.id, {
      ...editForm,
      company_name: editForm.company_name.trim(),
      contact_name: editForm.contact_name.trim(),
      website: editForm.website.trim(),
      account_owner_id: editForm.account_owner_id || null,
    });
    setEditing(false);
  }

  async function handleAddContact(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClient || !contactForm.name.trim()) return;
    const nextContacts: ClientContact[] = [
      ...(selectedClient.contacts ?? []),
      {
        id: makeId("cnt"),
        name: contactForm.name.trim(),
        role: contactForm.role.trim() || "Stakeholder",
        email: contactForm.email.trim(),
        phone: contactForm.phone.trim(),
      },
    ];
    await updateClient(selectedClient.id, { contacts: nextContacts });
    setContactForm({ name: "", role: "", email: "", phone: "" });
    setAddingContact(false);
  }

  async function handleRemoveContact(contactId: string) {
    if (!selectedClient) return;
    const nextContacts = (selectedClient.contacts ?? []).filter(
      (c) => c.id !== contactId
    );
    await updateClient(selectedClient.id, { contacts: nextContacts });
  }

  async function handleAddInteraction(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClient || !intForm.summary.trim()) return;
    await createInteraction({
      client_id: selectedClient.id,
      type: intForm.type,
      summary: intForm.summary.trim(),
      outcome: intForm.outcome.trim(),
      actor_name: currentEmployee?.name || "Admin",
      date: intForm.date,
    });
    setIntForm((prev) => ({ ...prev, summary: "", outcome: "" }));
  }

  function handleExportCsv() {
    downloadCsv(
      `solvane-clients-${todayISO()}.csv`,
      [
        "Company",
        "Primary Contact",
        "Email",
        "Phone",
        "City",
        "Country",
        "Industry",
        "Tier",
        "Status",
        "Currency",
        "Lead Source",
      ],
      filtered.map((c) => [
        c.company_name,
        c.contact_name,
        c.email,
        c.phone,
        c.city,
        c.country,
        c.industry,
        c.tier,
        c.status,
        c.currency,
        c.lead_source ?? "",
      ])
    );
    showToast(`Exported ${filtered.length} client(s) to CSV`);
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {["All", ...CLIENT_STATUSES].map((st) => {
            const count =
              st === "All"
                ? clients.length
                : clients.filter((c) => c.status === st).length;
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
              setForm((prev) => ({
                ...prev,
                account_owner_id: prev.account_owner_id || currentEmployee?.id || "",
              }));
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Client
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={clients.length === 0 ? "No client accounts yet" : "No matching clients"}
          description={
            clients.length === 0
              ? "Add your first prospect or client account to track stakeholders, deals, projects, and invoices."
              : "Adjust your filter or search query to see other client accounts."
          }
          action={
            clients.length === 0 ? (
              <Button variant="indigo" onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Add First Client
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
                  <th className="px-6 py-4">Account</th>
                  <th className="px-6 py-4">Primary Contact</th>
                  <th className="px-6 py-4">Location</th>
                  <th className="px-6 py-4">Tier</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Follow-Up</th>
                  <th className="px-6 py-4">Billed (USD)</th>
                  <th className="px-6 py-4 text-right">Currency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((client) => {
                  const billedUsd = invoices
                    .filter((i) => i.client_id === client.id && i.status === "Paid")
                    .reduce((s, i) => s + toUSD(i.amount, i.currency), 0);
                  const followUpDue =
                    client.follow_up_date && isPastDue(client.follow_up_date);
                  return (
                    <tr
                      key={client.id}
                      onClick={() => openClientDrawer(client)}
                      className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                    >
                      <td className="px-6 py-4">
                        <p className="text-sm font-semibold text-[var(--text-primary)]">
                          {client.company_name}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {client.industry || "General"}
                          {client.lead_source ? ` • ${client.lead_source}` : ""}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-medium text-[var(--text-primary)]">
                          {client.contact_name}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {client.email || client.phone || "—"}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-[var(--text-secondary)]">
                        {client.city}, {client.country}
                      </td>
                      <td className="px-6 py-4">
                        <Badge>{client.tier}</Badge>
                      </td>
                      <td className="px-6 py-4">
                        <Badge>{client.status}</Badge>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {client.follow_up_date ? (
                          <span
                            className={`text-[11px] font-medium ${
                              followUpDue ? "text-rose-500" : "text-[var(--text-secondary)]"
                            }`}
                          >
                            {formatShortDate(client.follow_up_date)}
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 font-mono font-medium text-[var(--text-primary)] tabular-nums">
                        {formatMoney(billedUsd, "USD")}
                      </td>
                      <td className="px-6 py-4 text-right font-mono font-medium text-[#4f46e5]">
                        {client.currency}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Client 360 Drawer */}
      <Drawer
        open={Boolean(selectedClient)}
        onClose={() => {
          setSelectedId(null);
          setEditing(false);
        }}
        title={selectedClient?.company_name ?? ""}
        subtitle={
          selectedClient
            ? `${selectedClient.industry || "Client Account"} • ${selectedClient.city}, ${selectedClient.country}`
            : ""
        }
        headerActions={
          selectedClient && (
            <Button
              size="sm"
              variant={editing ? "secondary" : "indigo"}
              onClick={() => {
                if (!editing) {
                  setEditForm(buildClientEditForm(selectedClient));
                }
                setEditing((p) => !p);
              }}
            >
              {editing ? (
                <>
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </>
              ) : (
                <>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Account
                </>
              )}
            </Button>
          )
        }
      >
        {selectedClient &&
          (editing && editForm ? (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Company Name">
                  <input
                    required
                    className={inputCls}
                    value={editForm.company_name}
                    onChange={(e) =>
                      setEditForm({ ...editForm, company_name: e.target.value })
                    }
                  />
                </Field>
                <Field label="Primary Contact">
                  <input
                    required
                    className={inputCls}
                    value={editForm.contact_name}
                    onChange={(e) =>
                      setEditForm({ ...editForm, contact_name: e.target.value })
                    }
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Email">
                  <input
                    type="email"
                    className={inputCls}
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  />
                </Field>
                <Field label="Phone">
                  <input
                    className={inputCls}
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Website">
                  <input
                    className={inputCls}
                    placeholder="https://..."
                    value={editForm.website}
                    onChange={(e) => setEditForm({ ...editForm, website: e.target.value })}
                  />
                </Field>
                <Field label="Industry">
                  <input
                    className={inputCls}
                    value={editForm.industry}
                    onChange={(e) => setEditForm({ ...editForm, industry: e.target.value })}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="City">
                  <input
                    className={inputCls}
                    value={editForm.city}
                    onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                  />
                </Field>
                <Field label="Country">
                  <input
                    className={inputCls}
                    value={editForm.country}
                    onChange={(e) => setEditForm({ ...editForm, country: e.target.value })}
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Status">
                  <select
                    className={inputCls}
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm({ ...editForm, status: e.target.value as ClientStatus })
                    }
                  >
                    {CLIENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Tier">
                  <select
                    className={inputCls}
                    value={editForm.tier}
                    onChange={(e) =>
                      setEditForm({ ...editForm, tier: e.target.value as ClientTier })
                    }
                  >
                    {CLIENT_TIERS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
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
                <Field label="Account Owner">
                  <select
                    className={inputCls}
                    value={editForm.account_owner_id}
                    onChange={(e) =>
                      setEditForm({ ...editForm, account_owner_id: e.target.value })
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
                <Field label="Next Follow-Up Date">
                  <input
                    type="date"
                    className={inputCls}
                    value={editForm.follow_up_date}
                    onChange={(e) =>
                      setEditForm({ ...editForm, follow_up_date: e.target.value })
                    }
                  />
                </Field>
              </div>
              <Field label="Account Notes">
                <textarea
                  rows={3}
                  className={textareaCls}
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                />
              </Field>
              <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
                <Button type="button" variant="secondary" onClick={() => setEditing(false)}>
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
              {/* Account 360 KPIs */}
              {(() => {
                const cDeals = deals.filter((d) => d.client_id === selectedClient.id);
                const cProjects = projects.filter(
                  (p) => p.client_id === selectedClient.id
                );
                const cInvoices = invoices.filter(
                  (i) => i.client_id === selectedClient.id
                );
                const paidTotal = cInvoices
                  .filter((i) => i.status === "Paid")
                  .reduce((s, i) => s + toUSD(i.amount, i.currency), 0);
                const openPipe = cDeals
                  .filter((d) => d.stage !== "Won" && d.stage !== "Lost")
                  .reduce((s, d) => s + toUSD(d.value, d.currency), 0);

                return (
                  <>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                        <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                          Lifetime Billed
                        </p>
                        <p className="mt-1 font-mono text-base font-semibold text-emerald-500 tabular-nums">
                          {formatMoney(paidTotal, "USD")}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                        <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                          Open Pipeline
                        </p>
                        <p className="mt-1 font-mono text-base font-semibold text-[#4f46e5] tabular-nums">
                          {formatMoney(openPipe, "USD")}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                        <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                          Projects
                        </p>
                        <p className="mt-1 font-mono text-base font-semibold text-[var(--text-primary)] tabular-nums">
                          {cProjects.length}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <Field label="Account Status">
                        <select
                          className={inputCls}
                          value={selectedClient.status}
                          onChange={(e) =>
                            updateClient(selectedClient.id, {
                              status: e.target.value as ClientStatus,
                            })
                          }
                        >
                          {CLIENT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Client Tier">
                        <select
                          className={inputCls}
                          value={selectedClient.tier}
                          onChange={(e) =>
                            updateClient(selectedClient.id, {
                              tier: e.target.value as ClientTier,
                            })
                          }
                        >
                          {CLIENT_TIERS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>

                    <Card className="p-5 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 text-[var(--text-primary)]">
                          <Building2 className="h-4 w-4 text-[#4f46e5]" />
                          <span className="font-semibold">
                            {selectedClient.contact_name}
                          </span>
                        </div>
                        {selectedClient.lead_source && (
                          <Badge tone="sky">{selectedClient.lead_source}</Badge>
                        )}
                      </div>
                      {selectedClient.email && (
                        <div className="flex items-center gap-2.5 text-[var(--text-secondary)]">
                          <Mail className="h-4 w-4 text-[var(--text-muted)]" />
                          <a
                            href={`mailto:${selectedClient.email}`}
                            className="hover:text-[#4f46e5] hover:underline"
                          >
                            {selectedClient.email}
                          </a>
                        </div>
                      )}
                      {selectedClient.phone && (
                        <div className="flex items-center gap-2.5 text-[var(--text-secondary)]">
                          <Phone className="h-4 w-4 text-[var(--text-muted)]" />
                          <span>{selectedClient.phone}</span>
                        </div>
                      )}
                      {selectedClient.website && (
                        <div className="flex items-center gap-2.5 text-[var(--text-secondary)]">
                          <ExternalLink className="h-4 w-4 text-[var(--text-muted)]" />
                          <a
                            href={selectedClient.website}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#4f46e5] hover:underline truncate"
                          >
                            {selectedClient.website}
                          </a>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--text-secondary)]">
                        <div className="flex items-center gap-2">
                          <Globe className="h-4 w-4 text-[var(--text-muted)]" />
                          <span>
                            Currency:{" "}
                            <strong className="text-[var(--text-primary)]">
                              {selectedClient.currency}
                            </strong>
                          </span>
                        </div>
                        {selectedClient.follow_up_date && (
                          <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-[#4f46e5]" />
                            <span>
                              Follow-up: {formatShortDate(selectedClient.follow_up_date)}
                            </span>
                          </div>
                        )}
                      </div>
                      {selectedClient.notes && (
                        <p className="mt-2 border-t border-[var(--border-subtle)] pt-3 text-[var(--text-secondary)]">
                          {selectedClient.notes}
                        </p>
                      )}
                    </Card>

                    {/* Quick Jump Actions */}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => router.push("/pipeline")}
                      >
                        <Briefcase className="h-3.5 w-3.5 text-[#4f46e5]" />
                        Open Pipeline
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => router.push("/invoices")}
                      >
                        <Receipt className="h-3.5 w-3.5 text-emerald-500" />
                        Billing &amp; Invoices
                      </Button>
                    </div>

                    {/* Stakeholders / Contacts */}
                    <div className="border-t border-[var(--border-subtle)] pt-5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Stakeholders ({selectedClient.contacts?.length ?? 0})
                        </h4>
                        <button
                          type="button"
                          onClick={() => setAddingContact((p) => !p)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#4f46e5] hover:underline cursor-pointer"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          {addingContact ? "Close" : "Add Contact"}
                        </button>
                      </div>

                      {addingContact && (
                        <form
                          onSubmit={handleAddContact}
                          className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 sm:grid-cols-2"
                        >
                          <input
                            required
                            className={inputCls}
                            placeholder="Full Name"
                            value={contactForm.name}
                            onChange={(e) =>
                              setContactForm({ ...contactForm, name: e.target.value })
                            }
                          />
                          <input
                            className={inputCls}
                            placeholder="Title / Role (e.g., Finance)"
                            value={contactForm.role}
                            onChange={(e) =>
                              setContactForm({ ...contactForm, role: e.target.value })
                            }
                          />
                          <input
                            type="email"
                            className={inputCls}
                            placeholder="Email"
                            value={contactForm.email}
                            onChange={(e) =>
                              setContactForm({ ...contactForm, email: e.target.value })
                            }
                          />
                          <div className="flex gap-2">
                            <input
                              className={inputCls}
                              placeholder="Phone"
                              value={contactForm.phone}
                              onChange={(e) =>
                                setContactForm({ ...contactForm, phone: e.target.value })
                              }
                            />
                            <Button type="submit" size="sm" variant="indigo">
                              Save
                            </Button>
                          </div>
                        </form>
                      )}

                      {(selectedClient.contacts?.length ?? 0) > 0 && (
                        <div className="mt-2.5 space-y-2">
                          {selectedClient.contacts?.map((cnt) => (
                            <div
                              key={cnt.id}
                              className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs"
                            >
                              <div>
                                <p className="font-semibold text-[var(--text-primary)]">
                                  {cnt.name}{" "}
                                  <span className="font-normal text-[var(--text-muted)]">
                                    • {cnt.role}
                                  </span>
                                </p>
                                <p className="text-[11px] text-[var(--text-secondary)]">
                                  {[cnt.email, cnt.phone].filter(Boolean).join(" • ") ||
                                    "—"}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveContact(cnt.id)}
                                className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Communication & Follow-Up Log */}
                    <div className="border-t border-[var(--border-subtle)] pt-5">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Communication Log ({clientInteractions.length})
                      </h4>
                      <form
                        onSubmit={handleAddInteraction}
                        className="mt-3 space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5"
                      >
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            className={inputCls}
                            value={intForm.type}
                            onChange={(e) =>
                              setIntForm({
                                ...intForm,
                                type: e.target.value as InteractionType,
                              })
                            }
                          >
                            {INTERACTION_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <input
                            type="date"
                            className={inputCls}
                            value={intForm.date}
                            onChange={(e) =>
                              setIntForm({ ...intForm, date: e.target.value })
                            }
                          />
                        </div>
                        <input
                          required
                          className={inputCls}
                          placeholder="Summary of call, email, or meeting..."
                          value={intForm.summary}
                          onChange={(e) =>
                            setIntForm({ ...intForm, summary: e.target.value })
                          }
                        />
                        <div className="flex gap-2">
                          <input
                            className={inputCls}
                            placeholder="Outcome / next step (optional)"
                            value={intForm.outcome}
                            onChange={(e) =>
                              setIntForm({ ...intForm, outcome: e.target.value })
                            }
                          />
                          <Button type="submit" variant="indigo">
                            <MessageSquarePlus className="h-4 w-4" />
                            Log
                          </Button>
                        </div>
                      </form>

                      <div className="mt-3 space-y-2">
                        {clientInteractions.length === 0 ? (
                          <p className="text-xs text-[var(--text-muted)]">
                            No calls, emails, or meetings logged yet.
                          </p>
                        ) : (
                          clientInteractions.map((item) => (
                            <div
                              key={item.id}
                              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <Badge>{item.type}</Badge>
                                  <span className="text-[11px] text-[var(--text-muted)]">
                                    {formatShortDate(item.date)} • {item.actor_name}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => deleteInteraction(item.id)}
                                  className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <p className="mt-2 text-[var(--text-primary)]">
                                {item.summary}
                              </p>
                              {item.outcome && (
                                <p className="mt-1 text-[11px] text-[#4f46e5]">
                                  Outcome: {item.outcome}
                                </p>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Linked Records */}
                    <div className="border-t border-[var(--border-subtle)] pt-5 space-y-4">
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Projects ({cProjects.length})
                        </h4>
                        <div className="mt-2 space-y-2">
                          {cProjects.map((p) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 text-xs"
                            >
                              <span className="font-medium text-[var(--text-primary)]">
                                {p.name}
                              </span>
                              <Badge>{p.status}</Badge>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Deals ({cDeals.length})
                        </h4>
                        <div className="mt-2 space-y-2">
                          {cDeals.map((d) => (
                            <div
                              key={d.id}
                              className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 text-xs"
                            >
                              <div>
                                <p className="font-medium text-[var(--text-primary)]">
                                  {d.title}
                                </p>
                                <p className="font-mono text-[11px] text-[var(--text-muted)]">
                                  {formatMoney(d.value, d.currency)}
                                </p>
                              </div>
                              <Badge>{d.stage}</Badge>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Invoices ({cInvoices.length})
                        </h4>
                        <div className="mt-2 space-y-2">
                          {cInvoices.map((inv) => (
                            <div
                              key={inv.id}
                              className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 text-xs"
                            >
                              <span className="font-mono text-[var(--text-primary)]">
                                {inv.invoice_number}
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[var(--text-primary)]">
                                  {formatMoney(inv.amount, inv.currency)}
                                </span>
                                <Badge>{inv.status}</Badge>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-between border-t border-[var(--border-subtle)] pt-5">
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setConfirmDeleteOpen(true)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete Account
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedId(null)}
                      >
                        Close
                      </Button>
                    </div>
                  </>
                );
              })()}
            </div>
          ))}
      </Drawer>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Delete Client Account?"
        message={`Are you sure you want to remove ${selectedClient?.company_name ?? "this client"}? Existing projects or invoices referencing this account will remain unlinked.`}
        onConfirm={async () => {
          if (selectedClient) {
            await deleteClient(selectedClient.id);
            setSelectedId(null);
          }
        }}
      />

      {/* Add Client Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Client Account"
        subtitle="Create a prospect or active client record"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Company Name">
              <input
                required
                className={inputCls}
                placeholder="e.g., Northstar Logistics Group"
                value={form.company_name}
                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
              />
            </Field>
            <Field label="Primary Contact">
              <input
                required
                className={inputCls}
                placeholder="e.g., Tariq Mahmood"
                value={form.contact_name}
                onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Email">
              <input
                type="email"
                className={inputCls}
                placeholder="contact@company.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Field>
            <Field label="Phone">
              <input
                className={inputCls}
                placeholder="+1 / +971 / +92 ..."
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Website (Optional)">
              <input
                className={inputCls}
                placeholder="https://company.com"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
              />
            </Field>
            <Field label="Industry">
              <input
                className={inputCls}
                placeholder="e.g., Logistics, FinTech, Retail"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="City">
              <input
                className={inputCls}
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </Field>
            <Field label="Country">
              <input
                className={inputCls}
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
              />
            </Field>
            <Field label="Billing Currency">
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Tier">
              <select
                className={inputCls}
                value={form.tier}
                onChange={(e) => setForm({ ...form, tier: e.target.value as ClientTier })}
              >
                {CLIENT_TIERS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select
                className={inputCls}
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ClientStatus })}
              >
                {CLIENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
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
            <Field label="Account Owner">
              <select
                className={inputCls}
                value={form.account_owner_id}
                onChange={(e) => setForm({ ...form, account_owner_id: e.target.value })}
              >
                <option value="">Unassigned</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Next Follow-Up Date">
              <input
                type="date"
                className={inputCls}
                value={form.follow_up_date}
                onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Account Notes">
            <textarea
              rows={2}
              className={textareaCls}
              placeholder="Key requirements, preferences, or context..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="indigo">
              Save Client
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
