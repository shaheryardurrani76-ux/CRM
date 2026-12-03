export type ServiceLine =
  | "Web & App Development"
  | "Custom ERP & POS"
  | "SEO & Search Optimization"
  | "Digital Marketing";

export type Currency = "USD" | "PKR" | "GBP" | "AED";

export type LeadSource =
  | "Inbound Web"
  | "Referral"
  | "LinkedIn"
  | "Outbound"
  | "Partner"
  | "Upwork / Clutch"
  | "Event";

export type InteractionType = "Call" | "Email" | "Meeting" | "Proposal" | "Note";

export interface ClientContact {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  is_primary?: boolean;
}

export interface ClientInteraction {
  id: string;
  client_id: string;
  deal_id?: string | null;
  type: InteractionType;
  summary: string;
  outcome?: string;
  actor_name: string;
  date: string;
  created_at: string;
}

export type ClientTier = "Retainer" | "Enterprise" | "Growth" | "One-Time";
export type ClientStatus = "Active" | "Prospect" | "Paused" | "Churned";

export interface Client {
  id: string;
  company_name: string;
  contact_name: string;
  email: string;
  phone: string;
  website?: string;
  country: string;
  city: string;
  industry: string;
  tier: ClientTier;
  status: ClientStatus;
  currency: Currency;
  lead_source?: LeadSource;
  account_owner_id?: string | null;
  follow_up_date?: string;
  contacts?: ClientContact[];
  notes: string;
  created_at: string;
}

export type DealStage =
  | "Lead"
  | "Qualified"
  | "Proposal Sent"
  | "Negotiation"
  | "Won"
  | "Lost";

export interface Deal {
  id: string;
  title: string;
  client_id: string;
  client_name?: string;
  service_line: ServiceLine;
  stage: DealStage;
  value: number;
  currency: Currency;
  probability: number;
  owner_id: string | null;
  owner_name?: string;
  expected_close_date: string;
  next_action: string;
  next_action_date?: string;
  lead_source?: LeadSource;
  lost_reason?: string;
  project_id?: string | null;
  notes: string;
  created_at: string;
}

export type ProjectStatus =
  | "Planning"
  | "In Progress"
  | "QA & Review"
  | "Blocked"
  | "Completed";

export type ProjectHealth = "On Track" | "At Risk" | "Delayed";

export interface Project {
  id: string;
  name: string;
  client_id: string;
  client_name?: string;
  service_line: ServiceLine;
  status: ProjectStatus;
  health: ProjectHealth;
  lead_id: string | null;
  lead_name?: string;
  budget: number;
  currency: Currency;
  progress: number;
  start_date: string;
  due_date: string;
  repo_url: string;
  live_url: string;
  description: string;
  created_at: string;
  logged_hours?: number;
  task_count?: number;
  done_task_count?: number;
}

export type TaskStatus = "Todo" | "In Progress" | "Review" | "Done";
export type TaskPriority = "Low" | "Medium" | "High" | "Urgent";

export interface ProjectTask {
  id: string;
  project_id: string;
  project_name?: string;
  title: string;
  assignee_id: string | null;
  assignee_name?: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string;
  estimated_hours: number;
  created_at: string;
}

export type Department =
  | "Leadership"
  | "Engineering"
  | "ERP & Systems"
  | "SEO & Growth"
  | "Operations";

export const EXECUTIVE_ROLES = [
  "Co-Founder",
  "Investor",
  "CEO",
  "CTO",
  "CFO",
  "COO",
  "Managing Partner",
] as const;

export const COMPANY_ROLE_GROUPS: ReadonlyArray<{
  label: string;
  roles: readonly string[];
}> = [
  {
    label: "Executive & Investors",
    roles: EXECUTIVE_ROLES,
  },
  {
    label: "Engineering & Delivery",
    roles: [
      "Engineering Lead",
      "Full-Stack Engineer",
      "Frontend Engineer",
      "Backend Engineer",
      "Mobile Developer",
      "QA Engineer",
      "UI/UX Designer",
      "ERP / POS Specialist",
    ],
  },
  {
    label: "Growth & Operations",
    roles: [
      "Project Manager",
      "Account Executive",
      "SEO Specialist",
      "Digital Marketing Lead",
      "Sales / BD Executive",
      "HR & Operations",
    ],
  },
];

export const ALL_COMPANY_ROLES: readonly string[] = COMPANY_ROLE_GROUPS.flatMap(
  (g) => g.roles
);

