"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "./api";
import ui from "@/styles/ui.module.css";

export function ProfileNameForm({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await apiRequest("/api/v1/me", { method: "PATCH", body: { name } });
      setSaved(true);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not change the name.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={ui.inlineForm} onSubmit={(event) => void submit(event)}>
      <div className={`${ui.field} ${ui.grow}`}>
        <label className={ui.label} htmlFor="profile-name">
          Display name
        </label>
        <input
          id="profile-name"
          className={ui.input}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          required
        />
      </div>
      <button type="submit" className={`${ui.button} ${ui.buttonPrimary} ${ui.alignEnd}`} disabled={busy}>
        {busy ? "Saving…" : "Save name"}
      </button>
      {error ? <p className={ui.error}>{error}</p> : null}
      {saved ? <p className={ui.success}>Name saved.</p> : null}
    </form>
  );
}
