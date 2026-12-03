"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { onAuthStateChanged, sendPasswordResetEmail, signOut, type User } from "firebase/auth";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import { auth, initAnalytics, provisionEmployeeCredentials } from "@/lib/firebase";
import {
  computeDashboard,
  createEntity,
  loadCrmStore,
  makeId,
  purgeAllCrmCollections,
  removeEntity,
  resolveProvisionedEmployee,
  seedDemoWorkspace,
  type SyncMode,
  updateEntity,
} from "@/lib/firestore-service";
import { addDaysISO, todayISO } from "@/lib/format";
import type {
  Client,
  ClientInteraction,
  CrmStore,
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
  TimeLog,
} from "@/lib/types";

export interface ToastMessage {
  id: string;
  message: string;
  tone: "success" | "error" | "info";
}

interface CrmContextValue {
  user: User | null;
  authReady: boolean;
  accessDenied: boolean;
  currentEmployee: Employee | null;
  isAdmin: boolean;
  store: CrmStore | null;
  dashboard: ReturnType<typeof computeDashboard> | null;
  syncMode: SyncMode;
  syncError?: string;
  loading: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  showToast: (message: string, tone?: "success" | "error" | "info") => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  sendMyPasswordReset: () => Promise<void>;
  sendEmployeePasswordReset: (email: string) => Promise<void>;
  provisionEmployeeLogin: (employeeId: string, password: string) => Promise<void>;
  purgeWorkspace: () => Promise<void>;
  seedDemoData: () => Promise<void>;
  updateMyProfile: (
    patch: Pick<
      Employee,
      "name" | "phone" | "address" | "emergency_contact" | "status" | "skills" | "bio"
    >
  ) => Promise<void>;
  createClient: (payload: Omit<Client, "id" | "created_at">) => Promise<void>;
  updateClient: (id: string, patch: Partial<Client>) => Promise<void>;
  deleteClient: (id: string) => Promise<void>;
  createInteraction: (
    payload: Omit<ClientInteraction, "id" | "created_at">
  ) => Promise<void>;
  deleteInteraction: (id: string) => Promise<void>;
  createDeal: (payload: Omit<Deal, "id" | "created_at">) => Promise<void>;
  updateDeal: (id: string, patch: Partial<Deal>) => Promise<void>;
  deleteDeal: (id: string) => Promise<void>;
  convertDealToProject: (deal: Deal) => Promise<string>;
  createProject: (payload: Omit<Project, "id" | "created_at">) => Promise<void>;
  updateProject: (id: string, patch: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  createTask: (payload: Omit<ProjectTask, "id" | "created_at">) => Promise<void>;
  updateTask: (id: string, patch: Partial<ProjectTask>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  createEmployee: (
    payload: Omit<Employee, "id"> & { loginPassword?: string }
  ) => Promise<void>;
  updateEmployee: (id: string, patch: Partial<Employee>) => Promise<void>;
  deleteEmployee: (id: string) => Promise<void>;
  createLog: (payload: Omit<TimeLog, "id" | "created_at">) => Promise<void>;
  approveLog: (id: string) => Promise<void>;
  deleteLog: (id: string) => Promise<void>;
  createLeave: (payload: Omit<LeaveRequest, "id" | "created_at">) => Promise<void>;
  reviewLeave: (id: string, status: "Approved" | "Rejected") => Promise<void>;
  deleteLeave: (id: string) => Promise<void>;
  createInvoice: (payload: Omit<Invoice, "id" | "created_at">) => Promise<void>;
  updateInvoice: (id: string, patch: Partial<Invoice>) => Promise<void>;
  deleteInvoice: (id: string) => Promise<void>;
  createEvent: (payload: Omit<OfficeEvent, "id" | "created_at">) => Promise<void>;
  updateEvent: (id: string, patch: Partial<OfficeEvent>) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;
  createExpense: (payload: Omit<Expense, "id" | "created_at">) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  createInvestment: (payload: Omit<Investment, "id" | "created_at">) => Promise<void>;
  deleteInvestment: (id: string) => Promise<void>;
  createAsset: (payload: Omit<OfficeAsset, "id" | "created_at">) => Promise<void>;
  updateAsset: (id: string, patch: Partial<OfficeAsset>) => Promise<void>;
  deleteAsset: (id: string) => Promise<void>;
  createNote: (
    payload: Omit<ImportantNote, "id" | "created_at" | "updated_at">
  ) => Promise<void>;
  updateNote: (id: string, patch: Partial<ImportantNote>) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
}

const CrmContext = createContext<CrmContextValue | null>(null);

export function CrmProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [store, setStore] = useState<CrmStore | null>(null);
  const [currentEmployeeId, setCurrentEmployeeId] = useState<string | null>(null);
  const [syncMode, setSyncMode] = useState<SyncMode>("firebase-live");
  const [syncError, setSyncError] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const showToast = useCallback(
    (message: string, tone: "success" | "error" | "info" = "success") => {
      const id = makeId("toast");
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      const timer = setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
        toastTimers.current.delete(id);
      }, 3400);
      toastTimers.current.set(id, timer);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimers.current.get(id);
    if (timer) clearTimeout(timer);
    toastTimers.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refresh = useCallback(async (activeUser?: User | null) => {
    const targetUser = activeUser !== undefined ? activeUser : auth.currentUser;
    setLoading(true);
    let res = await loadCrmStore();

    if (targetUser) {
      const resolved = await resolveProvisionedEmployee(
        res.store,
        {
          uid: targetUser.uid,
          email: targetUser.email,
          displayName: targetUser.displayName,
        },
        res.mode
      );

      if (!resolved.employee) {
        setAccessDenied(true);
        setCurrentEmployeeId(null);
      } else {
        setAccessDenied(false);
        setCurrentEmployeeId(resolved.employee.id);
        if (resolved.created) {
          res = await loadCrmStore();
        }
      }
    } else {
      setAccessDenied(false);
      setCurrentEmployeeId(null);
    }

    setStore(res.store);
    setSyncMode(res.mode);
    setSyncError(res.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    initAnalytics().catch(() => null);
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (user) {
      refresh(user);
    } else {
      setStore(null);
      setCurrentEmployeeId(null);
      setAccessDenied(false);
    }
  }, [user, refresh]);

  const currentEmployee = useMemo(() => {
    if (!store) return null;
    if (currentEmployeeId) {
      const byId = store.employees.find((e) => e.id === currentEmployeeId);
      if (byId) return byId;
    }
    if (user?.uid) {
      const byUid = store.employees.find((e) => e.uid === user.uid);
      if (byUid) return byUid;
    }
    if (user?.email) {
      const emailLower = user.email.toLowerCase();
      return store.employees.find((e) => e.email.toLowerCase() === emailLower) ?? null;
    }
    return null;
  }, [store, currentEmployeeId, user]);

  const isAdmin = currentEmployee?.system_role === "admin";
  const actorName = currentEmployee?.name || user?.displayName || user?.email || "User";

  const dashboard = useMemo(
    () => (store ? computeDashboard(store) : null),
    [store]
  );

  const logout = async () => {
    await signOut(auth);
  };

  const sendMyPasswordReset = async () => {
    if (user?.email) {
      await sendPasswordResetEmail(auth, user.email);
      showToast(`Password reset email sent to ${user.email}`);
    }
  };

  const sendEmployeePasswordReset = async (email: string) => {
    const trimmed = email.trim();
    if (!trimmed) throw new Error("Employee email is required to send reset link.");
    await sendPasswordResetEmail(auth, trimmed);
    showToast(`Reset link sent to ${trimmed}`);
  };

  const provisionEmployeeLogin = async (employeeId: string, password: string) => {
    const target = store?.employees.find((e) => e.id === employeeId);
    if (!target) throw new Error("Employee record not found.");
    if (!target.email.trim()) throw new Error("Employee email is required.");
    const uid = await provisionEmployeeCredentials(
      target.email.trim(),
      password,
      target.name
    );
    await updateEntity("employees", employeeId, { uid }, syncMode, {
      entity_type: "employee",
      entity_id: employeeId,
      actor_name: actorName,
      action: "updated",
      summary: `Provisioned portal login for ${target.name}`,
    });
    await refresh();
    showToast(`Portal access created for ${target.name}`);
  };

  const purgeWorkspace = async () => {
    await purgeAllCrmCollections();
    await refresh(user);
    showToast("Workspace data cleared", "info");
  };

  const seedDemoData = async () => {
    await seedDemoWorkspace(syncMode, store?.employees ?? [], actorName);
    await refresh(user);
    showToast("Sample B2B demo dataset loaded");
  };

  const updateMyProfile = async (
    patch: Pick<
      Employee,
      "name" | "phone" | "address" | "emergency_contact" | "status" | "skills" | "bio"
    >
  ) => {
    if (!currentEmployee) return;
    const initials = patch.name
      .trim()
      .split(/\s+/)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .slice(0, 2)
      .join("");
    await updateEntity(
      "employees",
      currentEmployee.id,
      { ...patch, avatar_initials: initials || currentEmployee.avatar_initials },
      syncMode
    );
    await refresh();
    showToast("Profile updated");
  };

  const createClient = async (payload: Omit<Client, "id" | "created_at">) => {
    const id = makeId("cli");
    await createEntity(
      "clients",
      { ...payload, id, created_at: new Date().toISOString() },
      syncMode,
      {
        entity_type: "client",
        entity_id: id,
        actor_name: actorName,
        action: "created",
        summary: `Added client account ${payload.company_name}`,
      }
    );
    await refresh();
    showToast(`Added ${payload.company_name}`);
  };

  const updateClient = async (id: string, patch: Partial<Client>) => {
    const target = store?.clients.find((c) => c.id === id);
    await updateEntity("clients", id, patch, syncMode, {
      entity_type: "client",
      entity_id: id,
      actor_name: actorName,
      action: "updated",
      summary: `Updated account ${patch.company_name ?? target?.company_name ?? "client"}`,
    });
    await refresh();
    showToast("Client account updated");
  };

  const deleteClient = async (id: string) => {
    await removeEntity("clients", id, syncMode);
    await refresh();
    showToast("Client account deleted", "info");
  };

  const createInteraction = async (
    payload: Omit<ClientInteraction, "id" | "created_at">
  ) => {
    const id = makeId("int");
    const clientName =
      store?.clients.find((c) => c.id === payload.client_id)?.company_name ?? "client";
    await createEntity(
      "interactions",
      { ...payload, id, created_at: new Date().toISOString() },
      syncMode,
      {
        entity_type: "interaction",
        entity_id: id,
        actor_name: actorName,
        action: "logged",
        summary: `Logged ${payload.type.toLowerCase()} with ${clientName}`,
      }
    );
    await refresh();
    showToast(`${payload.type} logged`);
  };

  const deleteInteraction = async (id: string) => {
    await removeEntity("interactions", id, syncMode);
    await refresh();
    showToast("Interaction deleted", "info");
  };

  const createDeal = async (payload: Omit<Deal, "id" | "created_at">) => {
    const id = makeId("deal");
    await createEntity(
      "deals",
      { ...payload, id, created_at: new Date().toISOString() },
      syncMode,
      {
        entity_type: "deal",
        entity_id: id,
        actor_name: actorName,
        action: "created",
        summary: `Opened deal "${payload.title}"`,
      }
    );
    await refresh();
    showToast(`Created deal "${payload.title}"`);
  };

  const updateDeal = async (id: string, patch: Partial<Deal>) => {
    const target = store?.deals.find((d) => d.id === id);
    await updateEntity("deals", id, patch, syncMode, {
      entity_type: "deal",
      entity_id: id,
      actor_name: actorName,
      action: "updated",
      summary: patch.stage
        ? `Moved "${target?.title ?? "deal"}" to ${patch.stage}`
        : `Updated deal "${patch.title ?? target?.title ?? ""}"`,
    });

    // When a deal closes Won, automatically promote a Prospect client to Active
    if (patch.stage === "Won" && target) {
      const client = store?.clients.find((c) => c.id === target.client_id);
      if (client && client.status === "Prospect") {
        await updateEntity("clients", client.id, { status: "Active" }, syncMode);
      }
    }

    await refresh();
    showToast(patch.stage ? `Deal moved to ${patch.stage}` : "Deal updated");
  };

  const deleteDeal = async (id: string) => {
    await removeEntity("deals", id, syncMode);
    await refresh();
    showToast("Deal deleted", "info");
  };

  const convertDealToProject = async (deal: Deal): Promise<string> => {
    const id = makeId("proj");
    await createEntity<Project>(
      "projects",
      {
        id,
        name: deal.title,
        client_id: deal.client_id,
        service_line: deal.service_line,
        status: "Planning",
        health: "On Track",
        lead_id: deal.owner_id,
        budget: deal.value,
        currency: deal.currency,
        progress: 5,
        start_date: todayISO(),
        due_date: deal.expected_close_date || addDaysISO(30),
        repo_url: "",
        live_url: "",
        description: deal.notes || `Converted from won deal: ${deal.title}`,
        created_at: new Date().toISOString(),
      },
      syncMode,
      {
        entity_type: "project",
        entity_id: id,
        actor_name: actorName,
        action: "converted",
        summary: `Converted won deal "${deal.title}" into an active project`,
      }
    );
    await updateEntity("deals", deal.id, { project_id: id }, syncMode);
    await refresh();
    showToast(`Launched project "${deal.title}"`);
    return id;
  };

  const createProject = async (payload: Omit<Project, "id" | "created_at">) => {
    const id = makeId("proj");
    await createEntity(
      "projects",
      { ...payload, id, created_at: new Date().toISOString() },
      syncMode,
      {
        entity_type: "project",
        entity_id: id,
        actor_name: actorName,
        action: "created",
        summary: `Launched project "${payload.name}"`,
      }
    );
    await refresh();
    showToast(`Created project "${payload.name}"`);
  };

  const updateProject = async (id: string, patch: Partial<Project>) => {
    await updateEntity("projects", id, patch, syncMode);
    await refresh();
    showToast("Project updated");
  };

  const deleteProject = async (id: string) => {
    await removeEntity("projects", id, syncMode);
    await refresh();
    showToast("Project deleted", "info");
  };

  const createTask = async (payload: Omit<ProjectTask, "id" | "created_at">) => {
    const id = makeId("task");
    await createEntity(
      "tasks",
      { ...payload, id, created_at: new Date().toISOString() },
      syncMode,
      {
        entity_type: "task",
        entity_id: id,
        actor_name: actorName,
        action: "assigned",
        summary: `Assigned task "${payload.title}"`,
      }
    );
    await refresh();
    showToast("Task created");
  };

  const updateTask = async (id: string, patch: Partial<ProjectTask>) => {
    await updateEntity("tasks", id, patch, syncMode);
    await refresh();
    showToast("Task updated");
  };

  const deleteTask = async (id: string) => {
    await removeEntity("tasks", id, syncMode);
    await refresh();
    showToast("Task deleted", "info");
  };

  const createEmployee = async (
    payload: Omit<Employee, "id"> & { loginPassword?: string }
  ) => {
    const { loginPassword, ...empFields } = payload;
    let uid = empFields.uid;

    if (loginPassword && empFields.email.trim()) {
      uid = await provisionEmployeeCredentials(
        empFields.email.trim(),
        loginPassword,
        empFields.name
      );
    }

    const id = makeId("emp");
    await createEntity(
      "employees",
      { ...empFields, ...(uid ? { uid } : {}), id },
      syncMode,
      {
        entity_type: "employee",
        entity_id: id,
        actor_name: actorName,
        action: "created",
        summary: `Added ${empFields.name} (${empFields.role})`,
      }
    );
    await refresh();
    showToast(`Added ${empFields.name}`);
  };

  const updateEmployee = async (id: string, patch: Partial<Employee>) => {
    const target = store?.employees.find((e) => e.id === id);
    const nextPatch: Record<string, unknown> = { ...patch };
    if (typeof patch.name === "string" && patch.name.trim() && !patch.avatar_initials) {
      const initials = patch.name
        .trim()
        .split(/\s+/)
        .map((p) => p[0]?.toUpperCase() ?? "")
        .slice(0, 2)
        .join("");
      if (initials) {
        nextPatch.avatar_initials = initials;
      }
    }
    await updateEntity("employees", id, nextPatch, syncMode, {
      entity_type: "employee",
      entity_id: id,
      actor_name: actorName,
      action: "updated",
      summary: `Updated profile for ${patch.name ?? target?.name ?? "team member"}`,
    });
    await refresh();
    showToast("Team profile updated");
  };

  const deleteEmployee = async (id: string) => {
    await removeEntity("employees", id, syncMode);
    await refresh();
    showToast("Team member removed", "info");
  };

  const createLog = async (payload: Omit<TimeLog, "id" | "created_at">) => {
    const id = makeId("tl");
    await createEntity(
      "timeLogs",
      { ...payload, id, created_at: new Date().toISOString() },
      syncMode,
      {
        entity_type: "time_log",
        entity_id: id,
        actor_name: actorName,
        action: "logged",
        summary: `Logged ${payload.hours}h on ${payload.date}`,
      }
    );
    await refresh();
    showToast(`Logged ${payload.hours}h`);
  };

  const approveLog = async (id: string) => {
    await updateEntity("timeLogs", id, { status: "Approved" }, syncMode);
    await refresh();
    showToast("Timesheet approved");
  };

  const deleteLog = async (id: string) => {
    await removeEntity("timeLogs", id, syncMode);
    await refresh();
    showToast("Time entry deleted", "info");
  };

  const createLeave = async (payload: Omit<LeaveRequest, "id" | "created_at">) => {
    const id = makeId("lv");
    await createEntity(
      "leaves",
      { ...payload, id, created_at: new Date().toISOString() },
      syncMode,
      {
        entity_type: "leave",
        entity_id: id,
        actor_name: actorName,
        action: "requested",
        summary: `Submitted ${payload.days}d ${payload.leave_type} leave request`,
      }
    );
    await refresh();
    showToast("Time-off request submitted");
  };

  const reviewLeave = async (id: string, status: "Approved" | "Rejected") => {
    await updateEntity(
      "leaves",
      id,
      { status, reviewed_by: actorName },
      syncMode,
      {
        entity_type: "leave",
        entity_id: id,
        actor_name: actorName,
        action: status.toLowerCase(),
        summary: `${status} leave request`,
      }
    );
    await refresh();
    showToast(`Leave request ${status.toLowerCase()}`);
  };

  const deleteLeave = async (id: string) => {
    await removeEntity("leaves", id, syncMode);
    await refresh();
    showToast("Leave request deleted", "info");
  };

  const createInvoice = async (payload: Omit<Invoice, "id" | "created_at">) => {
    const id = makeId("inv");
    await createEntity(
      "invoices",
      { ...payload, id, created_at: new Date().toISOString() },
      syncMode,
      {
        entity_type: "invoice",
        entity_id: id,
        actor_name: actorName,
        action: "created",
        summary: `Issued invoice ${payload.invoice_number}`,
      }
    );
    await refresh();
    showToast(`Created invoice ${payload.invoice_number}`);
  };

  const updateInvoice = async (id: string, patch: Partial<Invoice>) => {
    await updateEntity("invoices", id, patch, syncMode, {
      entity_type: "invoice",
      entity_id: id,
      actor_name: actorName,
      action: "updated",
      summary: patch.status ? `Invoice marked ${patch.status}` : "Updated invoice",
    });
    await refresh();
    showToast(patch.status ? `Invoice marked ${patch.status}` : "Invoice updated");
  };

  const deleteInvoice = async (id: string) => {
    await removeEntity("invoices", id, syncMode);
    await refresh();
    showToast("Invoice deleted", "info");
  };

  const createEvent = async (payload: Omit<OfficeEvent, "id" | "created_at">) => {
    const id = makeId("evt");
    await createEntity(
      "events",
      { ...payload, id, created_at: new Date().toISOString() },
      syncMode,
      {
        entity_type: "event",
        entity_id: id,
        actor_name: actorName,
        action: "scheduled",
        summary: `Scheduled event "${payload.title}" on ${payload.date}`,
      }
    );
    await refresh();
    showToast("Event scheduled");
  };

  const updateEvent = async (id: string, patch: Partial<OfficeEvent>) => {
    await updateEntity("events", id, patch, syncMode);
    await refresh();
    showToast("Event updated");
  };

  const deleteEvent = async (id: string) => {
    await removeEntity("events", id, syncMode);
    await refresh();
    showToast("Event removed", "info");
  };

  const createExpense = async (payload: Omit<Expense, "id" | "created_at">) => {
    const id = makeId("exp");
    await createEntity(
      "expenses",
      { ...payload, id, created_at: new Date().toISOString() },
      syncMode,
      {
        entity_type: "expense",
        entity_id: id,
        actor_name: actorName,
        action: "recorded",
        summary: `Logged expense "${payload.title}"`,
      }
    );
    await refresh();
    showToast("Expense recorded");
  };

  const deleteExpense = async (id: string) => {
    await removeEntity("expenses", id, syncMode);
    await refresh();
    showToast("Expense deleted", "info");
  };

  const createInvestment = async (payload: Omit<Investment, "id" | "created_at">) => {
    const id = makeId("invst");
    await createEntity(
      "investments",
      { ...payload, id, created_at: new Date().toISOString() },
      syncMode,
      {
        entity_type: "investment",
        entity_id: id,
        actor_name: actorName,
        action: "recorded",
        summary: `Recorded capital "${payload.title}"`,
      }
    );
    await refresh();
    showToast("Capital entry recorded");
  };

  const deleteInvestment = async (id: string) => {
    await removeEntity("investments", id, syncMode);
    await refresh();
    showToast("Capital entry deleted", "info");
  };

  const createAsset = async (payload: Omit<OfficeAsset, "id" | "created_at">) => {
    const id = makeId("ast");
    await createEntity(
      "assets",
      { ...payload, id, created_at: new Date().toISOString() },
      syncMode,
      {
        entity_type: "asset",
        entity_id: id,
        actor_name: actorName,
        action: "added",
        summary: `Registered ${payload.kind}: ${payload.name}`,
      }
    );
    await refresh();
    showToast(`${payload.kind} registered`);
  };

  const updateAsset = async (id: string, patch: Partial<OfficeAsset>) => {
    await updateEntity("assets", id, patch, syncMode);
    await refresh();
    showToast("Asset updated");
  };

  const deleteAsset = async (id: string) => {
    await removeEntity("assets", id, syncMode);
    await refresh();
    showToast("Asset removed", "info");
  };

  const createNote = async (
    payload: Omit<ImportantNote, "id" | "created_at" | "updated_at">
  ) => {
    const now = new Date().toISOString();
    const id = makeId("note");
    await createEntity(
      "notes",
      { ...payload, id, updated_at: now, created_at: now },
      syncMode
    );
    await refresh();
    showToast("Note saved");
  };

  const updateNote = async (id: string, patch: Partial<ImportantNote>) => {
    await updateEntity(
      "notes",
      id,
      { ...patch, updated_at: new Date().toISOString() },
      syncMode
    );
    await refresh();
    showToast("Note updated");
  };

  const deleteNote = async (id: string) => {
    await removeEntity("notes", id, syncMode);
    await refresh();
    showToast("Note deleted", "info");
  };

  return (
    <CrmContext.Provider
      value={{
        user,
        authReady,
        accessDenied,
        currentEmployee,
        isAdmin,
        store,
        dashboard,
        syncMode,
        syncError,
        loading,
        searchQuery,
        setSearchQuery,
        showToast,
        refresh: () => refresh(),
        logout,
        sendMyPasswordReset,
        sendEmployeePasswordReset,
        provisionEmployeeLogin,
        purgeWorkspace,
        seedDemoData,
        updateMyProfile,
        createClient,
        updateClient,
        deleteClient,
        createInteraction,
        deleteInteraction,
        createDeal,
        updateDeal,
        deleteDeal,
        convertDealToProject,
        createProject,
        updateProject,
        deleteProject,
        createTask,
        updateTask,
        deleteTask,
        createEmployee,
        updateEmployee,
        deleteEmployee,
        createLog,
        approveLog,
        deleteLog,
        createLeave,
        reviewLeave,
        deleteLeave,
        createInvoice,
        updateInvoice,
        deleteInvoice,
        createEvent,
        updateEvent,
        deleteEvent,
        createExpense,
        deleteExpense,
        createInvestment,
        deleteInvestment,
        createAsset,
        updateAsset,
        deleteAsset,
        createNote,
        updateNote,
        deleteNote,
      }}
    >
      {children}

      {/* Floating Toast Stack */}
      {toasts.length > 0 && (
        <div className="no-print fixed bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="flex items-center gap-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-xs font-medium text-[var(--text-primary)] shadow-xl"
            >
              {t.tone === "error" ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
              ) : (
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 ${
                    t.tone === "info" ? "text-[#4f46e5]" : "text-emerald-500"
                  }`}
                />
              )}
              <span className="flex-1">{t.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </CrmContext.Provider>
  );
}

export function useCrm() {
  const ctx = useContext(CrmContext);
  if (!ctx) throw new Error("useCrm must be used inside CrmProvider");
  return ctx;
}
