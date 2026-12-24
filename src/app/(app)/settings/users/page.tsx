import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { actorFromUser } from "@/application/actor";
import { listUsers } from "@/application/identity";
import { getSessionUser } from "@/composition/session";
import { AdminUsers } from "@/components/AdminUsers";
import ui from "@/styles/ui.module.css";

export const metadata: Metadata = { title: "Accounts" };
export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const user = await getSessionUser(await headers());
  if (!user) redirect("/login");
  if (user.role !== "admin") notFound();
  const actor = actorFromUser(user);
  const users = await listUsers(actor);

  return (
    <div className={ui.page}>
      <Link href="/settings" className={`${ui.link} ${ui.small}`}>
        <ArrowLeft size={14} aria-hidden="true" /> Settings
      </Link>
      <header className={ui.pageHeader} style={{ marginTop: "0.75rem" }}>
        <div>
          <p className={ui.eyebrow}>Administration</p>
          <h1 className={ui.pageTitle}>Accounts</h1>
          <p className={ui.pageSubtitle}>
            App roles and access recovery. A Keurio administrator is a trusted system operator,
            not an implicit reader of private projects.
          </p>
        </div>
      </header>
      <AdminUsers
        users={users.map((account) => ({
          id: account.id,
          name: account.name,
          email: account.email,
          role: account.role,
          disabled: account.disabledAt !== null,
        }))}
        currentUserId={user.id}
      />
    </div>
  );
}
