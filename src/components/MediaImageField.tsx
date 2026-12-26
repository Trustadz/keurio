"use client";

import { useRef, useState } from "react";
import { X } from "lucide-react";
import { apiUpload } from "./api";
import { uploadedImageUrl } from "@/shared/media";
import ui from "@/styles/ui.module.css";
import styles from "./media-field.module.css";

export function MediaImageField({
  assetId,
  previewSrc,
  onChange,
  label = "Image",
  idSuffix,
}: {
  assetId: string | null;
  previewSrc: string | null;
  onChange: (assetId: string | null, previewSrc: string | null) => void;
  label?: string;
  idSuffix: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputId = `image-${idSuffix}`;

  async function select(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const uploaded = await apiUpload(file);
      onChange(uploaded.id, uploadedImageUrl(uploaded.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The image was not uploaded.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className={ui.field}>
      <label className={ui.label} htmlFor={inputId}>
        {label}
      </label>
      {previewSrc ? (
        <div className={styles.previewWrap}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewSrc} alt="" className={styles.preview} referrerPolicy="no-referrer" />
          {assetId ? (
            <button
              type="button"
              className={`${ui.button} ${ui.buttonSecondary} ${ui.buttonSmall}`}
              onClick={() => onChange(null, null)}
              disabled={busy}
            >
              <X size={14} aria-hidden="true" /> Remove image
            </button>
          ) : null}
        </div>
      ) : null}
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(event) => void select(event)}
        disabled={busy}
      />
      {busy ? <p className={ui.small}>Uploading…</p> : null}
      {error ? (
        <p className={ui.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
