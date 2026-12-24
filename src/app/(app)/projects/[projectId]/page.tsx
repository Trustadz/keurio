import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { env } from "@/platform/env";
import { actorFromUser } from "@/application/actor";
import { getProjectDetail } from "@/application/projects";
import { getSessionUser } from "@/composition/session";
import { formatDate } from "@/shared/datetime";
import { formatMoney, moneyToInput } from "@/shared/money";
import { isAppError } from "@/shared/errors";
import { ActivityTimeline } from "@/components/ActivityTimeline";
import { CommentComposer } from "@/components/CommentComposer";
import { ProductFormDialog } from "@/components/ProductFormDialog";
import { ProductQuickStatus } from "@/components/ProductQuickStatus";
import { ProjectHeaderActions } from "@/components/ProjectHeaderActions";
import { ProjectStagePanel } from "@/components/ProjectStagePanel";
import { PurchaseRecordActions } from "@/components/PurchaseRecordActions";
import { WishlistPanel } from "@/components/WishlistPanel";
import {
  PRODUCT_STATUS_LABELS,
  PROJECT_ROLE_LABELS,
  PURCHASE_STATUS_LABELS,
  WORKFLOW_LABELS,
} from "@/components/labels";
import { toActivityViews } from "../../activity-view";
import styles from "./project.module.css";
import ui from "@/styles/ui.module.css";

