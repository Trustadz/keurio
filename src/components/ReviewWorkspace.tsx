"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Archive } from "lucide-react";
import { formatDate } from "@/shared/datetime";
import { apiRequest } from "./api";
import { InlineText } from "./InlineText";
import type {
  ResearchProduct,
  ResearchReview,
  ResearchSource,
} from "./research-types";
import ui from "@/styles/ui.module.css";
import styles from "./research.module.css";

function ReviewCard({
  review,
  source,
  productName,
  timeZone,
  canContribute,
}: {
  review: ResearchReview;
  source: ResearchSource | null;
  productName: string;
  timeZone: string;
  canContribute: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function archive() {
    if (!window.confirm(`Archive “${review.title}”?`)) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/reviews/${review.id}`, { method: "DELETE" });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not archive the review.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={styles.reviewCard}>
      <div className={styles.reviewHead}>
        <InlineText
          value={review.title}
          label="review title"
          endpoint={`/api/v1/reviews/${review.id}`}
          field="title"
          editable={canContribute}
          className={styles.reviewTitle}
        />
        {canContribute ? (
          <button
            type="button"
            className={`${ui.button} ${ui.buttonGhost} ${ui.buttonSmall}`}
            aria-label={`Archive ${review.title}`}
            onClick={() => void archive()}
            disabled={busy}
          >
            <Archive size={14} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <div className={styles.reviewMeta}>
        <span>{productName}</span>
        {source?.publisher ? <span>{source.publisher}</span> : null}
        {source?.retrievedAt ? <span>{formatDate(source.retrievedAt, timeZone)}</span> : null}
        {source ? (
          <a href={source.url} target="_blank" rel="noreferrer" className={ui.link}>
            {source.title ?? source.url}
          </a>
        ) : null}
      </div>
      {review.summary ? <p className={styles.reviewText}>{review.summary}</p> : null}
      {review.observations ? <p className={styles.reviewText}>{review.observations}</p> : null}
      {review.limitations ? (
        <p className={styles.reviewNote}>{review.limitations}</p>
      ) : null}
      {error ? (
        <p className={ui.error} role="alert">
          {error}
        </p>
      ) : null}
    </article>
  );
}

function AddReviewForm({
  projectId,
  products,
  onAdded,
}: {
  projectId: string;
  products: ResearchProduct[];
  onAdded: () => void;
}) {
  const router = useRouter();
  const [productId, setProductId] = useState("");
  const [title, setTitle] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceTitle, setSourceTitle] = useState("");
  const [publisher, setPublisher] = useState("");
  const [retrievedAt, setRetrievedAt] = useState("");
  const [summary, setSummary] = useState("");
  const [observations, setObservations] = useState("");
  const [limitations, setLimitations] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/reviews`, {
        method: "POST",
        body: {
          productId: productId || null,
          title,
          summary: summary || null,
          observations: observations || null,
          limitations: limitations || null,
          source: {
            url: sourceUrl,
            title: sourceTitle || null,
            publisher: publisher || null,
            retrievedAt: retrievedAt || null,
          },
        },
      });
      setTitle("");
      setSourceUrl("");
      setSourceTitle("");
      setPublisher("");
      setRetrievedAt("");
      setSummary("");
      setObservations("");
      setLimitations("");
      onAdded();
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add the review.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className={styles.disclosure}>
      <summary>Add review</summary>
      <form className={styles.reviewForm} onSubmit={(event) => void submit(event)}>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="review-product">
            Product
          </label>
          <select
            id="review-product"
            className={ui.select}
            value={productId}
            onChange={(event) => setProductId(event.currentTarget.value)}
          >
            <option value="">Project</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="review-title">
            Title
          </label>
          <input
            id="review-title"
            className={ui.input}
            value={title}
            onChange={(event) => setTitle(event.currentTarget.value)}
            required
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="review-source-url">
            Source URL
          </label>
          <input
            id="review-source-url"
            className={ui.input}
            type="url"
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.currentTarget.value)}
            required
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="review-source-title">
            Source title
          </label>
          <input
            id="review-source-title"
            className={ui.input}
            value={sourceTitle}
            onChange={(event) => setSourceTitle(event.currentTarget.value)}
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="review-publisher">
            Publisher
          </label>
          <input
            id="review-publisher"
            className={ui.input}
            value={publisher}
            onChange={(event) => setPublisher(event.currentTarget.value)}
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="review-retrieved">
            Retrieved
          </label>
          <input
            id="review-retrieved"
            className={ui.input}
            type="date"
            value={retrievedAt}
            onChange={(event) => setRetrievedAt(event.currentTarget.value)}
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="review-summary">
            Summary
          </label>
          <textarea
            id="review-summary"
            className={ui.textarea}
            value={summary}
            onChange={(event) => setSummary(event.currentTarget.value)}
            rows={3}
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="review-observations">
            Observations
          </label>
          <textarea
            id="review-observations"
            className={ui.textarea}
            value={observations}
            onChange={(event) => setObservations(event.currentTarget.value)}
            rows={3}
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="review-limitations">
            Limitations
          </label>
          <textarea
            id="review-limitations"
            className={ui.textarea}
            value={limitations}
            onChange={(event) => setLimitations(event.currentTarget.value)}
            rows={3}
          />
        </div>
        <div className={styles.specFormActions}>
          <button type="submit" className={`${ui.button} ${ui.buttonPrimary}`} disabled={busy}>
            {busy ? "Adding…" : "Add review"}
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

export function ReviewWorkspace({
  projectId,
  products,
  reviews,
  sources,
  timeZone,
  canContribute,
}: {
  projectId: string;
  products: ResearchProduct[];
  reviews: ResearchReview[];
  sources: ResearchSource[];
  timeZone: string;
  canContribute: boolean;
}) {
  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const productById = new Map(products.map((product) => [product.id, product]));
  const groups = new Map<string, ResearchReview[]>();
  for (const review of reviews) {
    const key = review.productId ?? "project";
    const list = groups.get(key) ?? [];
    list.push(review);
    groups.set(key, list);
  }
  const ordered = [...groups.entries()].sort(([left], [right]) =>
    (productById.get(left)?.name ?? "Project").localeCompare(
      productById.get(right)?.name ?? "Project",
    ),
  );

  return (
    <div className={ui.stack}>
      {canContribute ? (
        <AddReviewForm
          projectId={projectId}
          products={products}
          onAdded={() => undefined}
        />
      ) : null}
      {reviews.length === 0 ? <p className={ui.muted}>No reviews.</p> : null}
      {ordered.map(([key, items]) => (
        <section key={key} className={ui.stackTight}>
          <h2 className={styles.reviewGroupTitle}>
            {productById.get(key)?.name ?? "Project"}
          </h2>
          {items.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              source={sourceById.get(review.sourceId) ?? null}
              productName={productById.get(review.productId ?? "")?.name ?? "Project"}
              timeZone={timeZone}
              canContribute={canContribute}
            />
          ))}
        </section>
      ))}
    </div>
  );
}
