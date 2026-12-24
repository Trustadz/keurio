"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint, Plus, Trash2 } from "lucide-react";
import { formatDateTime } from "@/shared/datetime";
import { authClient } from "./auth-client";
import { apiRequest } from "./api";
import ui from "@/styles/ui.module.css";

interface PasskeyItem {
  id: string;
  name: string | null;
  aaguid: string | null;
  createdAt: string | null;
  deviceType: string;
  backedUp: boolean;
}

export function PasskeyManager({
  passkeys,
  timeZone,
}: {
  passkeys: PasskeyItem[];
  timeZone: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    setBusy(true);
    setError(null);
    try {
      const result = await authClient.passkey.addPasskey({ name: "Additional passkey" });
      if (result.error) {
        setError(result.error.message || "The passkey was not created.");
        return;
      }
      router.refresh();
    } catch {
      setError("The passkey was not created.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/me/passkeys/${id}`, { method: "DELETE" });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove the passkey.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={ui.stackTight}>
      <p className={ui.muted}>
        Passkeys are the way you sign in to Keurio when PocketID is not used. Add one for each
        device you trust.
      </p>
      {passkeys.length === 0 ? (
        <p className={ui.muted}>No passkeys are registered on this account yet.</p>
      ) : (
        <ul className={`${ui.stackTight}`} style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {passkeys.map((passkey) => (
            <li key={passkey.id} className={`${ui.card} ${ui.row}`}>
              <Fingerprint size={18} aria-hidden="true" />
              <div className={ui.grow}>
                <strong>{passkey.name || "Passkey"}</strong>
                <div className={ui.small}>
                  {passkey.createdAt ? `Added ${formatDateTime(passkey.createdAt, timeZone)}` : "Added earlier"}
                  {passkey.backedUp ? " · synced" : ""}
                </div>
              </div>
              <button
                type="button"
                className={`${ui.button} ${ui.buttonDanger} ${ui.buttonSmall}`}
                onClick={() => void remove(passkey.id)}
                disabled={busy}
              >
                <Trash2 size={14} aria-hidden="true" /> Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <div>
        <button
          type="button"
          className={`${ui.button} ${ui.buttonPrimary}`}
          onClick={() => void add()}
          disabled={busy}
        >
          <Plus size={15} aria-hidden="true" />
          {busy ? "Waiting for passkey" : "Add a passkey"}
        </button>
      </div>
      {error ? (
        <p className={ui.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