export const metadata: Metadata = { title: "Project" };
export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const user = await getSessionUser(await headers());
  if (!user) redirect("/login");
  const actor = actorFromUser(user);
  const { projectId } = await params;

  let detail;
  try {
    detail = await getProjectDetail(actor, projectId);
  } catch (error) {
    if (isAppError(error) && (error.code === "not_found" || error.code === "forbidden")) {
      notFound();
    }
    throw error;
  }

  const { project, products, permissions, purchases, wishlist } = detail;
  const productNames = new Map(products.map((product) => [product.id, product.name]));
  const activity = toActivityViews(detail.activity, {
    projectTitles: new Map([[project.id, project.title]]),
    productNames,
  });
  const editValues = {
    id: project.id,
    title: project.title,
    description: project.description,
    budgetAmount: project.budget ? moneyToInput(project.budget) : null,
    budgetCurrency: project.budget?.currency ?? env.defaultCurrency,
    blockerNote: project.blockerNote,
    shoppingIntent: project.shoppingIntent,
    archived: project.archivedAt !== null,
  };

  return (
    <div className={ui.page}>
      <Link href="/projects" className={styles.backLink}>
        <ArrowLeft size={15} aria-hidden="true" /> Projects
      </Link>

      <header className={styles.header}>
        <div>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>{project.title}</h1>
          </div>
          <div className={styles.badges}>
            <span className={`${ui.badge} ${ui.badgePrimary}`}>
              {WORKFLOW_LABELS[project.workflow]}
            </span>
            <span className={`${ui.badge} ${ui.badgeMuted}`}>
              {PROJECT_ROLE_LABELS[detail.role]}
            </span>
            {project.archivedAt ? (
              <span className={`${ui.badge} ${ui.badgeMuted}`}>Archived</span>
            ) : null}
            {project.workflow === "purchased" ? (
              <span className={`${ui.badge} ${ui.badgeSuccess}`}>Completed</span>
            ) : null}
          </div>
        </div>
        <div className={styles.actions}>
          <ProjectHeaderActions
            project={editValues}
            permissions={{
              edit: permissions["project.edit"],
              archive: permissions["project.archive"],
              access: permissions["project.access"],
            }}
            grants={detail.grants ?? []}
            shareable={detail.shareableUsers ?? []}
            defaultCurrency={env.defaultCurrency}
          />
        </div>
      </header>

      {project.archivedAt ? (
        <p className={`${ui.notice} ${ui.noticeWarning}`}>
          This project is archived. Its history is preserved and it is not part of the active
          priority list. Restore it from the header when work resumes.
        </p>
      ) : null}

      <div className={styles.grid}>
        <div className={styles.main}>
          <section className={ui.panel}>
            <div className={ui.panelPad}>
              <div className={ui.panelHeader}>
                <div>
                  <h2 className={ui.panelTitle}>Overview</h2>
                  <p className={ui.panelSubtitle}>
                    Context for the decision, independent of workflow and monitoring.
                  </p>
                </div>
              </div>
              <div className={ui.stackTight}>
                {project.description ? (
                  <p style={{ whiteSpace: "pre-wrap" }}>{project.description}</p>
                ) : (
                  <p className={ui.muted}>No description yet.</p>
                )}
                <div className={ui.cluster}>
                  {project.budget ? (
                    <span className={`${ui.badge} ${ui.badgeMuted}`}>
                      Budget {formatMoney(project.budget)}
                    </span>
                  ) : null}
                  {project.blockerNote ? (
                    <span className={`${ui.badge} ${ui.badgeWarning}`}>
                      Waiting: {project.blockerNote}
                    </span>
                  ) : null}
                  {project.shoppingIntent ? (
                    <span className={`${ui.badge} ${ui.badgePrimary}`}>
                      Intent: {project.shoppingIntent}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </section>

          <section className={ui.panel}>
            <div className={ui.panelPad}>
              <div className={ui.panelHeader}>
                <div>
                  <h2 className={ui.panelTitle}>Products</h2>
                  <p className={ui.panelSubtitle}>
                    Project-scoped candidates. Status is separate from the project stage and from
                    purchase records.
                  </p>
                </div>
                {permissions["product.manage"] ? (
                  <ProductFormDialog
                    projectId={project.id}
                    defaultCurrency={env.defaultCurrency}
                    triggerLabel="Add product"
                  />
                ) : null}
              </div>
              {products.length === 0 ? (
                <p className={ui.muted}>
                  No products yet. Add a product candidate, or keep the project as a research
                  intention until you find one.
                </p>
              ) : (
                <div className={styles.productList}>
                  {products.map((product) => (
                    <article key={product.id} className={styles.productCard}>
                      {product.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={product.imageUrl}
                          alt=""
                          className={styles.productImage}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className={styles.productPlaceholder} aria-hidden="true">
                          {product.name.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div className={styles.productBody}>
                        <h3 className={styles.productName}>
                          <Link href={`/projects/${project.id}/products/${product.id}`}>
                            {product.name}
                          </Link>
                        </h3>
                        <div className={styles.productMeta}>
                          <span className={`${ui.badge} ${ui.badgeMuted}`}>
                            {PRODUCT_STATUS_LABELS[product.status]}
                          </span>
                          {product.targetPrice ? (
                            <span className={`${ui.badge} ${ui.badgePrimary}`}>
                              Target {formatMoney(product.targetPrice)}
                            </span>
                          ) : null}
                          {product.brand || product.model ? (
                            <span className={ui.muted}>
                              {[product.brand, product.model].filter(Boolean).join(" · ")}
                            </span>
                          ) : null}
                        </div>
                        {product.description ? (
                          <p className={styles.productText}>{product.description}</p>
                        ) : null}
                        {product.sourceUrl ? (
                          <p className={styles.productText}>
                            <a
                              href={product.sourceUrl}
                              target="_blank"
                              rel="noreferrer noopener"
                              className={ui.link}
                            >
                              Product link
                            </a>
                          </p>
                        ) : null}
                      </div>
                      <div className={styles.productSide}>
                        <ProductQuickStatus
                          projectId={project.id}
                          productId={product.id}
                          status={product.status}
                          canSelect={permissions["product.select"]}
                        />
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className={ui.panel}>
            <div className={ui.panelPad}>
              <div className={ui.panelHeader}>
                <div>
                  <h2 className={ui.panelTitle}>Purchases</h2>
                  <p className={ui.panelSubtitle}>
                    A purchase record is evidence, not an automatic lifecycle change.
                  </p>
                </div>
              </div>
              {purchases.length === 0 ? (
                <p className={ui.muted}>No purchases recorded yet.</p>
              ) : (
                <div className={styles.purchaseList}>
                  {purchases.map((purchase) => (
                    <article key={purchase.id} className={styles.purchase}>
                      <div className={styles.purchaseTop}>
                        <div>
                          <h3 className={styles.purchaseTitle}>
                            {productNames.get(purchase.productId) ?? "Product"}
                          </h3>
                          <p className={styles.purchaseMeta}>
                            {formatDate(purchase.acquiredOn, env.timezone)} · quantity{" "}
                            {purchase.quantity}
                            {purchase.retailer ? ` · ${purchase.retailer}` : ""}
                            {purchase.amount ? ` · ${formatMoney(purchase.amount)}` : ""}
                          </p>
                          <span className={`${ui.badge} ${ui.badgeMuted}`}>
                            {PURCHASE_STATUS_LABELS[purchase.status]}
                          </span>
                          {purchase.note ? (
                            <p className={styles.purchaseMeta}>{purchase.note}</p>
                          ) : null}
                        </div>
                        {purchase.status === "active" && permissions["purchase.correct"] ? (
                          <PurchaseRecordActions
                            purchaseId={purchase.id}
                            quantity={purchase.quantity}
                            acquiredOn={purchase.acquiredOn}
                            amount={purchase.amount ? moneyToInput(purchase.amount) : null}
                            currency={purchase.amount?.currency ?? null}
                            retailer={purchase.retailer}
                            note={purchase.note}
                            defaultCurrency={env.defaultCurrency}
                            canCorrect
                          />
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className={ui.panel}>
            <div className={ui.panelPad}>
              <div className={ui.panelHeader}>
                <div>
                  <h2 className={ui.panelTitle}>Activity</h2>
                  <p className={ui.panelSubtitle}>
                    Decisions, comments and changes carry actor and time. Reasons stay optional.
                  </p>
                </div>
              </div>
              <div className={ui.stack}>
                <CommentComposer
                  projectId={project.id}
                  canComment={permissions["activity.comment"]}
                />
                <ActivityTimeline
                  items={activity}
                  timeZone={env.timezone}
                  currentUserId={user.id}
                  canComment={permissions["activity.comment"]}
                />
              </div>
            </div>
          </section>
        </div>

        <aside className={styles.side}>
          <ProjectStagePanel
            key={project.workflow}
            projectId={project.id}
            workflow={project.workflow}
            canWorkflow={permissions["project.workflow"]}
            canReorder={permissions["project.priority"]}
          />
          <WishlistPanel
            key={wishlist ? `${wishlist.preference}:${wishlist.notes ?? ""}` : "none"}
            projectId={project.id}
            intent={
              wishlist
                ? { preference: wishlist.preference, notes: wishlist.notes }
                : null
            }
            canManage={permissions["wishlist.manage"]}
          />
        </aside>
      </div>
    </div>
  );
}
