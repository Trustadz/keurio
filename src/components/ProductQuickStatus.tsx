"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiRequest } from "./api";
import { PRODUCT_STATUS_LABELS, type ProductStatus } from "./labels";
import ui from "@/styles/ui.module.css";

export function ProductQuickStatus({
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canSelect) return null;

  async function change(next: ProductStatus) {
    if (next === status) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/products/${productId}/status`, {
        method: "POST",
        body: { status: next },
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not change the product status.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label className={ui.srOnly} htmlFor={`quick-status-${productId}`}>
        Product status
      </label>
      <select
        id={`quick-status-${productId}`}
        className={`${ui.select} ${ui.selectSmall}`}
        value={status}
        disabled={busy}
        onChange={(event) => void change(event.currentTarget.value as ProductStatus)}
      >
        {Object.entries(PRODUCT_STATUS_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      {error ? <p className={ui.error} role="alert">{error}</p> : null}
    </div>
  );
}
