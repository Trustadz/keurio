import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { env } from "@/platform/env";
import { actorFromUser } from "@/application/actor";
import { listWishlist } from "@/application/wishlist";
import { getSessionUser } from "@/composition/session";
import { dateInputValue } from "@/shared/datetime";
import { formatMoney } from "@/shared/money";
import { CaptureLauncher } from "@/components/CaptureLauncher";
import { PurchaseForm } from "@/components/PurchaseForm";
import { PROJECT_ROLE_LABELS, WISHLIST_PREFERENCE_LABELS } from "@/components/labels";
import styles from "./wishlist.module.css";
import ui from "@/styles/ui.module.css";

export const metadata: Metadata = { title: "Wishlist" };
export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const user = await getSessionUser(await headers());
  if (!user) redirect("/login");
  const actor = actorFromUser(user);
  const entries = await listWishlist(actor);
  const today = dateInputValue(new Date(), env.timezone);

  return (
    <div className={ui.pageNarrow}>
      <header className={ui.pageHeader}>
        <div>
          <p className={ui.eyebrow}>Shared view</p>
          <h1 className={ui.pageTitle}>Wishlist</h1>
          <p className={ui.pageSubtitle}>
            A filtered view of projects and their intended products. Membership is independent of
            workflow status, priority and monitoring.
          </p>
        </div>
        <CaptureLauncher defaultCurrency={env.defaultCurrency} label="Capture" />
      </header>

      {entries.length === 0 ? (
        <div className={ui.empty}>
          <h2 className={ui.emptyTitle}>Nothing on the wishlist yet</h2>
          <p className={ui.emptyText}>
            Open a shared project and add its wishlist intent. The partner view will then show only
            the intended products, not every candidate.
          </p>
          <div className={ui.cluster} style={{ justifyContent: "center", marginTop: "1rem" }}>
            <Link href="/projects" className={`${ui.button} ${ui.buttonPrimary}`}>
              Go to projects
            </Link>
          </div>
        </div>
      ) : (
        <div className={styles.entries}>
          {entries.map((entry) => {
            const selected = entry.products.filter((product) => product.status === "selected");
            return (
              <section key={entry.project.id} className={`${ui.panel} ${styles.entry}`}>
                <div className={ui.panelPad}>
                  <div className={styles.entryHeader}>
                    <div>
                      <h2 className={styles.entryTitle}>
                        <Link href={`/projects/${entry.project.id}`}>{entry.project.title}</Link>
                      </h2>
                      <div className={styles.pref}>
                        <span className={`${ui.badge} ${ui.badgePrimary}`}>
                          {WISHLIST_PREFERENCE_LABELS[entry.intent.preference]}
                        </span>
                        <span className={`${ui.badge} ${ui.badgeMuted}`}>
                          {PROJECT_ROLE_LABELS[entry.role]}
                        </span>
                        {entry.project.workflow === "purchased" ? (
                          <span className={`${ui.badge} ${ui.badgeSuccess}`}>Purchased</span>
                        ) : null}
                      </div>
                    </div>
                    <Link href={`/projects/${entry.project.id}`} className={ui.link}>
                      Open project
                    </Link>
                  </div>
                  {entry.intent.notes ? <p className={styles.note}>{entry.intent.notes}</p> : null}
                  {selected.length === 0 ? (
                    <p className={styles.empty}>
                      Still deciding — no product has been selected. Candidates are not treated as
                      desired gifts until someone selects them.
                    </p>
                  ) : (
                    <div className={ui.stack}>
                      {selected.map((product) => {
                        const bought = entry.purchases.some(
                          (purchase) =>
                            purchase.productId === product.id && purchase.status === "active",
                        );
                        return (
                          <article key={product.id} className={styles.product}>
                            <div className={styles.productTop}>
                              <div>
                                <h3 className={styles.productName}>
                                  <Link
                                    href={`/projects/${entry.project.id}/products/${product.id}`}
                                  >
                                    {product.name}
                                  </Link>
                                </h3>
                                <p className={styles.productMeta}>
                                  {product.brand || product.model
                                    ? `${[product.brand, product.model].filter(Boolean).join(" · ")} · `
                                    : ""}
                                  {product.targetPrice
                                    ? `Target ${formatMoney(product.targetPrice)}`
                                    : "No target price"}
                                </p>
                                {bought ? <p className={styles.bought}>Bought</p> : null}
                              </div>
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
                            {entry.permissions["purchase.record"] ? (
                              <details className={styles.purchaseDetails}>
                                <summary>Record a purchase</summary>
                                <PurchaseForm
                                  projectId={entry.project.id}
                                  productId={product.id}
                                  productName={product.name}
                                  defaultCurrency={env.defaultCurrency}
                                  defaultDate={today}
                                  canComplete={entry.permissions["project.workflow"]}
                                />
                              </details>
                            ) : null}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
