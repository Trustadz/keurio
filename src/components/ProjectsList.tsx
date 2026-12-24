"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowUp, Heart } from "lucide-react";
import { apiRequest } from "./api";
import {
  PRODUCT_STATUS_LABELS,
  WORKFLOW_LABELS,
  WORKFLOW_ORDER,
  type WorkflowStage,
} from "./labels";
import type { ProjectCardData } from "./project-types";
import styles from "./list.module.css";
import ui from "@/styles/ui.module.css";

function isWorkflow(value: string): value is WorkflowStage {
  return (WORKFLOW_ORDER as string[]).includes(value);
}

function ListItem({
  project,
  reorderDisabled,
  canMoveUp,
  canMoveDown,
  onMove,
  onReorder,
}: {
  project: ProjectCardData;
  reorderDisabled: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (projectId: string, workflow: WorkflowStage) => void;
  onReorder: (projectId: string, direction: "up" | "down") => void;
}) {
  return (
    <li className={styles.item}>
      <div className={styles.orderControls}>
        <button
          type="button"
          className={styles.orderButton}
          aria-label={`Move ${project.title} up`}
          disabled={reorderDisabled || !project.canReorder || !canMoveUp}
          onClick={() => onReorder(project.id, "up")}
        >
          <ArrowUp size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={styles.orderButton}
          aria-label={`Move ${project.title} down`}
          disabled={reorderDisabled || !project.canReorder || !canMoveDown}
          onClick={() => onReorder(project.id, "down")}
        >
          <ArrowDown size={15} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.body}>
        <h3 className={styles.title}>
          <Link href={`/projects/${project.id}`}>{project.title}</Link>
        </h3>
        <p className={styles.product}>{project.productName ?? "No product yet"}</p>
        <div className={styles.meta}>
          <span className={`${ui.badge} ${ui.badgeMuted}`}>{WORKFLOW_LABELS[project.workflow]}</span>
          {project.productStatus ? (
            <span className={`${ui.badge} ${ui.badgeMuted}`}>
              {PRODUCT_STATUS_LABELS[project.productStatus]}
            </span>
          ) : null}
          {project.wishlist ? (
            <span className={`${ui.badge} ${ui.badgePrimary}`}>
              <Heart size={11} aria-hidden="true" /> Wishlist
            </span>
          ) : null}
          {project.targetPrice ? (
            <span className={`${ui.badge} ${ui.badgePrimary}`}>Target {project.targetPrice}</span>
          ) : null}
          {project.budget ? (
            <span className={`${ui.badge} ${ui.badgeMuted}`}>Budget {project.budget}</span>
          ) : null}
          {project.archived ? <span className={`${ui.badge} ${ui.badgeMuted}`}>Archived</span> : null}
        </div>
        {project.blockerNote ? <p className={styles.note}>{project.blockerNote}</p> : null}
      </div>
      <div className={styles.side}>
        <label className={ui.srOnly} htmlFor={`list-workflow-${project.id}`}>
          Move {project.title} to status
        </label>
        <select
          id={`list-workflow-${project.id}`}
          className={styles.stageSelect}
          value={project.workflow}
          disabled={!project.canMoveWorkflow}
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (isWorkflow(value)) onMove(project.id, value);
          }}
        >
          {WORKFLOW_ORDER.map((stage) => (
            <option key={stage} value={stage}>
              {WORKFLOW_LABELS[stage]}
            </option>
          ))}
        </select>
      </div>
    </li>
  );
}

export function ProjectsList({ projects }: { projects: ProjectCardData[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const archived = projects.filter((project) => project.archived);
  const active = projects.filter(
    (project) => !project.archived && project.workflow !== "purchased",
  );
  const purchased = projects
    .filter((project) => !project.archived && project.workflow === "purchased")
    .sort(
      (left, right) =>
        new Date(right.workflowChangedAt).getTime() - new Date(left.workflowChangedAt).getTime(),
    );

  async function move(projectId: string, workflow: WorkflowStage) {
    setError(null);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/workflow`, {
        method: "POST",
        body: { workflow },
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not move the project.");
    }
  }

  async function reorder(
    projectId: string,
    targetProjectId: string,
    position: "before" | "after",
  ) {
    if (!targetProjectId) return;
    setError(null);
    setPending(true);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/reorder`, {
        method: "POST",
        body: { targetProjectId, position },
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not reorder the project.");
    } finally {
      setPending(false);
    }
  }

  const activeIndex = new Map(active.map((project, index) => [project.id, index]));

  function reorderRelative(projectId: string, direction: "up" | "down") {
    const index = activeIndex.get(projectId);
    if (index === undefined) return;
    const target = direction === "up" ? active[index - 1] : active[index + 1];
    if (!target) return;
    void reorder(projectId, target.id, direction === "up" ? "before" : "after");
  }

  return (
    <>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      {archived.length > 0 ? (
        <>
          <h2 className={styles.sectionTitle}>Archived</h2>
          <ul className={styles.list} aria-label="Archived projects">
            {archived.map((project) => (
              <ListItem
                key={project.id}
                project={project}
                reorderDisabled
                canMoveUp={false}
                canMoveDown={false}
                onMove={(id, workflow) => void move(id, workflow)}
                onReorder={() => undefined}
              />
            ))}
          </ul>
        </>
      ) : null}
      {active.length > 0 ? (
        <>
          <h2 className={styles.sectionTitle}>Priority</h2>
          <ul className={styles.list} aria-label="Active projects in priority order">
            {active.map((project, index) => (
              <ListItem
                key={project.id}
                project={project}
                reorderDisabled={pending}
                canMoveUp={index > 0}
                canMoveDown={index < active.length - 1}
                onMove={(id, workflow) => void move(id, workflow)}
                onReorder={(id, direction) => reorderRelative(id, direction)}
              />
            ))}
          </ul>
        </>
      ) : null}
      {purchased.length > 0 ? (
        <>
          <h2 className={styles.sectionTitle}>Purchased history</h2>
          <ul className={styles.list} aria-label="Purchased projects">
            {purchased.map((project) => (
              <ListItem
                key={project.id}
                project={project}
                reorderDisabled
                canMoveUp={false}
                canMoveDown={false}
                onMove={(id, workflow) => void move(id, workflow)}
                onReorder={() => undefined}
              />
            ))}
          </ul>
        </>
      ) : null}
      {projects.length === 0 ? <p className={styles.empty}>No projects in this view yet.</p> : null}
    </>
  );
}
