"use client";

import { useAuth } from "@/contexts/auth-context";
import { ParentHome } from "@/components/dashboard/ParentHome";
import { StudentDashboard } from "@/components/dashboard/StudentDashboard";

export function HomeDashboard() {
  const { user } = useAuth();
  if (!user) return null;

  if (user.role === "student") {
    return <StudentDashboard />;
  }

  return <ParentHome />;
}
