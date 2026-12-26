"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { apiRequest } from "./api";
import { MediaImageField } from "./MediaImageField";
import ui from "@/styles/ui.module.css";

interface ProductFormValues {
  id: string;
  name: string;
  brand: string | null;
  model: string | null;
  variant: string | null;
  description: string | null;
  sourceUrl: string | null;
  imageUrl: string | null;
  imageAssetId: string | null;
  imagePreviewUrl: string | null;
  targetAmount: string | null;
  targetCurrency: string | null;
}

export function ProductFormDialog({
  projectId,
  product,
  defaultCurrency,
  triggerLabel,
}: {
  projectId: string;
  product?: ProductFormValues;
  defaultCurrency: string;
  triggerLabel?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const editing = Boolean(product);
  const [name, setName] = useState(product?.name ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [model, setModel] = useState(product?.model ?? "");
  const [variant, setVariant] = useState(product?.variant ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [sourceUrl, setSourceUrl] = useState(product?.sourceUrl ?? "");
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? "");
  const [imageAssetId, setImageAssetId] = useState(product?.imageAssetId ?? null);
  const [imageAssetPreview, setImageAssetPreview] = useState(product?.imagePreviewUrl ?? null);
  const [targetAmount, setTargetAmount] = useState(product?.targetAmount ?? "");
  const [targetCurrency, setTargetCurrency] = useState(
    product?.targetCurrency ?? defaultCurrency,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);


  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = {
        ...(editing ? {} : { name }),
        brand: brand || null,
        model: model || null,
        variant: variant || null,
        description: description || null,
        sourceUrl: sourceUrl || null,
        imageUrl: imageUrl || null,
        imageAssetId,
        targetAmount: targetAmount || null,
        targetCurrency,
      };
      if (editing && product) {
        await apiRequest(`/api/v1/projects/${projectId}/products/${product.id}`, {
          method: "PATCH",
          body,
        });
      } else {
        await apiRequest(`/api/v1/projects/${projectId}/products`, {
          method: "POST",
          body,
        });
      }
      dialogRef.current?.close();
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the product.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={`${ui.button} ${editing ? ui.buttonSecondary : ui.buttonPrimary}`}
        onClick={() => dialogRef.current?.showModal()}
      >
        {editing ? <Pencil size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
        {triggerLabel ?? (editing ? "Edit product" : "Add product")}
      </button>
      <dialog
        ref={dialogRef}
        className={`${ui.dialog} ${ui.dialogWide}`}
        aria-labelledby={editing ? `product-edit-title-${product?.id}` : `product-add-title-${projectId}`}
      >
        <form className={ui.dialogBody} onSubmit={(event) => void submit(event)}>
          <div className={ui.dialogHeader}>
            <h2
              id={editing ? `product-edit-title-${product?.id}` : `product-add-title-${projectId}`}
              className={ui.dialogTitle}
            >
              {editing ? "Edit product" : "Add a product"}
            </h2>
          </div>
          {editing ? null : (
            <div className={ui.field}>
              <label className={ui.label} htmlFor={`product-name-${product?.id ?? projectId}`}>
                Name
              </label>
              <input
                id={`product-name-${product?.id ?? projectId}`}
                className={ui.input}
                value={name}
                onChange={(event) => setName(event.currentTarget.value)}
                required
                autoFocus
              />
            </div>
          )}
          <div className={ui.fieldRowEqual}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor={`product-brand-${product?.id ?? projectId}`}>
                Brand
              </label>
              <input
                id={`product-brand-${product?.id ?? projectId}`}
                className={ui.input}
                value={brand}
                onChange={(event) => setBrand(event.currentTarget.value)}
              />
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor={`product-model-${product?.id ?? projectId}`}>
                Model / MPN
              </label>
              <input
                id={`product-model-${product?.id ?? projectId}`}
                className={ui.input}
                value={model}
                onChange={(event) => setModel(event.currentTarget.value)}
              />
            </div>
          </div>
          <div className={ui.field}>
            <label className={ui.label} htmlFor={`product-variant-${product?.id ?? projectId}`}>
              Variant
            </label>
            <input
              id={`product-variant-${product?.id ?? projectId}`}
              className={ui.input}
              value={variant}
              onChange={(event) => setVariant(event.currentTarget.value)}
            />
          </div>
          <div className={ui.field}>
            <label className={ui.label} htmlFor={`product-description-${product?.id ?? projectId}`}>
              Description / notes
            </label>
            <textarea
              id={`product-description-${product?.id ?? projectId}`}
              className={ui.textarea}
              value={description}
              onChange={(event) => setDescription(event.currentTarget.value)}
              rows={3}
            />
          </div>
          <div className={ui.field}>
            <label className={ui.label} htmlFor={`product-source-${product?.id ?? projectId}`}>
              Product URL
            </label>
            <input
              id={`product-source-${product?.id ?? projectId}`}
              className={ui.input}
              type="url"
              value={sourceUrl}
              onChange={(event) => setSourceUrl(event.currentTarget.value)}
            />
          </div>
          <MediaImageField
            assetId={imageAssetId}
            previewSrc={imageAssetId ? imageAssetPreview : imageUrl || null}
            onChange={(nextId, nextPreview) => {
              setImageAssetId(nextId);
              setImageAssetPreview(nextPreview);
            }}
            idSuffix={`product-${product?.id ?? projectId}`}
          />
          <div className={ui.field}>
            <label className={ui.label} htmlFor={`product-image-${product?.id ?? projectId}`}>
              Image URL
            </label>
            <input
              id={`product-image-${product?.id ?? projectId}`}
              className={ui.input}
              type="url"
              value={imageUrl}
              onChange={(event) => setImageUrl(event.currentTarget.value)}
            />
          </div>
          <div className={ui.fieldRow}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor={`product-target-${product?.id ?? projectId}`}>
                Target price
              </label>
              <input
                id={`product-target-${product?.id ?? projectId}`}
                className={ui.input}
                inputMode="decimal"
                value={targetAmount}
                onChange={(event) => setTargetAmount(event.currentTarget.value)}
              />
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor={`product-currency-${product?.id ?? projectId}`}>
                Currency
              </label>
              <input
                id={`product-currency-${product?.id ?? projectId}`}
                className={ui.input}
                value={targetCurrency}
                onChange={(event) => setTargetCurrency(event.currentTarget.value.toUpperCase())}
                maxLength={3}
              />
            </div>
          </div>
          {error ? (
            <p className={ui.error} role="alert">
              {error}
            </p>
          ) : null}
          <div className={ui.dialogFooter}>
            <button
              type="button"
              className={`${ui.button} ${ui.buttonSecondary}`}
              onClick={() => dialogRef.current?.close()}
            >
              Cancel
            </button>
            <button type="submit" className={`${ui.button} ${ui.buttonPrimary}`} disabled={busy}>
              {busy ? "Saving…" : editing ? "Save product" : "Add product"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
