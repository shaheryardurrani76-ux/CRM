"use client";

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import { isPastDue, todayISO, toUSD } from "./format";
import type {
  Activity,
  Client,
  ClientInteraction,
  CrmStore,
  Currency,
  Deal,
  Employee,
  Expense,
  ImportantNote,
  Investment,
  Invoice,
  LeaveRequest,
  OfficeAsset,
  OfficeEvent,
  Project,
  ProjectTask,
  SystemRole,
  TimeLog,
} from "./types";

export const COLLECTIONS = {
  clients: "crm_clients",
  employees: "crm_employees",
  deals: "crm_deals",
  projects: "crm_projects",
  tasks: "crm_tasks",
  timeLogs: "crm_time_logs",
  leaves: "crm_leaves",
  invoices: "crm_invoices",
  events: "crm_events",
  expenses: "crm_expenses",
  investments: "crm_investments",
  assets: "crm_assets",
  notes: "crm_notes",
  interactions: "crm_interactions",
  activities: "crm_activities",
} as const;

export type CollectionKey = keyof typeof COLLECTIONS;
export type SyncMode = "firebase-live" | "local-fallback";

const EMPTY_STORE: CrmStore = {
  clients: [],
  employees: [],
  deals: [],
  projects: [],
  tasks: [],
  timeLogs: [],
  leaves: [],
  invoices: [],
  events: [],
  expenses: [],
  investments: [],
  assets: [],
  notes: [],
  interactions: [],
  activities: [],
};

const LOCAL_STORAGE_KEY = "solvane_crm_clean_v3";

const FOUNDER_ADMIN_EMAILS = new Set([
  "durranishahzaib0@gmail.com",
  "shahzaib@solvanetech.com",
  "amir@solvanetech.com",
  "aamir@solvanetech.com",
]);

function readLocalFallback(): CrmStore {
  if (typeof window === "undefined") return structuredClone(EMPTY_STORE);
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return structuredClone(EMPTY_STORE);
    return { ...structuredClone(EMPTY_STORE), ...(JSON.parse(raw) as Partial<CrmStore>) };
  } catch {
    return structuredClone(EMPTY_STORE);
  }
}

function writeLocalFallback(store: CrmStore) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

