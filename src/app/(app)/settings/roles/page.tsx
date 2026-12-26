import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { actorFromUser } from "@/application/actor";
import { listRoles } from "@/application/roles";
import { getSessionUser } from "@/composition/session";
import { AdminRoles } from "@/components/AdminRoles";
import ui from "@/styles/ui.module.css";

export const metadata: Metadata = { title: "Roles" };
export const dynamic = "force-dynamic";

export default async function RolesPage() {
  const user = await getSessionUser(await headers());
  if (!user) redirect("/login");
  if (user.role !== "admin") notFound();
  const roles = await listRoles(actorFromUser(user));
  return (
    <div className={ui.page}>
      <Link href="/settings" className={`${ui.link} ${ui.small}`}>
        <ArrowLeft size={14} aria-hidden="true" /> Settings
      </Link>
      <header className={ui.pageHeader} style={{ marginTop: "0.75rem" }}>
        <h1 className={ui.pageTitle}>Roles</h1>
      </header>
      <AdminRoles
        roles={roles.map((role) => ({
          role: role.role,
          permissions: role.permissions,
        }))}
      />
    </div>
  );
}
