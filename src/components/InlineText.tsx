"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "./api";
import styles from "./inline-text.module.css";

export function InlineText({
  value,
  label,
  endpoint,
  field,
  editable = true,
  className,
  allowEmpty = false,
  emptyLabel = "—",
  method = "PATCH",
  extraBody,
}: {
  value: string;
  label: string;
  endpoint: string;
  field: string;
  editable?: boolean;
  className?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
  method?: "PATCH" | "PUT";
  extraBody?: Record<string, unknown>;
}) {
  const router = useRouter();
  const skipSave = useRef(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function begin() {
    setDraft(value);
    setError(null);
    setEditing(true);
  }

  async function save() {
    if (skipSave.current) {
      skipSave.current = false;
      setEditing(false);
      setError(null);
      return;
    }
    const trimmed = draft.trim();
    if (!trimmed && !allowEmpty) {
      setError(`${label} is required`);
      return;
    }
    if (trimmed === value) {
      setEditing(false);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiRequest(endpoint, {
        method,
        body: { ...(extraBody ?? {}), [field]: allowEmpty && !trimmed ? null : trimmed },
      });
      setEditing(false);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the change.");
    } finally {
      setBusy(false);
    }
  }

  if (!editable) return <span className={className}>{value}</span>;

  return (
    <span className={styles.wrap}>
      {editing ? (
        <input
          className={`${className ?? ""} ${styles.input}`}
          value={draft}
          aria-label={label}
          disabled={busy}
          autoFocus
          onChange={(event) => setDraft(event.currentTarget.value)}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={() => void save()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
            if (event.key === "Escape") {
              skipSave.current = true;
              event.currentTarget.blur();
            }
          }}
        />
      ) : (
        <button
          type="button"
          className={`${styles.display} ${className ?? ""}`}
          onClick={begin}
          aria-label={`Edit ${label}`}
        >
          {value || emptyLabel}
        </button>
      )}
      {error ? (
        <span className={styles.error} role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}