export function enrichStore(raw: CrmStore): CrmStore {
  const clientMap = new Map(raw.clients.map((c) => [c.id, c]));
  const empMap = new Map(raw.employees.map((e) => [e.id, e]));
  const projMap = new Map(raw.projects.map((p) => [p.id, p]));

  const employees: Employee[] = raw.employees.map((emp) => {
    const empLeaves = raw.leaves.filter(
      (l) => l.employee_id === emp.id && l.status === "Approved"
    );
    const empHours = raw.timeLogs
      .filter((t) => t.employee_id === emp.id)
      .reduce((s, t) => s + Number(t.hours || 0), 0);

    return {
      ...emp,
      system_role: emp.system_role || "employee",
      used_annual_days: empLeaves
        .filter((l) => l.leave_type === "Annual")
        .reduce((s, l) => s + Number(l.days || 0), 0),
      used_sick_days: empLeaves
        .filter((l) => l.leave_type === "Sick")
        .reduce((s, l) => s + Number(l.days || 0), 0),
      used_casual_days: empLeaves
        .filter((l) => l.leave_type === "Casual")
        .reduce((s, l) => s + Number(l.days || 0), 0),
      hours_this_month: Math.round(empHours * 10) / 10,
    };
  });

  const clients: Client[] = raw.clients
    .map((c) => ({
      ...c,
      account_owner_name: c.account_owner_id
        ? empMap.get(c.account_owner_id)?.name ?? "Unassigned"
        : undefined,
    }))
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));

  const deals: Deal[] = raw.deals
    .map((d) => ({
      ...d,
      client_name: clientMap.get(d.client_id)?.company_name ?? "Unknown Client",
      owner_name: d.owner_id
        ? empMap.get(d.owner_id)?.name ?? "Unassigned"
        : "Unassigned",
    }))
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));

  const projects: Project[] = raw.projects
    .map((p) => {
      const pTasks = raw.tasks.filter((t) => t.project_id === p.id);
      const pLogs = raw.timeLogs.filter((t) => t.project_id === p.id);
      return {
        ...p,
        client_name: clientMap.get(p.client_id)?.company_name ?? "Unknown Client",
        lead_name: p.lead_id
          ? empMap.get(p.lead_id)?.name ?? "Unassigned"
          : "Unassigned",
        logged_hours:
          Math.round(pLogs.reduce((s, l) => s + Number(l.hours || 0), 0) * 10) / 10,
        task_count: pTasks.length,
        done_task_count: pTasks.filter((t) => t.status === "Done").length,
      };
    })
    .sort((a, b) => {
      if (a.status === "Completed" && b.status !== "Completed") return 1;
      if (b.status === "Completed" && a.status !== "Completed") return -1;
      return (a.due_date || "").localeCompare(b.due_date || "");
    });

  const tasks: ProjectTask[] = raw.tasks
    .map((t) => ({
      ...t,
      project_name: projMap.get(t.project_id)?.name ?? "Project",
      assignee_name: t.assignee_id
        ? empMap.get(t.assignee_id)?.name ?? "Unassigned"
        : "Unassigned",
    }))
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));

  const timeLogs: TimeLog[] = raw.timeLogs
    .map((t) => ({
      ...t,
      employee_name: empMap.get(t.employee_id)?.name ?? "Team Member",
      project_name: t.project_id
        ? projMap.get(t.project_id)?.name ?? "Internal"
        : "Internal",
    }))
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  const leaves: LeaveRequest[] = raw.leaves
    .map((l) => ({
      ...l,
      employee_name: empMap.get(l.employee_id)?.name ?? "Team Member",
      employee_role: empMap.get(l.employee_id)?.role ?? "",
    }))
    .sort((a, b) => {
      if (a.status === "Pending" && b.status !== "Pending") return -1;
      if (b.status === "Pending" && a.status !== "Pending") return 1;
      return (b.start_date || "").localeCompare(a.start_date || "");
    });

  const invoices: Invoice[] = raw.invoices
    .map((inv) => ({
      ...inv,
      client_name: clientMap.get(inv.client_id)?.company_name ?? "Client",
      project_name: inv.project_id ? projMap.get(inv.project_id)?.name ?? "" : "",
    }))
    .sort((a, b) => (b.issue_date || "").localeCompare(a.issue_date || ""));

  const events: OfficeEvent[] = [...raw.events].sort((a, b) =>
    (a.date || "").localeCompare(b.date || "")
  );

  const expenses: Expense[] = [...raw.expenses].sort((a, b) =>
    (b.date || "").localeCompare(a.date || "")
  );

  const investments: Investment[] = [...raw.investments].sort((a, b) =>
    (b.date || "").localeCompare(a.date || "")
  );

  const assets: OfficeAsset[] = [...raw.assets].sort((a, b) =>
    (b.created_at || "").localeCompare(a.created_at || "")
  );

  const notes: ImportantNote[] = [...raw.notes].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return (b.updated_at || b.created_at || "").localeCompare(
      a.updated_at || a.created_at || ""
    );
  });

  const interactions: ClientInteraction[] = [...(raw.interactions ?? [])].sort((a, b) =>
    (b.date || b.created_at || "").localeCompare(a.date || a.created_at || "")
  );

  const activities: Activity[] = [...raw.activities].sort((a, b) =>
    (b.created_at || "").localeCompare(a.created_at || "")
  );

  return {
    clients,
    employees,
    deals,
    projects,
    tasks,
    timeLogs,
    leaves,
    invoices,
    events,
    expenses,
    investments,
    assets,
    notes,
    interactions,
    activities,
  };
}

