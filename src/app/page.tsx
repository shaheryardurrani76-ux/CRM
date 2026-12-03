"use client";

import { useCrm } from "@/components/CrmContext";
import { DashboardView } from "@/components/DashboardView";
import { EmployeeDashboardView } from "@/components/EmployeeDashboardView";

export default function HomePage() {
  const { isAdmin } = useCrm();
  return isAdmin ? <DashboardView /> : <EmployeeDashboardView />;
}