export type EmploymentType = "Full-Time" | "Contract" | "Part-Time";
export type EmployeeStatus = "Active" | "On Leave" | "Remote";
export type SystemRole = "admin" | "employee";

export interface Employee {
  id: string;
  uid?: string;
  system_role: SystemRole;
  name: string;
  role: string;
  department: Department;
  email: string;
  phone: string;
  address?: string;
  emergency_contact?: string;
  employment_type: EmploymentType;
  status: EmployeeStatus;
  hourly_rate: number;
  monthly_salary: number;
  currency: Currency;
  join_date: string;
  skills: string;
  annual_leave_quota: number;
  sick_leave_quota: number;
  casual_leave_quota: number;
  avatar_initials: string;
  bio: string;
  used_annual_days?: number;
  used_sick_days?: number;
  used_casual_days?: number;
  hours_this_month?: number;
}

export interface TimeLog {
  id: string;
  employee_id: string;
  employee_name?: string;
  project_id: string | null;
  project_name?: string;
  date: string;
  clock_in: string;
  clock_out: string;
  hours: number;
  billable: boolean;
  description: string;
  status: "Logged" | "Approved";
  created_at: string;
}

export type LeaveType = "Annual" | "Sick" | "Casual" | "Unpaid";
export type LeaveStatus = "Pending" | "Approved" | "Rejected";

export interface LeaveRequest {
  id: string;
  employee_id: string;
  employee_name?: string;
  employee_role?: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  reviewed_by: string;
  created_at: string;
}

export type InvoiceStatus = "Draft" | "Sent" | "Paid" | "Overdue";

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unit_price: number;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  client_id: string;
  client_name?: string;
  project_id: string | null;
  project_name?: string;
  amount: number;
  currency: Currency;
  status: InvoiceStatus;
  issue_date: string;
  due_date: string;
  paid_date: string;
  line_items?: InvoiceLineItem[];
  tax_rate?: number;
  discount?: number;
  payment_terms?: string;
  notes: string;
  created_at: string;
}

export type EventCategory =
  | "Client Meeting"
  | "Company Event"
  | "Project Milestone"
  | "Team Sync"
  | "Deadline";

export interface OfficeEvent {
  id: string;
  title: string;
  category: EventCategory;
  date: string;
  time: string;
  location: string;
  notes: string;
  created_by: string;
  created_at: string;
}

export type ExpenseCategory =
  | "Office Rent & Utilities"
  | "Software & Cloud"
  | "Payroll & Contractors"
  | "Marketing & Ads"
  | "Equipment & Supplies"
  | "Travel & Operations";

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  currency: Currency;
  date: string;
  paid_by: string;
  recurring: boolean;
  notes: string;
  created_at: string;
}

export type InvestmentType =
  | "Founder Capital"
  | "Equipment & CapEx"
  | "Product R&D"
  | "Marketing Growth"
  | "External / Angel";

export interface Investment {
  id: string;
  title: string;
  investment_type: InvestmentType;
  investor_name: string;
  amount: number;
  currency: Currency;
  date: string;
  notes: string;
  created_at: string;
}

export type AssetKind = "Asset" | "Furniture" | "Resource";
export type AssetCondition = "New" | "Good" | "Needs Repair" | "Retired";

export interface OfficeAsset {
  id: string;
  kind: AssetKind;
  name: string;
  category: string;
  serial_or_url: string;
  assigned_to: string;
  location: string;
  condition: AssetCondition;
  value: number;
  currency: Currency;
  purchase_date: string;
  notes: string;
  created_at: string;
}

export type NoteCategory =
  | "Executive"
  | "Operations"
  | "Client"
  | "Legal & Compliance"
  | "Idea";

export interface ImportantNote {
  id: string;
  title: string;
  category: NoteCategory;
  pinned: boolean;
  content: string;
  author_name: string;
  updated_at: string;
  created_at: string;
}

export interface Activity {
  id: string;
  entity_type: string;
  entity_id: string;
  actor_name: string;
  action: string;
  summary: string;
  created_at: string;
}

export interface CrmStore {
  clients: Client[];
  employees: Employee[];
  deals: Deal[];
  projects: Project[];
  tasks: ProjectTask[];
  timeLogs: TimeLog[];
  leaves: LeaveRequest[];
  invoices: Invoice[];
  events: OfficeEvent[];
  expenses: Expense[];
  investments: Investment[];
  assets: OfficeAsset[];
  notes: ImportantNote[];
  interactions: ClientInteraction[];
  activities: Activity[];
}
