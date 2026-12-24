"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint, KeyRound } from "lucide-react";
import { authClient } from "@/components/auth-client";
import styles from "../auth.module.css";
import ui from "@/styles/ui.module.css";

export function LoginForm({ oidcEnabled }: { oidcEnabled: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"passkey" | "oidc" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signInWithPasskey() {
    setBusy("passkey");
    setError(null);
    try {
      const result = await authClient.signIn.passkey({ autoFill: false });
      if (result.error) {
        setError(result.error.message || "Passkey sign-in did not complete.");
        return;
      }
      router.push("/projects");
      router.refresh();
    } catch {
      setError("Passkey sign-in did not complete.");
    } finally {
      setBusy(null);
    }
  }

  async function signInWithPocketId() {
    setBusy("oidc");
    setError(null);
    try {
      const result = await authClient.signIn.social({
        provider: "pocketid",
        callbackURL: "/projects",
      });
      if (result.error) {
        setBusy(null);
        setError(result.error.message || "PocketID sign-in did not start.");
      }
    } catch {
      setBusy(null);
      setError("PocketID sign-in did not start. Check the server configuration.");
    }
  }

  return (
    <div>
      <div className={styles.actions}>
        <button
          type="button"
          className={`${ui.button} ${ui.buttonPrimary} ${styles.fullButton}`}
          onClick={() => void signInWithPasskey()}
          disabled={busy !== null}
        >
          <Fingerprint size={18} aria-hidden="true" />
          {busy === "passkey" ? "Waiting for passkey" : "Sign in with a passkey"}
        </button>
        {oidcEnabled ? (
          <>
            <div className={styles.orLine}>or</div>
            <button
              type="button"
              className={`${ui.button} ${ui.buttonSecondary} ${styles.fullButton}`}
              onClick={() => void signInWithPocketId()}
              disabled={busy !== null}
            >
              <KeyRound size={18} aria-hidden="true" />
              {busy === "oidc" ? "Redirecting to PocketID" : "Continue with PocketID"}
            </button>
          </>
        ) : null}
      </div>
      {error ? (
        <p className={ui.error} role="alert">
          {error}
        </p>
      ) : null}
      <p className={styles.finePrint}>
        No passkey on this device? Ask a Keurio administrator for a single-use enrollment link.
      </p>
    </div>
  );
}
