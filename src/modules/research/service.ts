import { randomUUID } from "node:crypto";
import { and, asc, eq, sql } from "drizzle-orm";
import { type DatabaseExecutor } from "@/platform/db";
import { AppError } from "@/shared/errors";
import { qualification, requirement } from "./schema";

export const MOSCOW_VALUES = ["must", "should", "could", "wont"] as const;
export type Moscow = (typeof MOSCOW_VALUES)[number];

export const QUALIFICATION_STATUSES = ["met", "partial", "not_met", "unknown"] as const;
export type QualificationStatus = (typeof QUALIFICATION_STATUSES)[number];

export interface RequirementDto {
  id: string;
  projectId: string;
  text: string;
  expectedValue: string | null;
  moscow: Moscow;
  position: number;
  revision: number;
  archivedAt: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface QualificationDto {
  id: string;
  projectId: string;
  requirementId: string;
  productId: string;
  status: QualificationStatus;
  note: string | null;
  requirementRevision: number;
  assessedBy: string;
  assessedAt: Date;
  updatedAt: Date;
}

function toRequirementDto(row: typeof requirement.$inferSelect): RequirementDto {
  return row;
}

function toQualificationDto(row: typeof qualification.$inferSelect): QualificationDto {
  return {
    id: row.id,
    projectId: row.projectId,
    requirementId: row.requirementId,
    productId: row.productId,
    status: row.status,
    note: row.note,
    requirementRevision: row.requirementRevision,
    assessedBy: row.assessedBy,
    assessedAt: row.assessedAt,
    updatedAt: row.updatedAt,
  };
}

export function isMoscow(value: string): value is Moscow {
  return (MOSCOW_VALUES as readonly string[]).includes(value);
}

export function isQualificationStatus(value: string): value is QualificationStatus {
  return (QUALIFICATION_STATUSES as readonly string[]).includes(value);
}

function normalizeText(value: string | null | undefined, field: string, max: number): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) throw new AppError("validation", `${field} is too long`);
  return trimmed;
}

function validateRequirementText(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new AppError("validation", "Requirement text is required");
  if (trimmed.length > 500) throw new AppError("validation", "Requirement text is too long");
  return trimmed;
}

export async function getRequirement(
  executor: DatabaseExecutor,
  requirementId: string,
): Promise<RequirementDto | null> {
  const [row] = await executor
    .select()
    .from(requirement)
    .where(eq(requirement.id, requirementId))
    .limit(1);
  return row ? toRequirementDto(row) : null;
}

export async function listRequirements(
  executor: DatabaseExecutor,
  projectId: string,
  options: { includeArchived?: boolean } = {},
): Promise<RequirementDto[]> {
  const condition = options.includeArchived
    ? eq(requirement.projectId, projectId)
    : and(eq(requirement.projectId, projectId), sql`${requirement.archivedAt} IS NULL`);
  const rows = await executor
    .select()
    .from(requirement)
    .where(condition)
    .orderBy(asc(requirement.position), asc(requirement.id));
  return rows.map(toRequirementDto);
}

export async function createRequirement(
  executor: DatabaseExecutor,
  input: {
    projectId: string;
    text: string;
    expectedValue?: string | null;
    moscow: Moscow;
    createdBy: string;
  },
): Promise<RequirementDto> {
  if (!isMoscow(input.moscow)) throw new AppError("validation", "Unknown MoSCoW bucket");
  const [row] = await executor
    .select({ maxPosition: sql<number>`coalesce(max(${requirement.position}), 0)` })
    .from(requirement)
    .where(eq(requirement.projectId, input.projectId));
  const id = randomUUID();
  await executor.insert(requirement).values({
    id,
    projectId: input.projectId,
    text: validateRequirementText(input.text),
    expectedValue: normalizeText(input.expectedValue, "Expected value", 300),
    moscow: input.moscow,
    position: Number(row?.maxPosition ?? 0) + 1,
    createdBy: input.createdBy,
  });
  return (await getRequirement(executor, id)) as RequirementDto;
}

