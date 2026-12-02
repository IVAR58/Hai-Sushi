import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Administration — HAI SUSHI",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  await ensureSeeded();
  const admin = await getAuthenticatedAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <AdminDashboardClient
      admin={{
        id: admin.id,
        username: admin.username,
        email: admin.email,
        role: admin.role,
        sessionExpiresAt: admin.sessionExpiresAt.toISOString(),
      }}
    />
  );
}
