import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Archive, ArrowLeft, Check, LayoutGrid, List, Search } from "lucide-react";
import { env } from "@/platform/env";
import { actorFromUser } from "@/application/actor";
import { listProjects } from "@/application/projects";
import { getSessionUser } from "@/composition/session";
import { formatMoney } from "@/shared/money";
import { CaptureLauncher } from "@/components/CaptureLauncher";
import { ProjectsBoard } from "@/components/ProjectsBoard";
import { ProjectsList } from "@/components/ProjectsList";
import type { ProjectCardData } from "@/components/project-types";
import styles from "./projects.module.css";
import ui from "@/styles/ui.module.css";

export const metadata: Metadata = { title: "Projects" };
export const dynamic = "force-dynamic";

function hrefWith(values: {
  q?: string;
  view?: string;
  scope?: "archived";
}): string {
  const params = new URLSearchParams();
  if (values.q) params.set("q", values.q);
  if (values.view) params.set("view", values.view);
  if (values.scope) params.set("scope", values.scope);
  const query = params.toString();
  return query ? `/projects?${query}` : "/projects";
}

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser(await headers());
  if (!user) redirect("/login");
  const actor = actorFromUser(user);
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const archived = params.scope === "archived";
  const view = archived || params.view !== "list" ? (archived ? "list" : "board") : "list";
  const summaries = await listProjects(actor, {
    scope: archived ? "archived" : "active",
    q,
  });

  const cards: ProjectCardData[] = summaries.map((summary) => {
    const selected =
      summary.products.find((product) => product.status === "selected") ??
      summary.products.find((product) => product.status === "shortlisted") ??
      summary.products[0];
    const active = summary.project.archivedAt === null && summary.project.workflow !== "purchased";
    return {
      id: summary.project.id,
      title: summary.project.title,
      workflow: summary.project.workflow,
      productName: selected?.name ?? null,
      productStatus: selected?.status ?? null,
      imageUrl: selected?.imageUrl ?? null,
      targetPrice: selected?.targetPrice ? formatMoney(selected.targetPrice) : null,
      budget: summary.project.budget ? formatMoney(summary.project.budget) : null,
      blockerNote: summary.project.blockerNote,
      wishlist: summary.wishlist !== null,
      workflowChangedAt: summary.project.workflowChangedAt.toISOString(),
      archived: summary.project.archivedAt !== null,
      canEdit: summary.permissions["project.edit"],
      canMoveWorkflow: summary.permissions["project.workflow"],
      canReorder: summary.permissions["project.priority"] && active,
      canArchive: summary.permissions["project.archive"],
    };
  });

  return (
    <div className={ui.page}>
      <header className={ui.pageHeader}>
        <div className={styles.headerCopy}>
          <p className={ui.eyebrow}>Household purchases</p>
          <h1 className={ui.pageTitle}>Projects</h1>
          <p className={ui.pageSubtitle}>
            One shared intention per project. Workflow stages and household priority are
            independent: moving a card does not reorder it, and reordering does not change its
            stage.
          </p>
        </div>
        <CaptureLauncher defaultCurrency={env.defaultCurrency} />
      </header>

      <div className={styles.toolbar}>
        <form className={styles.search} method="get" action="/projects">
          {view === "list" ? <input type="hidden" name="view" value="list" /> : null}
          {archived ? <input type="hidden" name="scope" value="archived" /> : null}
          <div className={ui.field}>
            <label className={ui.srOnly} htmlFor="project-search">
              Search projects
            </label>
            <input
              id="project-search"
              name="q"
              className={ui.input}
              defaultValue={q}
              placeholder="Search titles and products"
            />
          </div>
          <button type="submit" className={`${ui.button} ${ui.buttonSecondary}`}>
            <Search size={16} aria-hidden="true" />
            Search
          </button>
          {q ? (
            <Link
              href={hrefWith({ view: view === "list" ? "list" : undefined, scope: archived ? "archived" : undefined })}
              className={ui.link}
            >
              Clear
            </Link>
          ) : null}
        </form>

        <div className={styles.filters}>
          {!archived ? (
            <>
              <Link
                href={hrefWith({ q })}
                className={`${styles.filterLink} ${view === "board" ? styles.filterActive : ""}`}
                aria-current={view === "board" ? "page" : undefined}
              >
                <LayoutGrid size={15} aria-hidden="true" />
                Board
              </Link>
              <Link
                href={hrefWith({ q, view: "list" })}
                className={`${styles.filterLink} ${view === "list" ? styles.filterActive : ""}`}
                aria-current={view === "list" ? "page" : undefined}
              >
                <List size={15} aria-hidden="true" />
                Priority list
              </Link>
              <Link
                href={hrefWith({ q, scope: "archived" })}
                className={styles.archiveLink}
              >
                <Archive size={14} aria-hidden="true" /> Archive
              </Link>
            </>
          ) : (
            <Link href={hrefWith({ q })} className={styles.archiveLink}>
              <ArrowLeft size={14} aria-hidden="true" /> Back to active projects
            </Link>
          )}
        </div>
      </div>

      {archived ? (
        <p className={ui.notice}>
          Archived projects are kept for history. Open one to restore it. They are not part of the
          active priority order.
        </p>
      ) : (
        <p className={styles.metaRow}>
          {view === "board" ? (
            <>
              <span className={`${ui.badge} ${ui.badgeMuted}`}>
                <Check size={11} aria-hidden="true" /> Drag to change status
              </span>
              <span className={ui.muted}>Use the priority list to change order.</span>
            </>
          ) : (
            <>
              <span className={`${ui.badge} ${ui.badgeMuted}`}>
                <Check size={11} aria-hidden="true" /> Use the arrows to change priority
              </span>
              <span className={ui.muted}>Changing stage does not reorder the project.</span>
            </>
          )}
        </p>
      )}

      {cards.length === 0 ? (
        <div className={ui.empty}>
          <h2 className={ui.emptyTitle}>{q ? "No matching projects" : archived ? "No archived projects" : "Start with a purchase thought"}</h2>
          <p className={ui.emptyText}>
            {q
              ? "Try a different search. Only projects you can access are searched."
              : archived
                ? "Projects you archive will appear here."
                : "A title is enough. You can add products, research and links as the thought grows."}
          </p>
          <p className={ui.emptyText} style={{ marginTop: "0.9rem" }}>
            Use the Capture button above to add the first thought.
          </p>
        </div>
      ) : view === "board" ? (
        <ProjectsBoard projects={cards} />
      ) : (
        <ProjectsList projects={cards} />
      )}
    </div>
  );
}
