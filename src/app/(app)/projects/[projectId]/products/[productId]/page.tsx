import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { env } from "@/platform/env";
import { actorFromUser } from "@/application/actor";
import { getProductDetail } from "@/application/products";
import { getSessionUser } from "@/composition/session";
import { dateInputValue, formatDate } from "@/shared/datetime";
import { formatMoney, moneyToInput } from "@/shared/money";
import { isAppError } from "@/shared/errors";
import { ActivityTimeline } from "@/components/ActivityTimeline";
import { CommentComposer } from "@/components/CommentComposer";
import { ProductFormDialog } from "@/components/ProductFormDialog";
import { ProductStatusPanel } from "@/components/ProductStatusPanel";
import { PurchaseForm } from "@/components/PurchaseForm";
import { PurchaseRecordActions } from "@/components/PurchaseRecordActions";
import {
  PRODUCT_STATUS_LABELS,
  PROJECT_ROLE_LABELS,
  PURCHASE_STATUS_LABELS,
} from "@/components/labels";
import { toActivityViews } from "../../../../activity-view";
import styles from "../../project.module.css";
import ui from "@/styles/ui.module.css";

export const metadata: Metadata = { title: "Product" };
export const dynamic = "force-dynamic";

export default async function ProductPage({
  params,
}: {
  params: Promise<{ projectId: string; productId: string }>;
}) {
  const user = await getSessionUser(await headers());
  if (!user) redirect("/login");
  const actor = actorFromUser(user);
  const { projectId, productId } = await params;

  let detail;
  try {
    detail = await getProductDetail(actor, projectId, productId);
  } catch (error) {
    if (isAppError(error) && (error.code === "not_found" || error.code === "forbidden")) {
      notFound();
    }
    throw error;
  }

  const { product, project, permissions, purchases } = detail;
  const activity = toActivityViews(detail.activity, {
    projectTitles: new Map([[project.id, project.title]]),
    productNames: new Map([[product.id, product.name]]),
  });
  const today = dateInputValue(new Date(), env.timezone);
  const productFormValues = {
    id: product.id,
    name: product.name,
    brand: product.brand,
    model: product.model,
    variant: product.variant,
    description: product.description,
    sourceUrl: product.sourceUrl,
    imageUrl: product.imageUrl,
    targetAmount: product.targetPrice ? moneyToInput(product.targetPrice) : null,
    targetCurrency: product.targetPrice?.currency ?? env.defaultCurrency,
  };

  return (
    <div className={ui.page}>
      <Link href={`/projects/${project.id}`} className={styles.backLink}>
        <ArrowLeft size={15} aria-hidden="true" /> {project.title}
      </Link>

      <header className={styles.header}>
        <div>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>{product.name}</h1>
          </div>
          <div className={styles.badges}>
            <span className={`${ui.badge} ${ui.badgeMuted}`}>
              {PRODUCT_STATUS_LABELS[product.status]}
            </span>
            <span className={`${ui.badge} ${ui.badgeMuted}`}>
              {PROJECT_ROLE_LABELS[detail.role]}
            </span>
            {product.brand || product.model ? (
              <span className={ui.muted}>
                {[product.brand, product.model].filter(Boolean).join(" · ")}
              </span>
            ) : null}
          </div>
        </div>
        <div className={styles.actions}>
          {permissions["product.manage"] ? (
            <ProductFormDialog
              key={product.updatedAt.toISOString()}
              projectId={project.id}
              product={productFormValues}
              defaultCurrency={env.defaultCurrency}
            />
          ) : null}
        </div>
      </header>

      <div className={styles.grid}>
        <div className={styles.main}>
          <section className={ui.panel}>
            <div className={ui.panelPad}>
              <div className={ui.panelHeader}>
                <div>
                  <h2 className={ui.panelTitle}>Product facts</h2>
                  <p className={ui.panelSubtitle}>
                    Project-scoped product facts. Research evidence and specifications arrive in
                    the research milestone.
                  </p>
                </div>
              </div>
              <div className={ui.stackTight}>
                {product.description ? (
                  <p style={{ whiteSpace: "pre-wrap" }}>{product.description}</p>
                ) : (
                  <p className={ui.muted}>No description yet.</p>
                )}
                <div className={ui.cluster}>
                  {product.variant ? (
                    <span className={`${ui.badge} ${ui.badgeMuted}`}>Variant: {product.variant}</span>
                  ) : null}
                  {product.targetPrice ? (
                    <span className={`${ui.badge} ${ui.badgePrimary}`}>
                      Target {formatMoney(product.targetPrice)}
                    </span>
                  ) : null}
                  {product.sourceUrl ? (
                    <a
                      href={product.sourceUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className={ui.link}
                    >
                      Product link
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
          </section>

          <section className={ui.panel}>
            <div className={ui.panelPad}>
              <div className={ui.panelHeader}>
                <div>
                  <h2 className={ui.panelTitle}>Purchases</h2>
                  <p className={ui.panelSubtitle}>
                    Multiple purchases are allowed. Correct or void a record without erasing its
                    history.
                  </p>
                </div>
              </div>
              {purchases.length === 0 ? (
                <p className={ui.muted}>No purchases recorded for this product yet.</p>
              ) : (
                <div className={styles.purchaseList}>
                  {purchases.map((purchase) => (
                    <article key={purchase.id} className={styles.purchase}>
                      <div className={styles.purchaseTop}>
                        <div>
                          <h3 className={styles.purchaseTitle}>
                            {formatDate(purchase.acquiredOn, env.timezone)} · quantity{" "}
                            {purchase.quantity}
                          </h3>
                          <p className={styles.purchaseMeta}>
                            {purchase.retailer ? `${purchase.retailer} · ` : ""}
                            {purchase.amount ? formatMoney(purchase.amount) : "Price not recorded"}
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
                    Product-specific decisions, comments and changes.
                  </p>
                </div>
              </div>
              <div className={ui.stack}>
                <CommentComposer
                  projectId={project.id}
                  productId={product.id}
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
          <ProductStatusPanel
            key={product.status}
            projectId={project.id}
            productId={product.id}
            status={product.status}
            canSelect={permissions["product.select"]}
          />
          {permissions["purchase.record"] ? (
            <section className={ui.panel}>
              <div className={ui.panelPad}>
                <PurchaseForm
                  projectId={project.id}
                  productId={product.id}
                  productName={product.name}
                  defaultCurrency={env.defaultCurrency}
                  defaultDate={today}
                  canComplete={permissions["project.workflow"]}
                />
              </div>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
