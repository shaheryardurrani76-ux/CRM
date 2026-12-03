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
import { addDaysISO, isPastDue, todayISO, toUSD } from "./format";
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
    writeLocalFallback(raw);
    return { store: enrichStore(raw), mode: "firebase-live" };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to reach Firestore";
    const fallback = readLocalFallback();
    return {
      store: enrichStore(fallback),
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
  let deleted = 0;
  for (const colName of Object.values(COLLECTIONS)) {
    const snap = await getDocs(collection(db, colName));
    if (snap.empty) continue;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => {
      batch.delete(d.ref);
      deleted += 1;
    });
    await batch.commit();
  }
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(LOCAL_STORAGE_KEY);
  }
  return deleted;
}

/**
 * Populates realistic B2B demo data ONLY when explicitly triggered by an Admin
 * (for product demos and client pitches). Existing employee login accounts are preserved.
 */
export async function seedDemoWorkspace(
  mode: SyncMode,
  existingEmployees: Employee[],
  actorName: string
): Promise<void> {
  const now = new Date().toISOString();
  const leadId = existingEmployees[0]?.id ?? null;

  const sampleClients: Client[] = [
    {
      id: "demo_cli_1",
      company_name: "Northstar Logistics Group",
      contact_name: "Tariq Mahmood",
      email: "tariq@northstarlogistics.ae",
      phone: "+971 50 482 1190",
      website: "https://northstarlogistics.ae",
      country: "UAE",
      city: "Dubai",
      industry: "Supply Chain & Freight",
      tier: "Enterprise",
      status: "Active",
      currency: "AED",
      lead_source: "Referral",
      follow_up_date: addDaysISO(3),
      contacts: [
        {
          id: "cnt_1",
          name: "Tariq Mahmood",
          role: "VP of Operations",
          email: "tariq@northstarlogistics.ae",
          phone: "+971 50 482 1190",
          is_primary: true,
        },
        {
          id: "cnt_2",
          name: "Nadia Al-Mansoor",
          role: "Finance Controller",
          email: "accounts@northstarlogistics.ae",
          phone: "+971 50 482 1199",
        },
      ],
      notes: "Multi-warehouse ERP integration + fleet dispatch portal.",
      created_at: now,
    },
    {
      id: "demo_cli_2",
      company_name: "Oakridge Health Clinics",
      contact_name: "Dr. Sarah Jenkins",
      email: "s.jenkins@oakridgehealth.co.uk",
      phone: "+44 20 7946 0192",
      website: "https://oakridgehealth.co.uk",
      country: "United Kingdom",
      city: "London",
      industry: "Healthcare",
      tier: "Retainer",
      status: "Active",
      currency: "GBP",
      lead_source: "LinkedIn",
      follow_up_date: addDaysISO(5),
      notes: "Patient booking platform & technical SEO growth retainer.",
      created_at: now,
    },
    {
      id: "demo_cli_3",
      company_name: "Apex Retail Holdings",
      contact_name: "Bilal Qureshi",
      email: "bilal@apexretail.pk",
      phone: "+92 300 821 4410",
      website: "https://apexretail.pk",
      country: "Pakistan",
      city: "Karachi",
      industry: "Retail & E-Commerce",
      tier: "Growth",
      status: "Active",
      currency: "PKR",
      lead_source: "Inbound Web",
      follow_up_date: addDaysISO(2),
      notes: "12-branch POS + centralized inventory dashboard.",
      created_at: now,
    },
    {
      id: "demo_cli_4",
      company_name: "Veloce SaaS Labs",
      contact_name: "Marcus Vance",
      email: "marcus@velocesaas.io",
      phone: "+1 415 890 2311",
      website: "https://velocesaas.io",
      country: "United States",
      city: "Austin",
      industry: "B2B Software",
      tier: "Growth",
      status: "Prospect",
      currency: "USD",
      lead_source: "Upwork / Clutch",
      follow_up_date: addDaysISO(1),
      notes: "Evaluating full-stack engineering squad for Q1 product launch.",
      created_at: now,
    },
  ];

  const sampleDeals: Deal[] = [
    {
      id: "demo_deal_1",
      title: "Fleet Dispatch & Warehouse ERP Phase 2",
      client_id: "demo_cli_1",
      service_line: "Custom ERP & POS",
      stage: "Negotiation",
      value: 68000,
      currency: "AED",
      probability: 80,
      owner_id: leadId,
      expected_close_date: addDaysISO(7),
      next_action: "Finalize SLA milestones & sign statement of work",
      next_action_date: addDaysISO(2),
      lead_source: "Referral",
      notes: "Technical architecture approved by client CTO.",
      created_at: now,
    },
    {
      id: "demo_deal_2",
      title: "SaaS Marketing Site & Analytics Funnel",
      client_id: "demo_cli_4",
      service_line: "Web & App Development",
      stage: "Proposal Sent",
      value: 14500,
      currency: "USD",
      probability: 65,
      owner_id: leadId,
      expected_close_date: addDaysISO(14),
      next_action: "Walk through interactive Figma prototype on Thursday call",
      next_action_date: addDaysISO(3),
      lead_source: "Upwork / Clutch",
      notes: "Includes Next.js rebuild and HubSpot lead routing.",
      created_at: now,
    },
    {
      id: "demo_deal_3",
      title: "UK Multi-Clinic SEO & Paid Acquisition",
      client_id: "demo_cli_2",
      service_line: "SEO & Search Optimization",
      stage: "Won",
      value: 4200,
      currency: "GBP",
      probability: 100,
      owner_id: leadId,
      expected_close_date: addDaysISO(-5),
      next_action: "Kickoff technical audit",
      lead_source: "LinkedIn",
      project_id: "demo_proj_2",
      notes: "6-month recurring retainer signed.",
      created_at: now,
    },
    {
      id: "demo_deal_4",
      title: "Omnichannel Loyalty Mobile App",
      client_id: "demo_cli_3",
      service_line: "Web & App Development",
      stage: "Qualified",
      value: 2400000,
      currency: "PKR",
      probability: 45,
      owner_id: leadId,
      expected_close_date: addDaysISO(25),
      next_action: "Scope discovery workshop with retail ops team",
      next_action_date: addDaysISO(4),
      lead_source: "Inbound Web",
      notes: "Integrates directly with existing Apex POS API.",
      created_at: now,
    },
    {
      id: "demo_deal_5",
      title: "Q1 Performance Ad Creative Retainer",
      client_id: "demo_cli_4",
      service_line: "Digital Marketing",
      stage: "Lead",
      value: 4500,
      currency: "USD",
      probability: 20,
      owner_id: leadId,
      expected_close_date: addDaysISO(30),
      next_action: "Send introductory capability deck",
      next_action_date: addDaysISO(1),
      lead_source: "Outbound",
      notes: "Inbound inquiry from founder newsletter.",
      created_at: now,
    },
  ];

  const sampleProjects: Project[] = [
    {
      id: "demo_proj_1",
      name: "Northstar Warehouse Inventory Portal",
      client_id: "demo_cli_1",
      service_line: "Custom ERP & POS",
      status: "In Progress",
      health: "On Track",
      lead_id: leadId,
      budget: 52000,
      currency: "AED",
      progress: 68,
      start_date: addDaysISO(-30),
      due_date: addDaysISO(18),
      repo_url: "https://github.com/solvane/northstar-erp",
      live_url: "https://staging.northstarlogistics.ae",
      description: "Real-time barcode inventory sync, manifest tracking, and automated invoicing.",
      created_at: now,
    },
    {
      id: "demo_proj_2",
      name: "Oakridge Search & Booking Revamp",
      client_id: "demo_cli_2",
      service_line: "SEO & Search Optimization",
      status: "QA & Review",
      health: "On Track",
      lead_id: leadId,
      budget: 4200,
      currency: "GBP",
      progress: 85,
      start_date: addDaysISO(-20),
      due_date: addDaysISO(6),
      repo_url: "",
      live_url: "https://oakridgehealth.co.uk",
      description: "Core Web Vitals optimization, schema markup, and clinic landing pages.",
      created_at: now,
    },
    {
      id: "demo_proj_3",
      name: "Apex Retail Multi-Branch POS",
      client_id: "demo_cli_3",
      service_line: "Custom ERP & POS",
      status: "In Progress",
      health: "At Risk",
      lead_id: leadId,
      budget: 1850000,
      currency: "PKR",
      progress: 42,
      start_date: addDaysISO(-15),
      due_date: addDaysISO(12),
      repo_url: "",
      live_url: "",
      description: "Offline-capable POS terminals synced to cloud ledger across 12 retail stores.",
      created_at: now,
    },
  ];

  const sampleTasks: ProjectTask[] = [
    {
      id: "demo_task_1",
      project_id: "demo_proj_1",
      title: "Implement multi-warehouse stock transfer API",
      assignee_id: leadId,
      status: "In Progress",
      priority: "High",
      due_date: addDaysISO(4),
      estimated_hours: 12,
      created_at: now,
    },
    {
      id: "demo_task_2",
      project_id: "demo_proj_2",
      title: "Deploy technical schema & local clinic sitemaps",
      assignee_id: leadId,
      status: "Review",
      priority: "Medium",
      due_date: addDaysISO(2),
      estimated_hours: 6,
      created_at: now,
    },
    {
      id: "demo_task_3",
      project_id: "demo_proj_3",
      title: "Resolve thermal receipt printer ESC/POS driver latency",
      assignee_id: leadId,
      status: "Todo",
      priority: "Urgent",
      due_date: addDaysISO(-1),
      estimated_hours: 8,
      created_at: now,
    },
  ];

  const sampleInvoices: Invoice[] = [
    {
      id: "demo_inv_1",
      invoice_number: "INV-2026-101",
      client_id: "demo_cli_1",
      project_id: "demo_proj_1",
      amount: 26000,
      currency: "AED",
      status: "Paid",
      issue_date: addDaysISO(-25),
      due_date: addDaysISO(-10),
      paid_date: addDaysISO(-12),
      payment_terms: "Net 15",
      tax_rate: 0,
      line_items: [
        {
          id: "li_1",
          description: "ERP Core Architecture & Inventory Module (50% Milestone)",
          quantity: 1,
          unit_price: 26000,
        },
      ],
      notes: "Milestone 1 cleared via wire transfer.",
      created_at: now,
    },
    {
      id: "demo_inv_2",
      invoice_number: "INV-2026-102",
      client_id: "demo_cli_2",
      project_id: "demo_proj_2",
      amount: 4200,
      currency: "GBP",
      status: "Sent",
      issue_date: addDaysISO(-5),
      due_date: addDaysISO(10),
      paid_date: "",
      payment_terms: "Net 15",
      tax_rate: 0,
      line_items: [
        {
          id: "li_2",
          description: "Technical SEO Audit & Booking Funnel Optimization",
          quantity: 1,
          unit_price: 4200,
        },
      ],
      notes: "Monthly retainer billing.",
      created_at: now,
    },
    {
      id: "demo_inv_3",
      invoice_number: "INV-2026-103",
      client_id: "demo_cli_3",
      project_id: "demo_proj_3",
      amount: 925000,
      currency: "PKR",
      status: "Overdue",
      issue_date: addDaysISO(-22),
      due_date: addDaysISO(-7),
      paid_date: "",
      payment_terms: "Net 15",
      tax_rate: 0,
      line_items: [
        {
          id: "li_3",
          description: "POS Terminal Build & Branch Sync Kickoff (50% Deposit)",
          quantity: 1,
          unit_price: 925000,
        },
      ],
      notes: "Follow up with finance department for IBFT clearance.",
      created_at: now,
    },
  ];

  const sampleInteractions: ClientInteraction[] = [
    {
      id: "demo_int_1",
      client_id: "demo_cli_1",
      deal_id: "demo_deal_1",
      type: "Meeting",
      summary: "Reviewed Phase 2 fleet dispatch wireframes and API latency targets with Tariq.",
      outcome: "Approved architecture; requested SOW by Friday.",
      actor_name: actorName,
      date: addDaysISO(-1),
      created_at: now,
    },
    {
      id: "demo_int_2",
      client_id: "demo_cli_4",
      deal_id: "demo_deal_2",
      type: "Proposal",
      summary: "Sent itemized Next.js + CRM integration proposal ($14,500 USD).",
      outcome: "Prototype walkthrough scheduled.",
      actor_name: actorName,
      date: addDaysISO(-2),
      created_at: now,
    },
  ];

  const sampleLogs: TimeLog[] = [
    {
      id: "demo_tl_1",
      employee_id: leadId ?? "emp_demo",
      project_id: "demo_proj_1",
      date: todayISO(),
      clock_in: "09:30",
      clock_out: "17:30",
      hours: 8,
      billable: true,
      description: "Warehouse stock transfer endpoints & role-based permissions",
      status: "Approved",
      created_at: now,
    },
    {
      id: "demo_tl_2",
      employee_id: leadId ?? "emp_demo",
      project_id: "demo_proj_2",
      date: addDaysISO(-1),
      clock_in: "10:00",
      clock_out: "16:30",
      hours: 6.5,
      billable: true,
      description: "Core Web Vitals audit and structured JSON-LD rollout",
      status: "Logged",
      created_at: now,
    },
  ];

  const sampleExpenses: Expense[] = [
    {
      id: "demo_exp_1",
      title: "Cloud Infrastructure (Vercel, Firebase & AWS)",
      category: "Software & Cloud",
      amount: 420,
      currency: "USD",
      date: addDaysISO(-4),
      paid_by: "Company Card",
      recurring: true,
      notes: "Production hosting & staging environments",
      created_at: now,
    },
    {
      id: "demo_exp_2",
      title: "Office Lease & Fiber Internet",
      category: "Office Rent & Utilities",
      amount: 185000,
      currency: "PKR",
      date: addDaysISO(-10),
      paid_by: actorName,
      recurring: true,
      notes: "Monthly studio operations",
      created_at: now,
    },
  ];

  const sampleInvestments: Investment[] = [
    {
      id: "demo_invst_1",
      title: "Operating Reserve & Studio Expansion Capital",
      investment_type: "Founder Capital",
      investor_name: actorName,
      amount: 15000,
      currency: "USD",
      date: addDaysISO(-45),
      notes: "Working capital reserve for enterprise delivery",
      created_at: now,
    },
  ];

  const sampleEvents: OfficeEvent[] = [
    {
      id: "demo_evt_1",
      title: "Northstar Phase 2 SOW Sign-Off Call",
      category: "Client Meeting",
      date: addDaysISO(2),
      time: "14:00",
      location: "Google Meet",
      notes: "Confirm final milestone schedule and billing terms.",
      created_by: actorName,
      created_at: now,
    },
    {
      id: "demo_evt_2",
      title: "Oakridge Production Launch Window",
      category: "Project Milestone",
      date: addDaysISO(6),
      time: "11:00",
      location: "Engineering War Room",
      notes: "DNS cutover and post-launch Lighthouse verification.",
      created_by: actorName,
      created_at: now,
    },
  ];

  const sampleAssets: OfficeAsset[] = [
    {
      id: "demo_ast_1",
      kind: "Asset",
      name: "MacBook Pro 14\" M3 Pro",
      category: "Workstation",
      serial_or_url: "SLV-MBP-001",
      assigned_to: actorName,
      location: "Main Studio",
      condition: "New",
      value: 2100,
      currency: "USD",
      purchase_date: addDaysISO(-60),
      notes: "Primary engineering workstation",
      created_at: now,
    },
    {
      id: "demo_ast_2",
      kind: "Resource",
      name: "Solvane Sales Capability Deck & Brand Kit",
      category: "Sales Collateral",
      serial_or_url: "https://solvanetech.com/deck",
      assigned_to: "Shared Office",
      location: "Cloud Drive",
      condition: "New",
      value: 0,
      currency: "USD",
      purchase_date: todayISO(),
      notes: "Client pitch deck, case studies, and proposal templates",
      created_at: now,
    },
  ];

  const sampleNotes: ImportantNote[] = [
    {
      id: "demo_note_1",
      title: "Q4 Enterprise Pricing & Retainer Floors",
      category: "Executive",
      pinned: true,
      content:
        "Minimum retainer engagement: $2,500/mo USD or GBP 2,000/mo.\nCustom ERP discovery workshops billed upfront before architecture lock.",
      author_name: actorName,
      updated_at: now,
      created_at: now,
    },
  ];

  const ops: Array<{ key: CollectionKey; items: Array<{ id: string }> }> = [
    { key: "clients", items: sampleClients },
    { key: "deals", items: sampleDeals },
    { key: "projects", items: sampleProjects },
    { key: "tasks", items: sampleTasks },
    { key: "invoices", items: sampleInvoices },
    { key: "interactions", items: sampleInteractions },
    { key: "timeLogs", items: sampleLogs },
    { key: "expenses", items: sampleExpenses },
    { key: "investments", items: sampleInvestments },
    { key: "events", items: sampleEvents },
    { key: "assets", items: sampleAssets },
    { key: "notes", items: sampleNotes },
  ];

  for (const group of ops) {
    for (const item of group.items) {
      await createEntity(group.key, item, mode);
    }
  }

  await createEntity(
    "activities",
    {
      id: makeId("act"),
      entity_type: "workspace",
      entity_id: "demo",
      actor_name: actorName,
      action: "seeded",
      summary: "Loaded sample B2B demo dataset for client showcase",
      created_at: now,
    },
    mode
  );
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
