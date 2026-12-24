"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { apiRequest } from "./api";
import styles from "./capture.module.css";
import ui from "@/styles/ui.module.css";

export function CaptureLauncher({
  defaultCurrency,
  label = "Capture",
}: {
  defaultCurrency: string;
  label?: string;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"project" | "product">("project");
  const [title, setTitle] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [productName, setProductName] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [targetCurrency, setTargetCurrency] = useState(defaultCurrency);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function open() {
    setError(null);
    if (dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
  }

  function close() {
    dialogRef.current?.close();
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "project") {
        if (!title.trim()) throw new Error("A project title is required.");
        await apiRequest("/api/v1/projects", { method: "POST", body: { title } });
        close();
        setTitle("");
        router.refresh();
      } else {
        if (!productName.trim() && !sourceUrl.trim()) {
          throw new Error("Enter a product name or a product URL.");
        }
        const result = await apiRequest<{ projectId: string }>("/api/v1/products", {
          method: "POST",
          body: {
            projectTitle: projectTitle.trim() || null,
            productName: productName.trim() || null,
            sourceUrl: sourceUrl.trim() || null,
            targetAmount: targetAmount.trim() || null,
            targetCurrency,
          },
        });
        close();
        router.push(`/projects/${result.projectId}`);
        router.refresh();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the capture.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className={`${ui.button} ${ui.buttonPrimary}`} onClick={open}>
        <Plus size={17} aria-hidden="true" />
        {label}
      </button>
      <dialog ref={dialogRef} className={ui.dialog} aria-labelledby="capture-title">
        <form className={ui.dialogBody} onSubmit={(event) => void submit(event)}>
          <div className={ui.dialogHeader}>
            <h2 id="capture-title" className={ui.dialogTitle}>
              Quick capture
            </h2>
            <button type="button" className={`${ui.button} ${ui.buttonGhost} ${ui.buttonSmall}`} onClick={close}>
              Close
            </button>
          </div>
          <fieldset className={styles.mode}>
            <legend className={ui.srOnly}>What are you capturing?</legend>
            <label className={styles.modeOption}>
              <input
                type="radio"
                name="capture-mode"
                checked={mode === "project"}
                onChange={() => setMode("project")}
              />
              <span className={styles.modeCard}>
                <strong>I want to research a purchase</strong>
                <span>Start with a project title.</span>
              </span>
            </label>
            <label className={styles.modeOption}>
              <input
                type="radio"
                name="capture-mode"
                checked={mode === "product"}
                onChange={() => setMode("product")}
              />
              <span className={styles.modeCard}>
                <strong>I found a product</strong>
                <span>Start with a product name or link.</span>
              </span>
            </label>
          </fieldset>
          {mode === "project" ? (
            <>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="capture-title-input">
                  Project title
                </label>
                <input
                  id="capture-title-input"
                  className={ui.input}
                  value={title}
                  onChange={(event) => setTitle(event.currentTarget.value)}
                  placeholder="e.g. New living-room TV"
                  required
                  autoFocus
                />
              </div>
              <p className={styles.note}>
                A title is enough. Products, budget, notes and research can be added later.
              </p>
            </>
          ) : (
            <>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="capture-project-title">
                  Project title <span className={ui.muted}>(optional)</span>
                </label>
                <input
                  id="capture-project-title"
                  className={ui.input}
                  value={projectTitle}
                  onChange={(event) => setProjectTitle(event.currentTarget.value)}
                  placeholder="Defaults to the product name"
                />
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="capture-product-name">
                  Product name <span className={ui.muted}>(optional if you have a URL)</span>
                </label>
                <input
                  id="capture-product-name"
                  className={ui.input}
                  value={productName}
                  onChange={(event) => setProductName(event.currentTarget.value)}
                  placeholder="e.g. Sony WH-1000XM5"
                  autoFocus
                />
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="capture-source-url">
                  Product URL
                </label>
                <input
                  id="capture-source-url"
                  className={ui.input}
                  type="url"
                  value={sourceUrl}
                  onChange={(event) => setSourceUrl(event.currentTarget.value)}
                  placeholder="https://..."
                />
                <p className={ui.hint}>
                  Keurio stores the link for later research. It does not fetch the page in this
                  version.
                </p>
              </div>
              <div className={ui.fieldRow}>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="capture-target-amount">
                    Target price <span className={ui.muted}>(optional)</span>
                  </label>
                  <input
                    id="capture-target-amount"
                    className={ui.input}
                    inputMode="decimal"
                    value={targetAmount}
                    onChange={(event) => setTargetAmount(event.currentTarget.value)}
                    placeholder="0.00"
                  />
                </div>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="capture-target-currency">
                    Currency
                  </label>
                  <input
                    id="capture-target-currency"
                    className={ui.input}
                    value={targetCurrency}
                    onChange={(event) => setTargetCurrency(event.currentTarget.value.toUpperCase())}
                    maxLength={3}
                  />
                </div>
              </div>
            </>
          )}
          {error ? (
            <p className={ui.error} role="alert">
              {error}
            </p>
          ) : null}
          <div className={ui.dialogFooter}>
            <button type="button" className={`${ui.button} ${ui.buttonSecondary}`} onClick={close}>
              Cancel
            </button>
            <button type="submit" className={`${ui.button} ${ui.buttonPrimary}`} disabled={busy}>
              {busy ? "Saving…" : mode === "project" ? "Add project" : "Add product"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