export function computeDashboard(store: CrmStore) {
  const activeClients = store.clients.filter((c) => c.status === "Active").length;
  const prospectsCount = store.clients.filter((c) => c.status === "Prospect").length;
  const openDeals = store.deals.filter((d) => d.stage !== "Won" && d.stage !== "Lost");
  const wonDeals = store.deals.filter((d) => d.stage === "Won");
  const lostDeals = store.deals.filter((d) => d.stage === "Lost");

  const openPipelineUsd = openDeals.reduce(
    (s, d) => s + toUSD(d.value, d.currency as Currency),
    0
  );
  const weightedPipelineUsd = openDeals.reduce(
    (s, d) => s + toUSD(d.value, d.currency as Currency) * (d.probability / 100),
    0
  );
  const wonDealsUsd = wonDeals.reduce(
    (s, d) => s + toUSD(d.value, d.currency as Currency),
    0
  );
  const closedCount = wonDeals.length + lostDeals.length;
  const winRate = closedCount > 0 ? Math.round((wonDeals.length / closedCount) * 100) : 0;
  const avgDealUsd =
    store.deals.length > 0
      ? Math.round(
          store.deals.reduce((s, d) => s + toUSD(d.value, d.currency as Currency), 0) /
            store.deals.length
        )
      : 0;

  const activeProjects = store.projects.filter((p) => p.status !== "Completed");
  const pendingLeaves = store.leaves.filter((l) => l.status === "Pending");

  const totalHoursLogged = store.timeLogs.reduce((s, t) => s + Number(t.hours || 0), 0);
  const billableHoursLogged = store.timeLogs
    .filter((t) => t.billable)
    .reduce((s, t) => s + Number(t.hours || 0), 0);

  const collectedUsd = store.invoices
    .filter((i) => i.status === "Paid")
    .reduce((s, i) => s + toUSD(i.amount, i.currency as Currency), 0);
  const outstandingUsd = store.invoices
    .filter((i) => i.status === "Sent" || i.status === "Overdue")
    .reduce((s, i) => s + toUSD(i.amount, i.currency as Currency), 0);
  const overdueInvoicesCount = store.invoices.filter(
    (i) => i.status === "Overdue" || (i.status === "Sent" && isPastDue(i.due_date))
  ).length;
  const overdueTasksCount = store.tasks.filter(
    (t) => t.status !== "Done" && isPastDue(t.due_date)
  ).length;

  const totalExpensesUsd = store.expenses.reduce(
    (s, e) => s + toUSD(e.amount, e.currency as Currency),
    0
  );
  const totalInvestmentsUsd = store.investments.reduce(
    (s, inv) => s + toUSD(inv.amount, inv.currency as Currency),
    0
  );

  const stageOrder = ["Lead", "Qualified", "Proposal Sent", "Negotiation", "Won"];
  const pipelineByStage = stageOrder.map((stage) => {
    const items = store.deals.filter((d) => d.stage === stage);
    return {
      stage,
      count: items.length,
      usdValue: Math.round(
        items.reduce((s, d) => s + toUSD(d.value, d.currency as Currency), 0)
      ),
    };
  });

  const serviceLines = [
    "Web & App Development",
    "Custom ERP & POS",
    "SEO & Search Optimization",
    "Digital Marketing",
  ];
  const revenueByService = serviceLines.map((line) => {
    const lineDeals = openDeals.filter((d) => d.service_line === line);
    const lineWon = wonDeals.filter((d) => d.service_line === line);
    return {
      service: line,
      activeProjects: activeProjects.filter((p) => p.service_line === line).length,
      pipelineUsd: Math.round(
        lineDeals.reduce((s, d) => s + toUSD(d.value, d.currency as Currency), 0)
      ),
      wonUsd: Math.round(
        lineWon.reduce((s, d) => s + toUSD(d.value, d.currency as Currency), 0)
      ),
    };
  });

  const today = todayISO();
  const upcomingEvents = store.events.filter((e) => !e.date || e.date >= today).slice(0, 4);

  return {
    kpis: {
      activeClients,
      prospectsCount,
      openDealsCount: openDeals.length,
      openPipelineUsd: Math.round(openPipelineUsd),
      weightedPipelineUsd: Math.round(weightedPipelineUsd),
      wonDealsUsd: Math.round(wonDealsUsd),
      winRate,
      avgDealUsd,
      activeProjectsCount: activeProjects.length,
      atRiskProjectsCount: activeProjects.filter((p) => p.health !== "On Track").length,
      employeesCount: store.employees.length,
      activeEmployeesCount: store.employees.filter((e) => e.status !== "On Leave").length,
      pendingLeavesCount: pendingLeaves.length,
      totalHoursLogged: Math.round(totalHoursLogged * 10) / 10,
      billableRatio:
        totalHoursLogged > 0
          ? Math.round((billableHoursLogged / totalHoursLogged) * 100)
          : 0,
      collectedUsd: Math.round(collectedUsd),
      outstandingUsd: Math.round(outstandingUsd),
      overdueInvoicesCount,
      overdueTasksCount,
      totalExpensesUsd: Math.round(totalExpensesUsd),
      totalInvestmentsUsd: Math.round(totalInvestmentsUsd),
      netCashflowUsd: Math.round(collectedUsd + totalInvestmentsUsd - totalExpensesUsd),
    },
    pipelineByStage,
    revenueByService,
    activeProjects: activeProjects.slice(0, 5),
    pendingLeaves,
    upcomingEvents,
    invoices: store.invoices.filter((i) => i.status !== "Paid").slice(0, 5),
    pinnedNotes: store.notes.filter((n) => n.pinned).slice(0, 3),
    recentActivities: store.activities.slice(0, 8),
  };
}

