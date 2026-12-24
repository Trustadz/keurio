"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "./api";
import { PRODUCT_STATUS_LABELS, type ProductStatus } from "./labels";
import ui from "@/styles/ui.module.css";

export function ProductStatusPanel({
  projectId,
  productId,
  status,
  canSelect,
}: {
  projectId: string;
  productId: string;
  status: ProductStatus;
  canSelect: boolean;
}) {
  const router = useRouter();
  const [next, setNext] = useState<ProductStatus>(status);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (next === status) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/products/${productId}/status`, {
        method: "POST",
        body: { status: next, reason: reason || null },
      });
      setReason("");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not change the product status.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={ui.panel}>
      <div className={ui.panelPad}>
        <div className={ui.panelHeader}>
          <div>
            <h2 className={ui.panelTitle}>Selection status</h2>
            <p className={ui.panelSubtitle}>
              A decisive status change is yours to make. Keurio does not auto-select, reject or
              complete a project.
            </p>
          </div>
        </div>
        {canSelect ? (
          <form className={ui.stackTight} onSubmit={(event) => void submit(event)}>
            <label className={ui.label} htmlFor="product-status-select">
              Status
            </label>
            <select
              id="product-status-select"
              className={ui.select}
              value={next}
              onChange={(event) => setNext(event.currentTarget.value as ProductStatus)}
            >
              {Object.entries(PRODUCT_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <label className={ui.label} htmlFor="product-status-reason">
              Reason <span className={ui.muted}>(optional; Markdown is supported)</span>
            </label>
            <textarea
              id="product-status-reason"
              className={ui.textarea}
              value={reason}
              onChange={(event) => setReason(event.currentTarget.value)}
              rows={3}
              placeholder="Why this status? You can always revisit it."
            />
            {error ? (
              <p className={ui.error} role="alert">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              className={`${ui.button} ${ui.buttonPrimary}`}
              disabled={busy || next === status}
            >
              {busy ? "Saving…" : "Update status"}
            </button>
          </form>
        ) : (
          <p className={ui.muted}>Your role can view the product but cannot change selection.</p>
        )}
      </div>
    </section>
  );
}
