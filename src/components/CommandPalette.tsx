"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Building2,
  FolderKanban,
  ListChecks,
  Receipt,
  Search,
  Users,
  X,
} from "lucide-react";
import { useCrm } from "./CrmContext";
import { Badge } from "./ui";
import { formatMoney } from "@/lib/format";

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  badge?: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { store, isAdmin, setSearchQuery } = useCrm();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) {
      setQuery("");
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const results = useMemo<PaletteItem[]>(() => {
    if (!store) return [];
    const q = query.trim().toLowerCase();
    const items: PaletteItem[] = [];

    if (isAdmin) {
      for (const c of store.clients) {
        if (
          !q ||
          c.company_name.toLowerCase().includes(q) ||
          c.contact_name.toLowerCase().includes(q) ||
          c.industry.toLowerCase().includes(q)
        ) {
          items.push({
            id: `cli-${c.id}`,
            group: "Clients",
            title: c.company_name,
            subtitle: `${c.contact_name} • ${c.city}, ${c.country}`,
            badge: c.status,
            href: "/clients",
            icon: Building2,
          });
        }
      }

      for (const d of store.deals) {
        if (
          !q ||
          d.title.toLowerCase().includes(q) ||
          (d.client_name ?? "").toLowerCase().includes(q)
        ) {
          items.push({
            id: `deal-${d.id}`,
            group: "Sales Pipeline",
            title: d.title,
            subtitle: `${d.client_name} • ${formatMoney(d.value, d.currency)}`,
            badge: d.stage,
            href: "/pipeline",
            icon: Briefcase,
          });
        }
      }

      for (const p of store.projects) {
        if (
          !q ||
          p.name.toLowerCase().includes(q) ||
          (p.client_name ?? "").toLowerCase().includes(q)
        ) {
          items.push({
            id: `proj-${p.id}`,
            group: "Projects",
            title: p.name,
            subtitle: `${p.client_name} • ${p.progress}% complete`,
            badge: p.status,
            href: "/projects",
            icon: FolderKanban,
          });
        }
      }

      for (const inv of store.invoices) {
        if (
          !q ||
          inv.invoice_number.toLowerCase().includes(q) ||
          (inv.client_name ?? "").toLowerCase().includes(q)
        ) {
          items.push({
            id: `inv-${inv.id}`,
            group: "Invoices",
            title: inv.invoice_number,
            subtitle: `${inv.client_name} • ${formatMoney(inv.amount, inv.currency)}`,
            badge: inv.status,
            href: "/invoices",
            icon: Receipt,
          });
        }
      }
    }

    for (const t of store.tasks) {
      if (
        !q ||
        t.title.toLowerCase().includes(q) ||
        (t.project_name ?? "").toLowerCase().includes(q)
      ) {
        items.push({
          id: `task-${t.id}`,
          group: "Tasks",
          title: t.title,
          subtitle: `${t.project_name} • ${t.assignee_name}`,
          badge: t.status,
          href: "/tasks",
          icon: ListChecks,
        });
      }
    }

    for (const emp of store.employees) {
      if (
        !q ||
        emp.name.toLowerCase().includes(q) ||
        emp.role.toLowerCase().includes(q)
      ) {
        items.push({
          id: `emp-${emp.id}`,
          group: "Team",
          title: emp.name,
          subtitle: `${emp.role} • ${emp.department}`,
          badge: emp.status,
          href: "/team",
          icon: Users,
        });
      }
    }

    return items.slice(0, 12);
  }, [store, isAdmin, query]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[#4f46e5]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search clients, deals, projects, invoices, tasks, or team..."
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3">
          {results.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--text-muted)]">
              No matching records found.
            </p>
          ) : (
            <div className="space-y-1">
              {results.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (query.trim()) {
                        setSearchQuery(query.trim());
                      } else {
                        setSearchQuery("");
                      }
                      router.push(item.href);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                        <Icon className="h-4 w-4 text-[#4f46e5]" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {item.title}
                          </span>
                          <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                            {item.group}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-[var(--text-secondary)]">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.badge && <Badge>{item.badge}</Badge>}
                      <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-2.5 text-[11px] text-[var(--text-muted)]">
          <span>Click any item to jump directly to its workspace</span>
          <span className="font-mono">ESC to close</span>
        </div>
      </div>
    </div>
  );
}