async function readCollection<T>(key: CollectionKey): Promise<T[]> {
  const snap = await getDocs(collection(db, COLLECTIONS[key]));
  return snap.docs.map(
    (d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T
  );
}

function isDemoActivity(act: Activity): boolean {
  return (
    act.id.startsWith("demo_") ||
    act.entity_id === "demo" ||
    (typeof act.entity_id === "string" && act.entity_id.startsWith("demo_")) ||
    act.action === "seeded"
  );
}

async function deleteFirestoreRefsInChunks(
  refs: Array<ReturnType<typeof doc>>
): Promise<number> {
  const CHUNK_SIZE = 450;
  let deleted = 0;
  for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
    const chunk = refs.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((ref) => {
      batch.delete(ref);
      deleted += 1;
    });
    await batch.commit();
  }
  return deleted;
}

/**
 * Automatically strips and permanently deletes any legacy seeded demo records
 * (IDs prefixed with `demo_` and their related demo activities) from Firestore
 * and local browser cache, while preserving all real user and team data.
 */
async function stripAndPurgeDemoRecords(
  raw: CrmStore,
  purgeRemote: boolean
): Promise<{ cleaned: CrmStore; removedCount: number }> {
  const refsToDelete: Array<ReturnType<typeof doc>> = [];
  let removedCount = 0;

  const filterList = <T extends { id: string }>(
    key: CollectionKey,
    items: T[],
    predicate: (item: T) => boolean = (item) => item.id.startsWith("demo_")
  ): T[] => {
    const kept: T[] = [];
    for (const item of items) {
      if (predicate(item)) {
        removedCount += 1;
        if (purgeRemote) {
          refsToDelete.push(doc(db, COLLECTIONS[key], item.id));
        }
      } else {
        kept.push(item);
      }
    }
    return kept;
  };

  const cleaned: CrmStore = {
    employees: filterList("employees", raw.employees),
    clients: filterList("clients", raw.clients),
    deals: filterList("deals", raw.deals),
    projects: filterList("projects", raw.projects),
    tasks: filterList("tasks", raw.tasks),
    timeLogs: filterList("timeLogs", raw.timeLogs),
    leaves: filterList("leaves", raw.leaves),
    invoices: filterList("invoices", raw.invoices),
    events: filterList("events", raw.events),
    expenses: filterList("expenses", raw.expenses),
    investments: filterList("investments", raw.investments),
    assets: filterList("assets", raw.assets),
    notes: filterList("notes", raw.notes),
    interactions: filterList("interactions", raw.interactions),
    activities: filterList("activities", raw.activities, isDemoActivity),
  };

  if (purgeRemote && refsToDelete.length > 0) {
    try {
      await deleteFirestoreRefsInChunks(refsToDelete);
    } catch {
      // Ignore if current user lacks delete permissions; items remain filtered out
    }
  }

  return { cleaned, removedCount };
}