export async function updateRequirement(
  executor: DatabaseExecutor,
  requirementId: string,
  input: {
    text?: string;
    expectedValue?: string | null;
    moscow?: Moscow;
  },
): Promise<RequirementDto> {
  const before = await getRequirement(executor, requirementId);
  if (!before) throw new AppError("not_found", "Requirement not found");
  const values: Partial<typeof requirement.$inferInsert> = {};
  let materialChange = false;

  if (input.text !== undefined) {
    const text = validateRequirementText(input.text);
    if (text !== before.text) {
      values.text = text;
      materialChange = true;
    }
  }
  if (input.expectedValue !== undefined) {
    const expectedValue = normalizeText(input.expectedValue, "Expected value", 300);
    if (expectedValue !== before.expectedValue) {
      values.expectedValue = expectedValue;
      materialChange = true;
    }
  }
  if (input.moscow !== undefined) {
    if (!isMoscow(input.moscow)) throw new AppError("validation", "Unknown MoSCoW bucket");
    if (input.moscow !== before.moscow) values.moscow = input.moscow;
  }
  if (materialChange) values.revision = before.revision + 1;
  if (Object.keys(values).length === 0) return before;

  const [updated] = await executor
    .update(requirement)
    .set(values)
    .where(eq(requirement.id, requirementId))
    .returning();
  if (!updated) throw new AppError("not_found", "Requirement not found");
  return toRequirementDto(updated);
}

export async function archiveRequirement(
  executor: DatabaseExecutor,
  requirementId: string,
): Promise<RequirementDto> {
  const before = await getRequirement(executor, requirementId);
  if (!before) throw new AppError("not_found", "Requirement not found");
  if (before.archivedAt) return before;
  const [updated] = await executor
    .update(requirement)
    .set({ archivedAt: new Date() })
    .where(eq(requirement.id, requirementId))
    .returning();
  if (!updated) throw new AppError("not_found", "Requirement not found");
  return toRequirementDto(updated);
}

export async function moveRequirement(
  executor: DatabaseExecutor,
  requirementId: string,
  direction: "up" | "down",
): Promise<void> {
  const current = await getRequirement(executor, requirementId);
  if (!current) throw new AppError("not_found", "Requirement not found");
  if (current.archivedAt) throw new AppError("invalid_state", "Requirement is archived");
  const rows = await executor
    .select({ id: requirement.id, position: requirement.position })
    .from(requirement)
    .where(
      and(
        eq(requirement.projectId, current.projectId),
        eq(requirement.moscow, current.moscow),
        sql`${requirement.archivedAt} IS NULL`,
      ),
    )
    .orderBy(asc(requirement.position), asc(requirement.id));
  const index = rows.findIndex((row) => row.id === requirementId);
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  const target = rows[targetIndex];
  if (!target) return;
  await executor
    .update(requirement)
    .set({ position: target.position })
    .where(eq(requirement.id, requirementId));
  await executor
    .update(requirement)
    .set({ position: current.position })
    .where(eq(requirement.id, target.id));
}

export async function listQualificationsForProject(
  executor: DatabaseExecutor,
  projectId: string,
): Promise<QualificationDto[]> {
  const rows = await executor
    .select()
    .from(qualification)
    .where(eq(qualification.projectId, projectId));
  return rows.map(toQualificationDto);
}

export async function getQualification(
  executor: DatabaseExecutor,
  requirementId: string,
  productId: string,
): Promise<QualificationDto | null> {
  const [row] = await executor
    .select()
    .from(qualification)
    .where(
      and(eq(qualification.requirementId, requirementId), eq(qualification.productId, productId)),
    )
    .limit(1);
  return row ? toQualificationDto(row) : null;
}

export async function setQualification(
  executor: DatabaseExecutor,
  input: {
    projectId: string;
    requirementId: string;
    productId: string;
    status: QualificationStatus | null;
    note: string | null;
    requirementRevision: number;
    assessedBy: string;
  },
): Promise<QualificationDto | null> {
  if (input.status === null) {
    await executor
      .delete(qualification)
      .where(
        and(
          eq(qualification.requirementId, input.requirementId),
          eq(qualification.productId, input.productId),
        ),
      );
    return null;
  }
  if (!isQualificationStatus(input.status)) {
    throw new AppError("validation", "Unknown qualification status");
  }
  const now = new Date();
  const [row] = await executor
    .insert(qualification)
    .values({
      id: randomUUID(),
      projectId: input.projectId,
      requirementId: input.requirementId,
      productId: input.productId,
      status: input.status,
      note: normalizeText(input.note, "Note", 1000),
      requirementRevision: input.requirementRevision,
      assessedBy: input.assessedBy,
      assessedAt: now,
    })
    .onConflictDoUpdate({
      target: [qualification.requirementId, qualification.productId],
      set: {
        status: input.status,
        note: normalizeText(input.note, "Note", 1000),
        requirementRevision: input.requirementRevision,
        assessedBy: input.assessedBy,
        assessedAt: now,
        updatedAt: now,
      },
    })
    .returning();
  if (!row) throw new Error("Qualification could not be saved");
  return toQualificationDto(row);
}
