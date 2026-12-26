"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Archive } from "lucide-react";
import { apiRequest } from "./api";
import { InlineText } from "./InlineText";
import type {
  ResearchProduct,
  ResearchSource,
  ResearchSpecEquivalence,
  ResearchSpecField,
  ResearchSpecification,
} from "./research-types";
import ui from "@/styles/ui.module.css";
import styles from "./research.module.css";

function sourceLabel(source: ResearchSource): string {
  if (source.title) return source.title;
  try {
    return new URL(source.url).hostname;
  } catch {
    return source.url;
  }
}

function SpecificationCell({
  spec,
  field,
  product,
  source,
  conflicting,
  canContribute,
}: {
  spec: ResearchSpecification;
  field: ResearchSpecField;
  product: ResearchProduct;
  source: ResearchSource | null;
  conflicting: boolean;
  canContribute: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function archive() {
    if (!window.confirm(`Archive “${field.label}: ${spec.value}” for ${product.name}?`)) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/specifications/${spec.id}`, { method: "DELETE" });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not archive the specification.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.specClaim}>
      <div className={styles.specValueLine}>
        <InlineText
          value={spec.value}
          label={`specification value for ${product.name}`}
          endpoint={`/api/v1/specifications/${spec.id}`}
          field="value"
          editable={canContribute}
          className={styles.specValue}
        />
        <InlineText
          value={spec.unit ?? ""}
          label={`unit for ${product.name}`}
          endpoint={`/api/v1/specifications/${spec.id}`}
          field="unit"
          editable={canContribute}
          allowEmpty
          emptyLabel="—"
          className={styles.specUnit}
        />
        {canContribute ? (
          <button
            type="button"
            className={`${ui.button} ${ui.buttonGhost} ${ui.buttonSmall}`}
            aria-label={`Archive ${field.label} ${spec.value} for ${product.name}`}
            onClick={() => void archive()}
            disabled={busy}
          >
            <Archive size={13} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <div className={styles.specMeta}>
        <span className={styles.specFieldLabel}>{field.label}</span>
        {source ? (
          <a href={source.url} target="_blank" rel="noreferrer" className={ui.link}>
            {sourceLabel(source)}
          </a>
        ) : null}
        {conflicting ? <span className={`${ui.badge} ${ui.badgeWarning}`}>Conflict</span> : null}
      </div>
      {spec.note ? <p className={styles.specNote}>{spec.note}</p> : null}
      {error ? (
        <p className={ui.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function AddSpecificationForm({
  projectId,
  products,
  onAdded,
}: {
  projectId: string;
  products: ResearchProduct[];
  onAdded: () => void;
}) {
  const router = useRouter();
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [label, setLabel] = useState("");
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceTitle, setSourceTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/specifications`, {
        method: "POST",
        body: {
          productId,
          label,
          value,
          unit: unit || null,
          source: sourceUrl.trim()
            ? { url: sourceUrl, title: sourceTitle || null }
            : null,
        },
      });
      setLabel("");
      setValue("");
      setUnit("");
      setSourceUrl("");
      setSourceTitle("");
      onAdded();
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add the specification.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className={styles.disclosure}>
      <summary>Add specification</summary>
      <form className={styles.specForm} onSubmit={(event) => void submit(event)}>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="spec-product">
            Product
          </label>
          <select
            id="spec-product"
            className={ui.select}
            value={productId}
            onChange={(event) => setProductId(event.currentTarget.value)}
          >
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="spec-label">
            Field
          </label>
          <input
            id="spec-label"
            className={ui.input}
            value={label}
            onChange={(event) => setLabel(event.currentTarget.value)}
            required
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="spec-value">
            Value
          </label>
          <input
            id="spec-value"
            className={ui.input}
            value={value}
            onChange={(event) => setValue(event.currentTarget.value)}
            required
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="spec-unit">
            Unit
          </label>
          <input
            id="spec-unit"
            className={ui.input}
            value={unit}
            onChange={(event) => setUnit(event.currentTarget.value)}
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="spec-source-url">
            Source URL
          </label>
          <input
            id="spec-source-url"
            className={ui.input}
            type="url"
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.currentTarget.value)}
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="spec-source-title">
            Source title
          </label>
          <input
            id="spec-source-title"
            className={ui.input}
            value={sourceTitle}
            onChange={(event) => setSourceTitle(event.currentTarget.value)}
          />
        </div>
        <div className={styles.specFormActions}>
          <button type="submit" className={`${ui.button} ${ui.buttonPrimary}`} disabled={busy}>
            {busy ? "Adding…" : "Add specification"}
          </button>
        </div>
        {error ? (
          <p className={ui.error} role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </details>
  );
}

