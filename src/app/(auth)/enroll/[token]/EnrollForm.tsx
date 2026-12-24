"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint } from "lucide-react";
import { authClient } from "@/components/auth-client";
import styles from "../../auth.module.css";
import ui from "@/styles/ui.module.css";

export function EnrollForm({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enroll() {
    setBusy(true);
    setError(null);
    try {
      const result = await authClient.passkey.addPasskey({
        context: token,
        createSession: true,
        name: "Keurio passkey",
      });
      if (result.error) {
        setError(result.error.message || "The passkey was not created.");
        return;
      }
      router.push("/projects");
      router.refresh();
    } catch {
      setError("The passkey was not created. The link may have expired or been used already.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className={styles.actions}>
        <button
          type="button"
          className={`${ui.button} ${ui.buttonPrimary} ${styles.fullButton}`}
          onClick={() => void enroll()}
          disabled={busy}
        >
          <Fingerprint size={18} aria-hidden="true" />
          {busy ? "Waiting for passkey" : "Create a passkey"}
        </button>
      </div>
      {error ? (
        <p className={ui.error} role="alert">
          {error}
        </p>
      ) : null}
      <p className={styles.finePrint}>
        This link is single-use and expires. It does not reveal a password and cannot be
        recovered from Keurio after it is used.
      </p>
    </div>
  );
}
