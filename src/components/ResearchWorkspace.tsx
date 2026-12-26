"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowUp, Archive } from "lucide-react";
import type {
  ResearchProduct,
  ResearchRequirement,
  ResearchSource,
  ResearchReview,
  ResearchProposal,
  ResearchAttentionItem,
  ResearchSpecEquivalence,
  ResearchSpecField,
  ResearchSpecification,
} from "./research-types";
import { apiRequest } from "./api";
import { InlineText } from "./InlineText";
import { AttentionWorkspace } from "./AttentionWorkspace";
import { ReviewWorkspace } from "./ReviewWorkspace";
import { SpecificationWorkspace } from "./SpecificationWorkspace";
import {
  MOSCOW_LABELS,
  MOSCOW_ORDER,
  PRODUCT_STATUS_LABELS,
  QUALIFICATION_STATUS_LABELS,
  type Moscow,
  type QualificationStatus,
} from "./labels";
import ui from "@/styles/ui.module.css";
import styles from "./research.module.css";

function AddRequirementForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [expectedValue, setExpectedValue] = useState("");
  const [moscow, setMoscow] = useState<Moscow>("must");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/requirements`, {
        method: "POST",
        body: { text, expectedValue: expectedValue || null, moscow },
      });
      setText("");
      setExpectedValue("");
      setMoscow("must");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add the requirement.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.addForm} onSubmit={(event) => void submit(event)}>
      <div className={ui.field}>
        <label className={ui.label} htmlFor="requirement-text">
          Requirement
        </label>
        <input
          id="requirement-text"
          className={ui.input}
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          required
        />
      </div>
      <div className={ui.field}>
        <label className={ui.label} htmlFor="requirement-expected">
          Expected value
        </label>
        <input
          id="requirement-expected"
          className={ui.input}
          value={expectedValue}
          onChange={(event) => setExpectedValue(event.currentTarget.value)}
        />
      </div>
      <div className={ui.field}>
        <label className={ui.label} htmlFor="requirement-moscow">
          MoSCoW
        </label>
        <select
          id="requirement-moscow"
          className={ui.select}
          value={moscow}
          onChange={(event) => setMoscow(event.currentTarget.value as Moscow)}
        >
          {MOSCOW_ORDER.map((value) => (
            <option key={value} value={value}>
              {MOSCOW_LABELS[value]}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className={`${ui.button} ${ui.buttonPrimary} ${styles.addButton}`} disabled={busy}>
        {busy ? "Adding…" : "Add requirement"}
      </button>
      {error ? (
        <p className={ui.error} role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function QualificationCell({
  requirement,
  product,
  qualification,
  canQualify,
}: {
  requirement: ResearchRequirement;
  product: ResearchProduct;
  qualification: ResearchRequirement["qualifications"][number] | undefined;
  canQualify: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endpoint = `/api/v1/requirements/${requirement.id}/qualifications/${product.id}`;

  async function setStatus(next: QualificationStatus | null) {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(endpoint, {
        method: "PUT",
        body: { status: next, note: qualification?.note ?? null },
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the qualification.");
    } finally {
      setBusy(false);
    }
  }

  const unresolved =
    requirement.moscow === "must" &&
    (!qualification || qualification.status === "partial" || qualification.status === "unknown");

  return (
    <td className={styles.qualCell}>
      <label className={ui.srOnly} htmlFor={`qual-${requirement.id}-${product.id}`}>
        {product.name} assessment for {requirement.text}
      </label>
      <select
        id={`qual-${requirement.id}-${product.id}`}
        className={`${ui.select} ${ui.selectSmall}`}
        value={qualification?.status ?? ""}
        disabled={!canQualify || busy}
        onChange={(event) =>
          void setStatus((event.currentTarget.value || null) as QualificationStatus | null)
        }
      >
        <option value="">Not assessed</option>
        {Object.entries(QUALIFICATION_STATUS_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      {qualification ? (
        <div className={styles.flags}>
          {qualification.stale ? <span className={`${ui.badge} ${ui.badgeMuted}`}>Stale</span> : null}
          {qualification.conflict ? <span className={`${ui.badge} ${ui.badgeDanger}`}>Conflict</span> : null}
          {unresolved ? <span className={`${ui.badge} ${ui.badgeWarning}`}>Unresolved</span> : null}
        </div>
      ) : requirement.moscow === "must" ? (
        <div className={styles.flags}>
          <span className={`${ui.badge} ${ui.badgeWarning}`}>Unresolved</span>
        </div>
      ) : null}
      {qualification ? (
        <InlineText
          value={qualification.note ?? ""}
          label={`note for ${product.name}`}
          endpoint={endpoint}
          field="note"
          method="PUT"
          extraBody={{ status: qualification.status }}
          editable={canQualify}
          allowEmpty
          emptyLabel="—"
          className={styles.noteText}
        />
      ) : null}
      {error ? (
        <p className={ui.error} role="alert">
          {error}
        </p>
      ) : null}
    </td>
  );
}

function RequirementRowGroup({
  requirement,
  products,
  canWrite,
  canQualify,
  canMoveUp,
  canMoveDown,
}: {
  requirement: ResearchRequirement;
  products: ResearchProduct[];
  canWrite: boolean;
  canQualify: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function changeMoscow(moscow: Moscow) {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/requirements/${requirement.id}`, {
        method: "PATCH",
        body: { moscow },
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not change the requirement.");
    } finally {
      setBusy(false);
    }
  }

  async function move(direction: "up" | "down") {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/requirements/${requirement.id}/move`, {
        method: "POST",
        body: { direction },
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not move the requirement.");
    } finally {
      setBusy(false);
    }
  }

  async function archive() {
    if (!window.confirm(`Archive “${requirement.text}”?`)) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/requirements/${requirement.id}`, { method: "DELETE" });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not archive the requirement.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr>
      <th scope="row" className={styles.requirementCell}>
        <InlineText
          value={requirement.text}
          label="requirement"
          endpoint={`/api/v1/requirements/${requirement.id}`}
          field="text"
          editable={canWrite}
          className={styles.requirementText}
        />
        <InlineText
          value={requirement.expectedValue ?? ""}
          label="expected value"
          endpoint={`/api/v1/requirements/${requirement.id}`}
          field="expectedValue"
          editable={canWrite}
          allowEmpty
          emptyLabel="—"
          className={styles.expectedValue}
        />
        {canWrite ? (
          <div className={styles.controls}>
            <label className={ui.srOnly} htmlFor={`moscow-${requirement.id}`}>
              MoSCoW for {requirement.text}
            </label>
            <select
              id={`moscow-${requirement.id}`}
              className={`${ui.select} ${ui.selectSmall}`}
              value={requirement.moscow}
              disabled={busy}
              onChange={(event) => void changeMoscow(event.currentTarget.value as Moscow)}
            >
              {MOSCOW_ORDER.map((value) => (
                <option key={value} value={value}>
                  {MOSCOW_LABELS[value]}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={`${ui.button} ${ui.buttonGhost} ${ui.buttonSmall}`}
              aria-label={`Move ${requirement.text} up`}
              disabled={busy || !canMoveUp}
              onClick={() => void move("up")}
            >
              <ArrowUp size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`${ui.button} ${ui.buttonGhost} ${ui.buttonSmall}`}
              aria-label={`Move ${requirement.text} down`}
              disabled={busy || !canMoveDown}
              onClick={() => void move("down")}
            >
              <ArrowDown size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`${ui.button} ${ui.buttonGhost} ${ui.buttonSmall}`}
              aria-label={`Archive ${requirement.text}`}
              disabled={busy}
              onClick={() => void archive()}
            >
              <Archive size={14} aria-hidden="true" />
            </button>
          </div>
        ) : null}
        {error ? (
          <p className={ui.error} role="alert">
            {error}
          </p>
        ) : null}
      </th>
      {products.map((product) => (
        <QualificationCell
          key={product.id}
          requirement={requirement}
          product={product}
          qualification={requirement.qualifications.find((item) => item.productId === product.id)}
          canQualify={canQualify}
        />
      ))}
    </tr>
  );
}

