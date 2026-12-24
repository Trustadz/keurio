import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/platform/env";
import { actorFromUser } from "@/application/actor";
import { getActivityFeed, listProjects } from "@/application/projects";
import { getSessionUser } from "@/composition/session";
import { ActivityTimeline } from "@/components/ActivityTimeline";
import { toActivityViews } from "../activity-view";
import ui from "@/styles/ui.module.css";

export const metadata: Metadata = { title: "Activity" };
export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const user = await getSessionUser(await headers());
  if (!user) redirect("/login");
  const actor = actorFromUser(user);
  const [items, projects] = await Promise.all([
    getActivityFeed(actor, 200),
    listProjects(actor, { scope: "all" }),
  ]);
  const projectTitles = new Map(projects.map((summary) => [summary.project.id, summary.project.title]));
  const productNames = new Map(
    projects.flatMap((summary) =>
      summary.products.map((product) => [product.id, product.name] as const),
    ),
  );
  const activity = toActivityViews(items, { projectTitles, productNames });

  return (
    <div className={ui.pageNarrow}>
      <header className={ui.pageHeader}>
        <div>
          <p className={ui.eyebrow}>History</p>
          <h1 className={ui.pageTitle}>Activity</h1>
          <p className={ui.pageSubtitle}>
            Comments and changes from projects you can access. Routine monitoring noise is not
            generated in this version; accepted price history will arrive with monitoring.
          </p>
        </div>
      </header>
      <section className={ui.panel}>
        <div className={ui.panelPad}>
          <ActivityTimeline
            items={activity}
            timeZone={env.timezone}
            currentUserId={user.id}
            canComment={false}
            showProject
          />
        </div>
      </section>
    </div>
  );
}