function LinkFieldsForm({
  projectId,
  fields,
  onLinked,
}: {
  projectId: string;
  fields: ResearchSpecField[];
  onLinked: () => void;
}) {
  const router = useRouter();
  const [left, setLeft] = useState(fields[0]?.id ?? "");
  const [right, setRight] = useState(fields[1]?.id ?? "");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/spec-fields/link`, {
        method: "POST",
        body: { fieldIds: [left, right], label },
      });
      setLabel("");
      onLinked();
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not link the fields.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className={styles.disclosure}>
      <summary>Link fields</summary>
      <form className={styles.linkForm} onSubmit={(event) => void submit(event)}>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="link-field-left">
            Field
          </label>
          <select
            id="link-field-left"
            className={ui.select}
            value={left}
            onChange={(event) => setLeft(event.currentTarget.value)}
          >
            {fields.map((field) => (
              <option key={field.id} value={field.id}>
                {field.label}
              </option>
            ))}
          </select>
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="link-field-right">
            Field
          </label>
          <select
            id="link-field-right"
            className={ui.select}
            value={right}
            onChange={(event) => setRight(event.currentTarget.value)}
          >
            {fields.map((field) => (
              <option key={field.id} value={field.id}>
                {field.label}
              </option>
            ))}
          </select>
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="link-field-label">
            Row label
          </label>
          <input
            id="link-field-label"
            className={ui.input}
            value={label}
            onChange={(event) => setLabel(event.currentTarget.value)}
            required
          />
        </div>
        <div className={styles.specFormActions}>
          <button
            type="submit"
            className={`${ui.button} ${ui.buttonPrimary}`}
            disabled={busy || left === right}
          >
            {busy ? "Linking…" : "Link fields"}
          </button>
        </div>
        {error ? (
          <p className={ui.error} role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </details>
  );
}

export function SpecificationWorkspace({
  projectId,
  products,
  specifications,
  specFields,
  specEquivalences,
  sources,
  canContribute,
}: {
  projectId: string;
  products: ResearchProduct[];
  specifications: ResearchSpecification[];
  specFields: ResearchSpecField[];
  specEquivalences: ResearchSpecEquivalence[];
  sources: ResearchSource[];
  canContribute: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>(() => products.map((product) => product.id));
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const fieldsById = new Map(specFields.map((field) => [field.id, field]));
  const equivalenceById = new Map(specEquivalences.map((item) => [item.id, item]));
  const selectedProducts = products.filter((product) => selected.includes(product.id));

  const grouped = new Map<string, ResearchSpecField[]>();
  for (const field of specFields) {
    const key = field.equivalenceId ?? field.id;
    const list = grouped.get(key) ?? [];
    list.push(field);
    grouped.set(key, list);
  }
  const rows = [...grouped.entries()]
    .map(([key, fields]) => {
      const equivalence = equivalenceById.get(key) ?? null;
      return {
        key,
        label: equivalence?.label ?? fields[0]?.label ?? "",
        equivalence,
        fields,
      };
    })
    .sort((left, right) => left.label.localeCompare(right.label));

  function specsFor(rowFields: ResearchSpecField[], productId: string): ResearchSpecification[] {
    const ids = new Set(rowFields.map((field) => field.id));
    return specifications.filter(
      (spec) => spec.productId === productId && ids.has(spec.fieldId),
    );
  }

  function rowDiffers(fields: ResearchSpecField[]): boolean {
    const signatures = selectedProducts.map((product) =>
      specsFor(fields, product.id)
        .map((spec) => `${spec.value}\u0000${spec.unit ?? ""}`)
        .sort()
        .join("\u0001"),
    );
    const first = signatures[0] ?? "";
    return signatures.some((signature) => signature !== first);
  }

  const visibleRows = differencesOnly ? rows.filter((row) => rowDiffers(row.fields)) : rows;

  async function unlink(field: ResearchSpecField) {
    setError(null);
    try {
      await apiRequest(`/api/v1/spec-fields/${field.id}/equivalence`, { method: "DELETE" });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not unlink the field.");
    }
  }

  return (
    <div className={ui.stack}>
      {canContribute && products.length > 0 ? (
        <AddSpecificationForm projectId={projectId} products={products} onAdded={() => undefined} />
      ) : null}
      {canContribute && specFields.length >= 2 ? (
        <LinkFieldsForm projectId={projectId} fields={specFields} onLinked={() => undefined} />
      ) : null}
      {products.length === 0 ? (
        <p className={ui.muted}>No products.</p>
      ) : (
        <>
          <div className={styles.specControls}>
            <fieldset className={styles.checks}>
              <legend className={ui.srOnly}>Products</legend>
              {products.map((product) => (
                <label key={product.id} className={styles.check}>
                  <input
                    type="checkbox"
                    checked={selected.includes(product.id)}
                    onChange={(event) =>
                      setSelected((current) =>
                        event.currentTarget.checked
                          ? [...current, product.id]
                          : current.filter((id) => id !== product.id),
                      )
                    }
                  />
                  <span>{product.name}</span>
                </label>
              ))}
            </fieldset>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={differencesOnly}
                onChange={(event) => setDifferencesOnly(event.currentTarget.checked)}
              />
              <span>Differences only</span>
            </label>
          </div>
          {specFields.length === 0 ? (
            <p className={ui.muted}>No specifications.</p>
          ) : (
            <div className={styles.matrixWrap}>
              <table className={`${styles.matrix} ${styles.specMatrix}`}>
                <thead>
                  <tr>
                    <th scope="col">Specification</th>
                    {selectedProducts.map((product) => (
                      <th key={product.id} scope="col">
                        {product.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row) => (
                    <tr key={row.key}>
                      <th scope="row" className={styles.specRowHead}>
                        {row.equivalence && canContribute ? (
                          <InlineText
                            value={row.label}
                            label="compared field"
                            endpoint={`/api/v1/spec-equivalences/${row.equivalence.id}`}
                            field="label"
                            editable
                            className={styles.specRowLabel}
                          />
                        ) : (
                          <span className={styles.specRowLabel}>{row.label}</span>
                        )}
                        <div className={styles.specRowFields}>
                          {row.fields.map((field) => (
                            <span key={field.id} className={styles.specRowField}>
                              {field.label}
                              {canContribute && field.equivalenceId ? (
                                <button
                                  type="button"
                                  className={`${ui.button} ${ui.buttonGhost} ${ui.buttonSmall}`}
                                  aria-label={`Unlink ${field.label}`}
                                  onClick={() => void unlink(field)}
                                >
                                  Unlink
                                </button>
                              ) : null}
                            </span>
                          ))}
                        </div>
                      </th>
                      {selectedProducts.map((product) => {
                        const cellSpecs = specsFor(row.fields, product.id);
                        const distinct = new Set(
                          cellSpecs.map((spec) => `${spec.value}\u0000${spec.unit ?? ""}`),
                        );
                        return (
                          <td key={product.id} className={styles.specCell}>
                            {cellSpecs.length === 0 ? (
                              <span className={styles.unknown}>Unknown</span>
                            ) : (
                              cellSpecs.map((spec) => (
                                <SpecificationCell
                                  key={spec.id}
                                  spec={spec}
                                  field={fieldsById.get(spec.fieldId) as ResearchSpecField}
                                  product={product}
                                  source={spec.sourceId ? sourceById.get(spec.sourceId) ?? null : null}
                                  conflicting={distinct.size > 1}
                                  canContribute={canContribute}
                                />
                              ))
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {error ? (
            <p className={ui.error} role="alert">
              {error}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