export function ResearchWorkspace({
  projectId,
  requirements,
  products,
  specifications,
  specFields,
  specEquivalences,
  reviews,
  proposals,
  attention,
  sources,
  timeZone,
  canWrite,
  canQualify,
  canContribute,
  canReview,
}: {
  projectId: string;
  requirements: ResearchRequirement[];
  products: ResearchProduct[];
  specifications: ResearchSpecification[];
  specFields: ResearchSpecField[];
  specEquivalences: ResearchSpecEquivalence[];
  reviews: ResearchReview[];
  proposals: ResearchProposal[];
  attention: ResearchAttentionItem[];
  sources: ResearchSource[];
  timeZone: string;
  canWrite: boolean;
  canQualify: boolean;
  canContribute: boolean;
  canReview: boolean;
}) {
  const [view, setView] = useState<
    "requirements" | "specifications" | "reviews" | "attention"
  >("requirements");

  return (
    <div className={ui.stack}>
      <div className={styles.tabs} role="tablist" aria-label="Research views">
        <button
          type="button"
          role="tab"
          aria-selected={view === "requirements"}
          className={view === "requirements" ? `${styles.tab} ${styles.tabActive}` : styles.tab}
          onClick={() => setView("requirements")}
        >
          Requirements
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "specifications"}
          className={view === "specifications" ? `${styles.tab} ${styles.tabActive}` : styles.tab}
          onClick={() => setView("specifications")}
        >
          Specifications
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "reviews"}
          className={view === "reviews" ? `${styles.tab} ${styles.tabActive}` : styles.tab}
          onClick={() => setView("reviews")}
        >
          Reviews
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "attention"}
          className={view === "attention" ? `${styles.tab} ${styles.tabActive}` : styles.tab}
          onClick={() => setView("attention")}
        >
          Attention
        </button>
      </div>
      {view === "attention" ? (
        <AttentionWorkspace
          projectId={projectId}
          products={products}
          requirements={requirements}
          proposals={proposals}
          attention={attention}
          sources={sources}
          timeZone={timeZone}
          canReview={canReview}
        />
      ) : view === "reviews" ? (
        <ReviewWorkspace
          projectId={projectId}
          products={products}
          reviews={reviews}
          sources={sources}
          timeZone={timeZone}
          canContribute={canContribute}
        />
      ) : view === "specifications" ? (
        <SpecificationWorkspace
          projectId={projectId}
          products={products}
          specifications={specifications}
          specFields={specFields}
          specEquivalences={specEquivalences}
          sources={sources}
          canContribute={canContribute}
        />
      ) : requirements.length === 0 ? (
        <div className={ui.stack}>
          {canWrite ? <AddRequirementForm projectId={projectId} /> : null}
          <p className={ui.muted}>No requirements.</p>
        </div>
      ) : (
        <div className={ui.stack}>
          {canWrite ? <AddRequirementForm projectId={projectId} /> : null}
          {products.length === 0 ? <p className={ui.muted}>No products.</p> : null}
          <div className={styles.matrixWrap}>
        <table className={styles.matrix}>
          <thead>
            <tr>
              <th scope="col">Requirement</th>
              {products.map((product) => (
                <th key={product.id} scope="col">
                  <Link href={`/projects/${projectId}/products/${product.id}`} className={ui.link}>
                    {product.name}
                  </Link>
                  <div>
                    <span className={`${ui.badge} ${ui.badgeMuted}`}>
                      {PRODUCT_STATUS_LABELS[product.status]}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          {MOSCOW_ORDER.map((moscow) => {
            const group = requirements.filter((requirement) => requirement.moscow === moscow);
            if (group.length === 0) return null;
            return (
              <tbody key={moscow}>
                <tr>
                  <th colSpan={products.length + 1} scope="colgroup" className={styles.groupRow}>
                    {MOSCOW_LABELS[moscow]} · {group.length}
                  </th>
                </tr>
                {group.map((requirement, index) => (
                  <RequirementRowGroup
                    key={requirement.id}
                    requirement={requirement}
                    products={products}
                    canWrite={canWrite}
                    canQualify={canQualify}
                    canMoveUp={index > 0}
                    canMoveDown={index < group.length - 1}
                  />
                ))}
              </tbody>
            );
          })}
        </table>
      </div>
        </div>
      )}
    </div>
  );
}
