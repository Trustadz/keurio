"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, ListOrdered } from "lucide-react";
import { apiRequest } from "./api";
import { WORKFLOW_LABELS, WORKFLOW_ORDER, type WorkflowStage } from "./labels";
import ui from "@/styles/ui.module.css";

export function ProjectStagePanel({
  projectId,
  workflow,
  canWorkflow,
  canReorder,
}: {
  projectId: string;
  workflow: WorkflowStage;
  canWorkflow: boolean;
  canReorder: boolean;
}) {
  const router = useRouter();
  const [next, setNext] = useState<WorkflowStage>(workflow);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<"workflow" | "complete" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function changeStage() {
    if (!canWorkflow || next === workflow) return;
    setBusy("workflow");
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/workflow`, {
        method: "POST",
        body: { workflow: next, reason: reason || null },
      });
      setReason("");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not change the stage.");
    } finally {
      setBusy(null);
    }
  }

  async function complete() {
    if (!canWorkflow || workflow === "purchased") return;
    setBusy("complete");
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/complete`, {
        method: "POST",
        body: { reason: reason || null },
      });
      setReason("");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not complete the project.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className={ui.panel}>
      <div className={ui.panelPad}>
        <div className={ui.panelHeader}>
          <div>
            <h2 className={ui.panelTitle}>Stage</h2>
            <p className={ui.panelSubtitle}>Workflow is independent of household priority.</p>
          </div>
        </div>
        {canWorkflow ? (
          <div className={ui.stackTight}>
            <label className={ui.srOnly} htmlFor="project-stage">
              Workflow stage
            </label>
            <select
              id="project-stage"
              className={ui.select}
              value={next}
              onChange={(event) => setNext(event.currentTarget.value as WorkflowStage)}
            >
              {WORKFLOW_ORDER.map((stage) => (
                <option key={stage} value={stage}>
                  {WORKFLOW_LABELS[stage]}
                </option>
              ))}
            </select>
            <label className={ui.srOnly} htmlFor="project-stage-reason">
              Reason for the stage change (optional)
            </label>
            <input
              id="project-stage-reason"
              className={ui.input}
              value={reason}
              onChange={(event) => setReason(event.currentTarget.value)}
              placeholder="Optional reason"
            />
            <button
              type="button"
              className={`${ui.button} ${ui.buttonPrimary}`}
              onClick={() => void changeStage()}
              disabled={busy !== null || next === workflow}
            >
              {busy === "workflow" ? "Saving…" : "Change stage"}
            </button>
            {workflow !== "purchased" ? (
              <button
                type="button"
                className={`${ui.button} ${ui.buttonSecondary}`}
                onClick={() => void complete()}
                disabled={busy !== null}
              >
                <CheckCircle2 size={15} aria-hidden="true" />
                {busy === "complete" ? "Completing…" : "Mark purchased and complete"}
              </button>
            ) : null}
          </div>
        ) : (
          <p className={ui.muted}>Your role can view the stage but cannot change it.</p>
        )}
        {error ? (
          <p className={ui.error} role="alert">
            {error}
          </p>
        ) : null}
        <hr className={ui.divider} />
        <Link href="/projects?view=list" className={`${ui.button} ${ui.buttonGhost} ${ui.buttonSmall}`}>
          <ListOrdered size={15} aria-hidden="true" />
          {canReorder ? "Manage household priority" : "View household priority"}
        </Link>
      </div>
    </section>
  );
}
