import { randomUUID } from "node:crypto";
import { and, asc, eq, ilike, inArray, sql } from "drizzle-orm";
import { type DatabaseExecutor } from "@/platform/db";
import { AppError } from "@/shared/errors";
import type { Money } from "@/shared/money";
import { moneyFromParts, normalizeCurrency } from "@/shared/money";
import { project } from "./schema";

export const PROJECT_WORKFLOWS = [
  "inbox",
  "backlog",
  "researching",
  "decided",
  "ready",
  "purchased",
] as const;
export type WorkflowStage = (typeof PROJECT_WORKFLOWS)[number];

export interface ProjectDto {
  id: string;
  title: string;
  description: string | null;
  imageAssetId: string | null;
  workflow: WorkflowStage;
  budget: Money | null;
  blockerNote: string | null;
  shoppingIntent: string | null;
  archivedAt: Date | null;
  workflowChangedAt: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

function toProjectDto(row: typeof project.$inferSelect): ProjectDto {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    imageAssetId: row.imageAssetId,
    workflow: row.workflow,
    budget: moneyFromParts(row.budgetAmountMinor, row.budgetCurrency),
    blockerNote: row.blockerNote,
    shoppingIntent: row.shoppingIntent,
    archivedAt: row.archivedAt,
    workflowChangedAt: row.workflowChangedAt,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function validateTitle(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) throw new AppError("validation", "Project title is required");
  if (trimmed.length > 200) throw new AppError("validation", "Project title is too long");
  return trimmed;
}

export function isWorkflowStage(value: string): value is WorkflowStage {
  return (PROJECT_WORKFLOWS as readonly string[]).includes(value);
}

async function acquireRankLock(executor: DatabaseExecutor): Promise<void> {
  await executor.execute(sql`SELECT pg_advisory_xact_lock(724001)`);
}

export async function getProject(
  executor: DatabaseExecutor,
  projectId: string,
): Promise<ProjectDto | null> {
  const [row] = await executor.select().from(project).where(eq(project.id, projectId)).limit(1);
  return row ? toProjectDto(row) : null;
}

export async function listProjects(
  executor: DatabaseExecutor,
  projectIds: string[],
): Promise<ProjectDto[]> {
  if (projectIds.length === 0) return [];
  const rows = await executor
    .select()
    .from(project)
    .where(inArray(project.id, projectIds))
    .orderBy(asc(project.rank), asc(project.id));
  return rows.map(toProjectDto);
}

export async function searchProjects(
  executor: DatabaseExecutor,
  projectIds: string[],
  term: string,
): Promise<ProjectDto[]> {
  const trimmed = term.trim();
  if (projectIds.length === 0) return [];
  if (!trimmed) return listProjects(executor, projectIds);
  const rows = await executor
    .select()
    .from(project)
    .where(and(inArray(project.id, projectIds), ilike(project.title, `%${trimmed}%`)))
    .orderBy(asc(project.rank), asc(project.id));
  return rows.map(toProjectDto);
}

export async function createProject(
  executor: DatabaseExecutor,
  input: {
    title: string;
    description?: string | null;
    budget?: Money | null;
    blockerNote?: string | null;
    shoppingIntent?: string | null;
    createdBy: string;
  },
): Promise<ProjectDto> {
  const title = validateTitle(input.title);
  if (input.budget && input.budget.amountMinor < 0) {
    throw new AppError("validation", "Budget cannot be negative");
  }

  await acquireRankLock(executor);
  const [row] = await executor
    .select({ maxRank: sql<number>`coalesce(max(${project.rank}), 0)` })
    .from(project);
  const nextRank = Number(row?.maxRank ?? 0) + 1;
  const id = randomUUID();

  await executor.insert(project).values({
    id,
    title,
    description: input.description ?? null,
    budgetAmountMinor: input.budget?.amountMinor ?? null,
    budgetCurrency: input.budget ? normalizeCurrency(input.budget.currency) : null,
    blockerNote: input.blockerNote ?? null,
    shoppingIntent: input.shoppingIntent ?? null,
    rank: nextRank,
    createdBy: input.createdBy,
  });

  return (await getProject(executor, id)) as ProjectDto;
}

export async function updateProject(
  executor: DatabaseExecutor,
  projectId: string,
  input: {
    title?: string;
    description?: string | null;
    imageAssetId?: string | null;
    budget?: Money | null;
    blockerNote?: string | null;
    shoppingIntent?: string | null;
  },
): Promise<ProjectDto> {
  const values: Partial<typeof project.$inferInsert> = {};
  if (input.title !== undefined) values.title = validateTitle(input.title);
  if (input.description !== undefined) values.description = input.description;
  if (input.imageAssetId !== undefined) values.imageAssetId = input.imageAssetId;
  if (input.budget !== undefined) {
    if (input.budget && input.budget.amountMinor < 0) {
      throw new AppError("validation", "Budget cannot be negative");
    }
    values.budgetAmountMinor = input.budget?.amountMinor ?? null;
    values.budgetCurrency = input.budget ? normalizeCurrency(input.budget.currency) : null;
  }
  if (input.blockerNote !== undefined) values.blockerNote = input.blockerNote;
  if (input.shoppingIntent !== undefined) values.shoppingIntent = input.shoppingIntent;

  const [updated] = await executor
    .update(project)
    .set(values)
    .where(eq(project.id, projectId))
    .returning();
  if (!updated) throw new AppError("not_found", "Project not found");
  return toProjectDto(updated);
}

export async function changeWorkflow(
  executor: DatabaseExecutor,
  projectId: string,
  workflow: WorkflowStage,
): Promise<ProjectDto> {
  if (!isWorkflowStage(workflow)) throw new AppError("validation", "Unknown workflow stage");
  const [updated] = await executor
    .update(project)
    .set({ workflow, workflowChangedAt: new Date() })
    .where(eq(project.id, projectId))
    .returning();
  if (!updated) throw new AppError("not_found", "Project not found");
  return toProjectDto(updated);
}

export async function setProjectArchived(
  executor: DatabaseExecutor,
  projectId: string,
  archived: boolean,
): Promise<ProjectDto> {
  const [updated] = await executor
    .update(project)
    .set({ archivedAt: archived ? new Date() : null })
    .where(eq(project.id, projectId))
    .returning();
  if (!updated) throw new AppError("not_found", "Project not found");
  return toProjectDto(updated);
}

/**
 * Moves one project relative to another in the single global order. Status is
 * deliberately not touched. Callers must only allow targets and moving
 * projects that the actor is authorised to see.
 */
export async function reorderProject(
  executor: DatabaseExecutor,
  input: {
    projectId: string;
    targetProjectId: string;
    position: "before" | "after";
  },
): Promise<void> {
  await acquireRankLock(executor);
  const rows = await executor
    .select({ id: project.id, rank: project.rank })
    .from(project)
    .orderBy(asc(project.rank), asc(project.id));
  const moving = rows.find((row) => row.id === input.projectId);
  const target = rows.find((row) => row.id === input.targetProjectId);
  if (!moving) throw new AppError("not_found", "Project not found");
  if (!target) throw new AppError("not_found", "Target project not found");
  if (moving.id === target.id) return;

  const reordered = rows.filter((row) => row.id !== moving.id);
  const targetIndex = reordered.findIndex((row) => row.id === target.id);
  const insertAt = input.position === "before" ? targetIndex : targetIndex + 1;
  reordered.splice(insertAt, 0, moving);

  const maxRank = rows.reduce((max, row) => Math.max(max, row.rank), 0);
  const offset = maxRank + 1;
  await executor.update(project).set({ rank: sql`${project.rank} + ${offset}` });
  for (const [index, row] of reordered.entries()) {
    await executor.update(project).set({ rank: index + 1 }).where(eq(project.id, row.id));
  }
}

