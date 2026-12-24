"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShoppingBag } from "lucide-react";
import { apiRequest } from "./api";
import ui from "@/styles/ui.module.css";

export function PurchaseForm({
  projectId,
  productId,
  productName,
  defaultCurrency,
  defaultDate,
  canComplete,
}: {
  projectId: string;
  productId: string;
  productName: string;
  defaultCurrency: string;
  defaultDate: string;
  canComplete: boolean;
}) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [acquiredOn, setAcquiredOn] = useState(defaultDate);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [retailer, setRetailer] = useState("");
  const [note, setNote] = useState("");
  const [alsoComplete, setAlsoComplete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/purchases`, {
        method: "POST",
        body: {
          productId,
          quantity,
          acquiredOn,
          amount: amount || null,
          currency,
          retailer: retailer || null,
          note: note || null,
        },
      });
      if (alsoComplete && canComplete) {
        try {
          await apiRequest(`/api/v1/projects/${projectId}/complete`, {
            method: "POST",
            body: { reason: "Completed with purchase registration" },
          });
        } catch (cause) {
          setError(
            cause instanceof Error
              ? `Purchase recorded, but the project was not marked purchased: ${cause.message}`
              : "Purchase recorded, but the project was not marked purchased.",
          );
          router.refresh();
          return;
        }
      }
      setAmount("");
      setRetailer("");
      setNote("");
      setQuantity(1);
      setAlsoComplete(false);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not record the purchase.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={ui.stackTight} onSubmit={(event) => void submit(event)}>
      <div className={ui.row}>
        <ShoppingBag size={16} aria-hidden="true" />
        <strong>Record a purchase of {productName}</strong>
      </div>
      <div className={ui.fieldRow}>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`purchase-date-${productId}`}>
            Purchased on
          </label>
          <input
            id={`purchase-date-${productId}`}
            className={ui.input}
            type="date"
            value={acquiredOn}
            onChange={(event) => setAcquiredOn(event.currentTarget.value)}
            required
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`purchase-quantity-${productId}`}>
            Quantity
          </label>
          <input
            id={`purchase-quantity-${productId}`}
            className={ui.input}
            type="number"
            min={1}
            value={quantity}
            onChange={(event) => setQuantity(Number(event.currentTarget.value))}
            required
          />
        </div>
      </div>
      <div className={ui.fieldRow}>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`purchase-amount-${productId}`}>
            Actual price <span className={ui.muted}>(optional)</span>
          </label>
          <input
            id={`purchase-amount-${productId}`}
            className={ui.input}
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.currentTarget.value)}
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`purchase-currency-${productId}`}>
            Currency
          </label>
          <input
            id={`purchase-currency-${productId}`}
            className={ui.input}
            value={currency}
            onChange={(event) => setCurrency(event.currentTarget.value.toUpperCase())}
            maxLength={3}
          />
        </div>
      </div>
      <div className={ui.field}>
        <label className={ui.label} htmlFor={`purchase-retailer-${productId}`}>
          Seller / retailer <span className={ui.muted}>(optional)</span>
        </label>
        <input
          id={`purchase-retailer-${productId}`}
          className={ui.input}
          value={retailer}
          onChange={(event) => setRetailer(event.currentTarget.value)}
        />
      </div>
      <div className={ui.field}>
        <label className={ui.label} htmlFor={`purchase-note-${productId}`}>
          Note <span className={ui.muted}>(optional)</span>
        </label>
        <input
          id={`purchase-note-${productId}`}
          className={ui.input}
          value={note}
          onChange={(event) => setNote(event.currentTarget.value)}
        />
      </div>
      {canComplete ? (
        <label className={ui.checkboxRow}>
          <input
            type="checkbox"
            checked={alsoComplete}
            onChange={(event) => setAlsoComplete(event.currentTarget.checked)}
          />
          <span>
            Also mark this project as purchased
            <span className={ui.hint} style={{ display: "block" }}>
              This is a separate explicit action from recording the purchase.
            </span>
          </span>
        </label>
      ) : null}
      {error ? (
        <p className={ui.error} role="alert">
          {error}
        </p>
      ) : null}
      <div>
        <button type="submit" className={`${ui.button} ${ui.buttonPrimary}`} disabled={busy}>
          {busy ? "Recording…" : "Record purchase"}
        </button>
      </div>
    </form>
  );
}
