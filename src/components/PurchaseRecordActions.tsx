"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "./api";
import ui from "@/styles/ui.module.css";

export function PurchaseRecordActions({
  purchaseId,
  quantity,
  acquiredOn,
  amount,
  currency,
  retailer,
  note,
  defaultCurrency,
  canCorrect,
}: {
  purchaseId: string;
  quantity: number;
  acquiredOn: string;
  amount: string | null;
  currency: string | null;
  retailer: string | null;
  note: string | null;
  defaultCurrency: string;
  canCorrect: boolean;
}) {
  const router = useRouter();
  const correctRef = useRef<HTMLDialogElement>(null);
  const voidRef = useRef<HTMLDialogElement>(null);
  const [nextQuantity, setNextQuantity] = useState(quantity);
  const [nextDate, setNextDate] = useState(acquiredOn);
  const [nextAmount, setNextAmount] = useState(amount ?? "");
  const [nextCurrency, setNextCurrency] = useState(currency ?? defaultCurrency);
  const [nextRetailer, setNextRetailer] = useState(retailer ?? "");
  const [nextNote, setNextNote] = useState(note ?? "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canCorrect) return null;

  async function correct(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/purchases/${purchaseId}`, {
        method: "PATCH",
        body: {
          quantity: nextQuantity,
          acquiredOn: nextDate,
          amount: nextAmount || null,
          currency: nextCurrency,
          retailer: nextRetailer || null,
          note: nextNote || null,
          reason: reason || null,
        },
      });
      correctRef.current?.close();
      setReason("");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not correct the purchase.");
    } finally {
      setBusy(false);
    }
  }

  async function voidRecord(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/purchases/${purchaseId}/void`, {
        method: "POST",
        body: { reason: reason || null },
      });
      voidRef.current?.close();
      setReason("");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not void the purchase.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={ui.cluster}>
        <button
          type="button"
          className={`${ui.button} ${ui.buttonSecondary} ${ui.buttonSmall}`}
          onClick={() => correctRef.current?.showModal()}
        >
          Correct
        </button>
        <button
          type="button"
          className={`${ui.button} ${ui.buttonDanger} ${ui.buttonSmall}`}
          onClick={() => voidRef.current?.showModal()}
        >
          Void
        </button>
      </div>
      <dialog ref={correctRef} className={ui.dialog} aria-labelledby={`correct-title-${purchaseId}`}>
        <form className={ui.dialogBody} onSubmit={(event) => void correct(event)}>
          <h2 id={`correct-title-${purchaseId}`} className={ui.dialogTitle}>
            Correct purchase
          </h2>
          <div className={ui.fieldRow}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor={`correct-date-${purchaseId}`}>
                Purchased on
              </label>
              <input
                id={`correct-date-${purchaseId}`}
                className={ui.input}
                type="date"
                value={nextDate}
                onChange={(event) => setNextDate(event.currentTarget.value)}
                required
              />
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor={`correct-quantity-${purchaseId}`}>
                Quantity
              </label>
              <input
                id={`correct-quantity-${purchaseId}`}
                className={ui.input}
                type="number"
                min={1}
                value={nextQuantity}
                onChange={(event) => setNextQuantity(Number(event.currentTarget.value))}
                required
              />
            </div>
          </div>
          <div className={ui.fieldRow}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor={`correct-amount-${purchaseId}`}>
                Actual price
              </label>
              <input
                id={`correct-amount-${purchaseId}`}
                className={ui.input}
                inputMode="decimal"
                value={nextAmount}
                onChange={(event) => setNextAmount(event.currentTarget.value)}
              />
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor={`correct-currency-${purchaseId}`}>
                Currency
              </label>
              <input
                id={`correct-currency-${purchaseId}`}
                className={ui.input}
                value={nextCurrency}
                onChange={(event) => setNextCurrency(event.currentTarget.value.toUpperCase())}
                maxLength={3}
              />
            </div>
          </div>
          <div className={ui.field}>
            <label className={ui.label} htmlFor={`correct-retailer-${purchaseId}`}>
              Seller / retailer
            </label>
            <input
              id={`correct-retailer-${purchaseId}`}
              className={ui.input}
              value={nextRetailer}
              onChange={(event) => setNextRetailer(event.currentTarget.value)}
            />
          </div>
          <div className={ui.field}>
            <label className={ui.label} htmlFor={`correct-note-${purchaseId}`}>
              Note
            </label>
            <input
              id={`correct-note-${purchaseId}`}
              className={ui.input}
              value={nextNote}
              onChange={(event) => setNextNote(event.currentTarget.value)}
            />
          </div>
          <div className={ui.field}>
            <label className={ui.label} htmlFor={`correct-reason-${purchaseId}`}>
              Reason for correction <span className={ui.muted}>(optional)</span>
            </label>
            <input
              id={`correct-reason-${purchaseId}`}
              className={ui.input}
              value={reason}
              onChange={(event) => setReason(event.currentTarget.value)}
            />
          </div>
          {error ? <p className={ui.error}>{error}</p> : null}
          <div className={ui.dialogFooter}>
            <button
              type="button"
              className={`${ui.button} ${ui.buttonSecondary}`}
              onClick={() => correctRef.current?.close()}
            >
              Cancel
            </button>
            <button type="submit" className={`${ui.button} ${ui.buttonPrimary}`} disabled={busy}>
              {busy ? "Saving…" : "Save correction"}
            </button>
          </div>
        </form>
      </dialog>
      <dialog ref={voidRef} className={ui.dialog} aria-labelledby={`void-title-${purchaseId}`}>
        <form className={ui.dialogBody} onSubmit={(event) => void voidRecord(event)}>
          <h2 id={`void-title-${purchaseId}`} className={ui.dialogTitle}>
            Void this purchase?
          </h2>
          <p className={ui.muted}>
            The record and its history stay in the project. It will no longer count as a purchase.
          </p>
          <div className={ui.field}>
            <label className={ui.label} htmlFor={`void-reason-${purchaseId}`}>
              Reason <span className={ui.muted}>(optional)</span>
            </label>
            <input
              id={`void-reason-${purchaseId}`}
              className={ui.input}
              value={reason}
              onChange={(event) => setReason(event.currentTarget.value)}
            />
          </div>
          {error ? <p className={ui.error}>{error}</p> : null}
          <div className={ui.dialogFooter}>
            <button
              type="button"
              className={`${ui.button} ${ui.buttonSecondary}`}
              onClick={() => voidRef.current?.close()}
            >
              Cancel
            </button>
            <button type="submit" className={`${ui.button} ${ui.buttonDanger}`} disabled={busy}>
              {busy ? "Voiding…" : "Void purchase"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
