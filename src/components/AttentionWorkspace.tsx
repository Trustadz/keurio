"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { formatDate } from "@/shared/datetime";
import { apiRequest } from "./api";
import { QUALIFICATION_STATUS_LABELS } from "./labels";
import type {
  ResearchAttentionItem,
  ResearchProduct,
  ResearchProposal,
  ResearchRequirement,
  ResearchSource,
} from "./research-types";
import ui from "@/styles/ui.module.css";
import styles from "./research.module.css";

const PROPOSAL_KIND_LABELS: Record<ResearchProposal["kind"], string> = {
  candidate: "Candidate",
  qualification: "Qualification",
  finding: "Finding",
};

const PROPOSAL_STATUS_LABELS: Record<ResearchProposal["status"], string> = {
  pending: "Pending",
  accepted: "Accepted",
  dismissed: "Dismissed",
};

const ATTENTION_LABELS: Record<ResearchAttentionItem["kind"], string> = {
  must_conflict: "Must conflict",
  must_unresolved: "Unresolved Must",
  stale_qualification: "Stale assessment",
  stale_proposal: "Stale proposal",
  spec_conflict: "Specification conflict",
  pending_proposal: "Pending proposal",
};

function payloadText(payload: Record<string, unknown>, key: string): string | null {
  const value = payload[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function ProposalDetails({
  proposal,
  products,
  requirements,
  source,
  timeZone,
}: {
  proposal: ResearchProposal;
  products: ResearchProduct[];
  requirements: ResearchRequirement[];
  source: ResearchSource | null;
  timeZone: string;
}) {
  const product = products.find((item) => item.id === proposal.productId);
  const requirementId = payloadText(proposal.payload, "requirementId");
  const requirement = requirementId
    ? requirements.find((item) => item.id === requirementId)
    : null;
  const status = payloadText(proposal.payload, "status");
  const statusLabel =
    status && status in QUALIFICATION_STATUS_LABELS
      ? QUALIFICATION_STATUS_LABELS[status as keyof typeof QUALIFICATION_STATUS_LABELS]
      : "Status";
  return (
    <>
      {proposal.rationale ? <p className={styles.reviewText}>{proposal.rationale}</p> : null}
      {proposal.kind === "candidate" ? (
        <p className={styles.reviewText}>{payloadText(proposal.payload, "name")}</p>
      ) : null}
      {proposal.kind === "qualification" ? (
        <p className={styles.reviewText}>
          {requirement?.text ?? "Requirement"}
          {product ? ` · ${product.name}` : ""}
          {` · ${statusLabel}`}
          {payloadText(proposal.payload, "note") ? ` · ${payloadText(proposal.payload, "note")}` : ""}
        </p>
      ) : null}
      {proposal.kind === "finding" ? (
        <>
          {payloadText(proposal.payload, "summary") ? (
            <p className={styles.reviewText}>{payloadText(proposal.payload, "summary")}</p>
          ) : null}
          {payloadText(proposal.payload, "observations") ? (
            <p className={styles.reviewText}>{payloadText(proposal.payload, "observations")}</p>
          ) : null}
          {payloadText(proposal.payload, "limitations") ? (
            <p className={styles.reviewNote}>{payloadText(proposal.payload, "limitations")}</p>
          ) : null}
        </>
      ) : null}
      <div className={styles.reviewMeta}>
        <span>{proposal.createdByName}</span>
        {proposal.createdByKind === "agent" ? <span>Agent</span> : null}
        {source ? (
          <a href={source.url} target="_blank" rel="noreferrer" className={ui.link}>
            {source.title ?? source.url}
          </a>
        ) : null}
        {proposal.status !== "pending" && proposal.reviewedAt ? (
          <span>
            {proposal.reviewedByName ?? "Reviewer"} · {formatDate(proposal.reviewedAt, timeZone)}
          </span>
        ) : null}
      </div>
      {proposal.reviewNote ? <p className={styles.reviewNote}>{proposal.reviewNote}</p> : null}
    </>
  );
}

export function AttentionWorkspace({
  projectId,
  products,
  requirements,
  proposals,
  attention,
  sources,
  timeZone,
  canReview,
}: {
  projectId: string;
  products: ResearchProduct[];
  requirements: ResearchRequirement[];
  proposals: ResearchProposal[];
  attention: ResearchAttentionItem[];
  sources: ResearchSource[];
  timeZone: string;
  canReview: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const pending = proposals.filter((proposal) => proposal.status === "pending");
  const history = proposals.filter((proposal) => proposal.status !== "pending");
  const derivedAttention = attention.filter((item) => item.kind !== "pending_proposal");

  async function review(proposal: ResearchProposal, action: "accept" | "dismiss") {
    if (
      action === "accept" &&
      !window.confirm(`Accept “${proposal.title}”? This applies the proposed change.`)
    ) {
      return;
    }
    setBusy(`${proposal.id}:${action}`);
    setError(null);
    try {
      await apiRequest(`/api/v1/proposals/${proposal.id}/${action}`, {
        method: "POST",
        body: {},
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not review the proposal.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={ui.stack}>
      {error ? (
        <p className={ui.error} role="alert">
          {error}
        </p>
      ) : null}

      <section className={ui.stackTight}>
        <h2 className={styles.reviewGroupTitle}>Attention</h2>
        {derivedAttention.length === 0 ? <p className={ui.muted}>No attention.</p> : null}
        {derivedAttention.map((item) => (
          <div key={item.id} className={styles.attentionCard}>
            <span className={`${ui.badge} ${ui.badgeMuted}`}>{ATTENTION_LABELS[item.kind]}</span>
            <strong>{item.title}</strong>
            {item.detail ? <span className={ui.small}>{item.detail}</span> : null}
          </div>
        ))}
      </section>

      <section className={ui.stackTight}>
        <h2 className={styles.reviewGroupTitle}>Pending proposals</h2>
        {pending.length === 0 ? <p className={ui.muted}>No pending proposals.</p> : null}
        {pending.map((proposal) => (
          <article key={proposal.id} className={styles.reviewCard}>
            <div className={styles.reviewHead}>
              <div>
                <strong>{proposal.title}</strong>
                <div className={styles.reviewMeta}>
                  <span>{PROPOSAL_KIND_LABELS[proposal.kind]}</span>
                  {proposal.stale ? (
                    <span className={`${ui.badge} ${ui.badgeMuted}`}>Stale</span>
                  ) : null}
                </div>
              </div>
              {canReview ? (
                <div className={ui.cluster}>
                  <button
                    type="button"
                    className={`${ui.button} ${ui.buttonPrimary} ${ui.buttonSmall}`}
                    onClick={() => void review(proposal, "accept")}
                    disabled={proposal.stale || busy !== null}
                  >
                    <Check size={14} aria-hidden="true" /> Accept
                  </button>
                  <button
                    type="button"
                    className={`${ui.button} ${ui.buttonGhost} ${ui.buttonSmall}`}
                    onClick={() => void review(proposal, "dismiss")}
                    disabled={busy !== null}
                  >
                    <X size={14} aria-hidden="true" /> Dismiss
                  </button>
                </div>
              ) : null}
            </div>
            <ProposalDetails
              proposal={proposal}
              products={products}
              requirements={requirements}
              source={proposal.sourceId ? (sourceById.get(proposal.sourceId) ?? null) : null}
              timeZone={timeZone}
            />
          </article>
        ))}
      </section>

      {history.length > 0 ? (
        <details className={styles.disclosure}>
          <summary>History</summary>
          <div className={ui.stackTight} style={{ marginTop: "0.75rem" }}>
            {history.map((proposal) => (
              <article key={proposal.id} className={styles.reviewCard}>
                <div className={styles.reviewHead}>
                  <strong>{proposal.title}</strong>
                  <span className={`${ui.badge} ${ui.badgeMuted}`}>
                    {PROPOSAL_STATUS_LABELS[proposal.status]}
                  </span>
                </div>
                <ProposalDetails
                  proposal={proposal}
                  products={products}
                  requirements={requirements}
                  source={proposal.sourceId ? (sourceById.get(proposal.sourceId) ?? null) : null}
                  timeZone={timeZone}
                />
                {proposal.status === "accepted" &&
                proposal.acceptedEntityType === "product" &&
                proposal.acceptedEntityId ? (
                  <Link
                    href={`/projects/${projectId}/products/${proposal.acceptedEntityId}`}
                    className={ui.link}
                  >
                    Product
                  </Link>
                ) : null}
              </article>
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}