export async function loadCrmStore(): Promise<{
  store: CrmStore;
  mode: SyncMode;
  error?: string;
}> {
  try {
    const [
      employees,
      clients,
      deals,
      projects,
      tasks,
      timeLogs,
      leaves,
      invoices,
      events,
      expenses,
      investments,
      assets,
      notes,
      interactions,
      activities,
    ] = await Promise.all([
      readCollection<Employee>("employees"),
      readCollection<Client>("clients"),
      readCollection<Deal>("deals"),
      readCollection<Project>("projects"),
      readCollection<ProjectTask>("tasks"),
      readCollection<TimeLog>("timeLogs"),
      readCollection<LeaveRequest>("leaves"),
      readCollection<Invoice>("invoices"),
      readCollection<OfficeEvent>("events"),
      readCollection<Expense>("expenses"),
      readCollection<Investment>("investments"),
      readCollection<OfficeAsset>("assets"),
      readCollection<ImportantNote>("notes"),
      readCollection<ClientInteraction>("interactions"),
      readCollection<Activity>("activities"),
    ]);

    const raw: CrmStore = {
      employees,
      clients,
      deals,
      projects,
      tasks,
      timeLogs,
      leaves,
      invoices,
      events,
      expenses,
      investments,
      assets,
      notes,
      interactions,
      activities,
    };
    const { cleaned } = await stripAndPurgeDemoRecords(raw, true);
    writeLocalFallback(cleaned);
    return { store: enrichStore(cleaned), mode: "firebase-live" };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to reach Firestore";
    const fallback = readLocalFallback();
    const { cleaned, removedCount } = await stripAndPurgeDemoRecords(fallback, false);
    if (removedCount > 0) {
      writeLocalFallback(cleaned);
    }
    return {
      store: enrichStore(cleaned),
      mode: "local-fallback",
      error: message,
    };
  }
}

/**
 * Resolves the signed-in Firebase user against provisioned employee profiles.
 * Since public self-signup is disabled, unprovisioned accounts are blocked unless
 * they are one of the founder Admin emails or the workspace has zero employees yet.
 */
export async function resolveProvisionedEmployee(
  store: CrmStore,
  authUser: { uid: string; email: string | null; displayName: string | null },
  mode: SyncMode
): Promise<{ employee: Employee | null; created: boolean }> {
  const normalizedEmail = (authUser.email ?? "").trim().toLowerCase();
  const existing = store.employees.find(
    (e) =>
      (e.uid && e.uid === authUser.uid) ||
      (normalizedEmail && e.email.trim().toLowerCase() === normalizedEmail)
  );

  if (existing) {
    if (!existing.uid) {
      await updateEntity("employees", existing.id, { uid: authUser.uid }, mode);
      return { employee: { ...existing, uid: authUser.uid }, created: false };
    }
    return { employee: existing, created: false };
  }

  const isFounderAdmin =
    store.employees.length === 0 || FOUNDER_ADMIN_EMAILS.has(normalizedEmail);

  if (!isFounderAdmin) {
    return { employee: null, created: false };
  }

  const isAmir = normalizedEmail.includes("amir");
  const displayName = isAmir
    ? "Muhammad Amir"
    : authUser.displayName?.trim() || "Shahzaib Durrani";
  const initials = displayName
    .split(/\s+/)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .slice(0, 2)
    .join("");

  const adminEmp: Employee = {
    id: makeId("emp"),
    uid: authUser.uid,
    system_role: "admin" as SystemRole,
    name: displayName,
    role: isAmir ? "Co-Founder & Admin" : "Co-Founder & CTO",
    department: "Leadership",
    email: authUser.email ?? "",
    phone: "",
    employment_type: "Full-Time",
    status: "Active",
    hourly_rate: 0,
    monthly_salary: 0,
    currency: "PKR",
    join_date: todayISO(),
    skills: "",
    annual_leave_quota: 18,
    sick_leave_quota: 10,
    casual_leave_quota: 8,
    avatar_initials: initials || "AD",
    bio: "",
  };

  await createEntity("employees", adminEmp, mode, {
    entity_type: "employee",
    entity_id: adminEmp.id,
    actor_name: displayName,
    action: "initialized",
    summary: `Registered administrator profile (${displayName})`,
  });

  return { employee: adminEmp, created: true };
}

