"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Heart } from "lucide-react";
import { apiRequest } from "./api";
import ui from "@/styles/ui.module.css";
import { PRODUCT_STATUS_LABELS, WORKFLOW_LABELS, WORKFLOW_ORDER, type WorkflowStage } from "./labels";
import type { ProjectCardData } from "./project-types";
import styles from "./board.module.css";

function isWorkflow(value: string): value is WorkflowStage {
  return (WORKFLOW_ORDER as string[]).includes(value);
}

function ProjectCard({
  project,
  pending,
  onMove,
}: {
  project: ProjectCardData;
  pending: boolean;
  onMove: (projectId: string, workflow: WorkflowStage) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging } =
    useDraggable({
      id: project.id,
      disabled: !project.canMoveWorkflow || pending,
    });

  return (
    <article
      ref={setNodeRef}
      className={isDragging ? `${styles.card} ${styles.cardDragging}` : styles.card}
      style={transform ? { transform: CSS.Translate.toString(transform) } : undefined}
    >
      <div className={styles.cardTop}>
        <h3 className={styles.title}>
          <Link href={`/projects/${project.id}`}>{project.title}</Link>
        </h3>
        {project.canMoveWorkflow ? (
          <button
            type="button"
            ref={setActivatorNodeRef}
            className={styles.handle}
            aria-label={`Drag ${project.title} to another status`}
            {...listeners}
            {...attributes}
          >
            <GripVertical size={16} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className={styles.productRow}>
        {project.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={project.imageUrl}
            alt=""
            className={styles.thumb}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className={styles.thumbPlaceholder} aria-hidden="true">
            {project.title.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div>
          <p className={styles.productName}>
            {project.productName ?? "No product yet"}
          </p>
          <div className={styles.metaLine}>
            {project.productStatus ? (
              <span className={`${ui.badge} ${ui.badgeMuted}`}>{PRODUCT_STATUS_LABELS[project.productStatus]}</span>
            ) : null}
            {project.wishlist ? (
              <span className={`${ui.badge} ${ui.badgePrimary}`}>
                <Heart size={11} aria-hidden="true" /> Wishlist
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {project.targetPrice || project.budget ? (
        <div className={styles.metaLine}>
          {project.targetPrice ? <span className={`${ui.badge} ${ui.badgePrimary}`}>Target {project.targetPrice}</span> : null}
          {project.budget ? <span className={`${ui.badge} ${ui.badgeMuted}`}>Budget {project.budget}</span> : null}
        </div>
      ) : null}

      {project.blockerNote ? <p className={styles.note}>{project.blockerNote}</p> : null}

      <div className={styles.cardFooter}>
        <label className={ui.srOnly} htmlFor={`workflow-${project.id}`}>
          Move {project.title} to status
        </label>
        <select
          id={`workflow-${project.id}`}
          className={styles.select}
          value={project.workflow}
          disabled={!project.canMoveWorkflow || pending}
          onChange={(event) => {
            const next = event.currentTarget.value;
            if (isWorkflow(next)) onMove(project.id, next);
          }}
        >
          {WORKFLOW_ORDER.map((stage) => (
            <option key={stage} value={stage}>
              {WORKFLOW_LABELS[stage]}
            </option>
          ))}
        </select>
      </div>
    </article>
  );
}

function Column({
  stage,
  projects,
  pendingProjectId,
  onMove,
}: {
  stage: WorkflowStage;
  projects: ProjectCardData[];
  pendingProjectId: string | null;
  onMove: (projectId: string, workflow: WorkflowStage) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  return (
    <section
      ref={setNodeRef}
      className={isOver ? `${styles.column} ${styles.columnOver}` : styles.column}
      aria-label={`${WORKFLOW_LABELS[stage]} column`}
    >
      <header className={styles.columnHeader}>
        <h2 className={styles.columnTitle}>{WORKFLOW_LABELS[stage]}</h2>
        <span className={styles.columnCount}>{projects.length}</span>
      </header>
      <div className={styles.columnBody}>
        {projects.length === 0 ? (
          <p className={styles.emptyColumn}>Nothing here.</p>
        ) : (
          projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              pending={pendingProjectId === project.id}
              onMove={onMove}
            />
          ))
        )}
      </div>
    </section>
  );
}

export function ProjectsBoard({ projects }: { projects: ProjectCardData[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendingProjectId, setPendingProjectId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const grouped = new Map<WorkflowStage, ProjectCardData[]>(
    WORKFLOW_ORDER.map((stage) => [stage, []]),
  );
  for (const project of projects) {
    grouped.get(project.workflow)?.push(project);
  }
  grouped.get("purchased")?.sort(
    (left, right) =>
      new Date(right.workflowChangedAt).getTime() - new Date(left.workflowChangedAt).getTime(),
  );

  async function move(projectId: string, workflow: WorkflowStage) {
    const project = projects.find((item) => item.id === projectId);
    if (!project || project.workflow === workflow) return;
    setError(null);
    setPendingProjectId(projectId);
    try {
      await apiRequest(`/api/v1/projects/${projectId}/workflow`, {
        method: "POST",
        body: { workflow },
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not move the project.");
    } finally {
      setPendingProjectId(null);
    }
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const overId = event.over?.id;
    if (typeof overId !== "string" || !isWorkflow(overId)) return;
    const project = projects.find((item) => item.id === event.active.id);
    if (!project || !project.canMoveWorkflow) return;
    if (project.workflow === overId) return;
    void move(project.id, overId);
  }

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  const active = activeId ? projects.find((project) => project.id === activeId) : null;

  return (
    <>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className={styles.board}>
          {WORKFLOW_ORDER.map((stage) => (
            <Column
              key={stage}
              stage={stage}
              projects={grouped.get(stage) ?? []}
              pendingProjectId={pendingProjectId}
              onMove={(projectId, workflow) => void move(projectId, workflow)}
            />
          ))}
        </div>
        <DragOverlay>{active ? <div className={styles.dragPreview}>{active.title}</div> : null}</DragOverlay>
      </DndContext>
    </>
  );
}
