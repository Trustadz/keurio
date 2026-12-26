import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { actorFromUser } from "@/application/actor";
import { listAgents } from "@/application/agents";
import { getSessionUser } from "@/composition/session";
import { AdminAgents } from "@/components/AdminAgents";
import ui from "@/styles/ui.module.css";

export const metadata: Metadata = { title: "Agents" };
export const dynamic = "force-dynamic";

export default async function AgentsPage() {
  const user = await getSessionUser(await headers());
  if (!user) redirect("/login");
  if (user.role !== "admin") notFound();
  const actor = actorFromUser(user);
  const agents = await listAgents(actor);
  return (
    <div className={ui.page}>
      <Link href="/settings" className={`${ui.link} ${ui.small}`}>
        <ArrowLeft size={14} aria-hidden="true" /> Settings
      </Link>
      <header className={ui.pageHeader} style={{ marginTop: "0.75rem" }}>
        <h1 className={ui.pageTitle}>Agents</h1>
      </header>
      <AdminAgents
        agents={agents.map((agent) => ({
          id: agent.id,
          name: agent.name,
          createdAt: agent.createdAt.toISOString(),
          tokens: agent.tokens.map((token) => ({
            id: token.id,
            name: token.name,
            scopes: token.scopes,
            createdAt: token.createdAt.toISOString(),
            revokedAt: token.revokedAt?.toISOString() ?? null,
            lastUsedAt: token.lastUsedAt?.toISOString() ?? null,
          })),
        }))}
      />
    </div>
  );
}