export async function purgeAllCrmCollections(): Promise<number> {
  const refs: Array<ReturnType<typeof doc>> = [];
  for (const [key, colName] of Object.entries(COLLECTIONS)) {
    // Preserve employee login profiles so team members keep portal access
    if (key === "employees") continue;
    const snap = await getDocs(collection(db, colName));
    snap.docs.forEach((d) => refs.push(d.ref));
  }
  const deleted = await deleteFirestoreRefsInChunks(refs);
  if (typeof window !== "undefined") {
    const local = readLocalFallback();
    writeLocalFallback({ ...structuredClone(EMPTY_STORE), employees: local.employees });
  }
  return deleted;
}

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export async function createEntity<T extends { id: string }>(
  key: CollectionKey,
  item: T,
  mode: SyncMode,
  activity?: Omit<Activity, "id" | "created_at">
): Promise<void> {
  const { id, ...rest } = item as T & Record<string, unknown>;
  if (mode === "firebase-live") {
    await setDoc(doc(db, COLLECTIONS[key], id), rest);
    if (activity) {
      const actId = makeId("act");
      await setDoc(doc(db, COLLECTIONS.activities, actId), {
        ...activity,
        created_at: new Date().toISOString(),
      });
    }
  } else {
    const local = readLocalFallback();
    const list = (local[key] ?? []) as unknown as T[];
    const idx = list.findIndex((i) => (i as { id: string }).id === id);
    if (idx !== -1) {
      list[idx] = item;
    } else {
      list.unshift(item);
    }
    local[key] = list as never;
    if (activity) {
      local.activities.unshift({
        id: makeId("act"),
        ...activity,
        created_at: new Date().toISOString(),
      });
    }
    writeLocalFallback(local);
  }
}

export async function updateEntity(
  key: CollectionKey,
  id: string,
  patch: Record<string, unknown>,
  mode: SyncMode,
  activity?: Omit<Activity, "id" | "created_at">
): Promise<void> {
  if (mode === "firebase-live") {
    await updateDoc(doc(db, COLLECTIONS[key], id), patch);
    if (activity) {
      const actId = makeId("act");
      await setDoc(doc(db, COLLECTIONS.activities, actId), {
        ...activity,
        created_at: new Date().toISOString(),
      });
    }
  } else {
    const local = readLocalFallback();
    const list = (local[key] ?? []) as unknown as Array<
      { id: string } & Record<string, unknown>
    >;
    const idx = list.findIndex((i) => i.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...patch };
    }
    if (activity) {
      local.activities.unshift({
        id: makeId("act"),
        ...activity,
        created_at: new Date().toISOString(),
      });
    }
    writeLocalFallback(local);
  }
}

export async function removeEntity(
  key: CollectionKey,
  id: string,
  mode: SyncMode
): Promise<void> {
  if (mode === "firebase-live") {
    await deleteDoc(doc(db, COLLECTIONS[key], id));
  } else {
    const local = readLocalFallback();
    const list = (local[key] ?? []) as unknown as Array<{ id: string }>;
    local[key] = list.filter((i) => i.id !== id) as never;
    writeLocalFallback(local);
  }
}
