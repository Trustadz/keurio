"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Heart } from "lucide-react";
import { apiRequest } from "./api";
import {
  WISHLIST_PREFERENCE_LABELS,
  type WishlistPreference,
} from "./labels";
import ui from "@/styles/ui.module.css";

export function WishlistPanel({
  projectId,
  intent,
  canManage,
}: {
  projectId: string;
  intent: { preference: WishlistPreference; notes: string | null } | null;
  canManage: boolean;
}) {
  const router = useRouter();
  const [preference, setPreference] = useState<WishlistPreference>(
    intent?.preference ?? "still_deciding",
  );
  const [notes, setNotes] = useState(intent?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/wishlist`, {
        method: "PUT",
        body: { preference, notes: notes || null },
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the wishlist intent.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/wishlist`, { method: "DELETE" });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove the wishlist intent.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={ui.panel}>
      <div className={ui.panelPad}>
        <div className={ui.panelHeader}>
          <div>
            <h2 className={ui.panelTitle}>
              <Heart size={16} aria-hidden="true" /> Wishlist
            </h2>
            <p className={ui.panelSubtitle}>
              A shared view of projects and their intended products. Membership is independent
              of status and priority.
            </p>
          </div>
        </div>
        {canManage ? (
          <form className={ui.stackTight} onSubmit={(event) => void save(event)}>
            <label className={ui.label} htmlFor="wishlist-preference">
              Buying preference
            </label>
            <select
              id="wishlist-preference"
              className={ui.select}
              value={preference}
              onChange={(event) => setPreference(event.currentTarget.value as WishlistPreference)}
            >
              <option value="still_deciding">Still deciding</option>
              <option value="exact">Exact product</option>
              <option value="alternatives">Alternatives acceptable</option>
            </select>
            <label className={ui.label} htmlFor="wishlist-notes">
              Notes <span className={ui.muted}>(optional)</span>
            </label>
            <textarea
              id="wishlist-notes"
              className={ui.textarea}
              value={notes}
              onChange={(event) => setNotes(event.currentTarget.value)}
              rows={3}
            />
            {error ? <p className={ui.error}>{error}</p> : null}
            <div className={ui.cluster}>
              <button type="submit" className={`${ui.button} ${ui.buttonPrimary}`} disabled={busy}>
                {busy ? "Saving…" : intent ? "Save wishlist intent" : "Add to wishlist"}
              </button>
              {intent ? (
                <button
                  type="button"
                  className={`${ui.button} ${ui.buttonSecondary}`}
                  onClick={() => void remove()}
                  disabled={busy}
                >
                  Remove
                </button>
              ) : null}
            </div>
          </form>
        ) : (
          <p className={ui.muted}>
            {intent
              ? `${WISHLIST_PREFERENCE_LABELS[intent.preference]}${intent.notes ? ` · ${intent.notes}` : ""}`
              : "Not on the wishlist."}
          </p>
        )}
      </div>
    </section>
  );
}
