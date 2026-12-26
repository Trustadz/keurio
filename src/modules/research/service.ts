import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { type DatabaseExecutor } from "@/platform/db";
import { AppError } from "@/shared/errors";
import {
  proposal,
  qualification,
  requirement,
  review,
  source,
  specEquivalence,
  specField,
  specification,
} from "./schema";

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

export interface SourceDto {
  id: string;
  projectId: string;
  productId: string | null;
  url: string;
  title: string | null;
  publisher: string | null;
  retrievedAt: Date | null;
  note: string | null;
  createdBy: string;
  createdAt: Date;
}

export interface SpecFieldDto {
  id: string;
  projectId: string;
  label: string;
  equivalenceId: string | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SpecEquivalenceDto {
  id: string;
  projectId: string;
  label: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SpecificationDto {
  id: string;
  projectId: string;
  productId: string;
  fieldId: string;
  value: string;
  unit: string | null;
  note: string | null;
  sourceId: string | null;
  archivedAt: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReviewDto {
  id: string;
  projectId: string;
  productId: string | null;
  sourceId: string;
  title: string;
  summary: string | null;
  observations: string | null;
  limitations: string | null;
  archivedAt: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export const PROPOSAL_KINDS = ["candidate", "qualification", "finding"] as const;
export type ProposalKind = (typeof PROPOSAL_KINDS)[number];

export const PROPOSAL_STATUSES = ["pending", "accepted", "dismissed"] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export interface ProposalDto {
  id: string;
  projectId: string;
  productId: string | null;
  kind: ProposalKind;
  status: ProposalStatus;
  title: string;
  rationale: string | null;
  payload: Record<string, unknown>;
  sourceId: string | null;
  createdBy: string;
  createdAt: Date;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  reviewNote: string | null;
  acceptedEntityType: string | null;
  acceptedEntityId: string | null;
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

function toSourceDto(row: typeof source.$inferSelect): SourceDto {
  return row;
}

function toSpecFieldDto(row: typeof specField.$inferSelect): SpecFieldDto {
  return row;
}

function toSpecEquivalenceDto(row: typeof specEquivalence.$inferSelect): SpecEquivalenceDto {
  return row;
}

function toSpecificationDto(row: typeof specification.$inferSelect): SpecificationDto {
  return row;
}

function toReviewDto(row: typeof review.$inferSelect): ReviewDto {
  return row;
}

function toProposalDto(row: typeof proposal.$inferSelect): ProposalDto {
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

function normalizeOptional(value: string | null | undefined, field: string, max: number): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) throw new AppError("validation", `${field} is too long`);
  return trimmed;
}

function validateSpecValue(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new AppError("validation", "Specification value is required");
  if (trimmed.length > 500) throw new AppError("validation", "Specification value is too long");
  return trimmed;
}

function validateLabel(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new AppError("validation", "Specification field is required");
  if (trimmed.length > 120) throw new AppError("validation", "Specification field is too long");
  return trimmed;
}

function normalizeSourceUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new AppError("validation", "Source URL is required");
  if (trimmed.length > 2048) throw new AppError("validation", "Source URL is too long");
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError("validation", "Source URL must be a valid URL");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AppError("validation", "Source URL must use http or https");
  }
  if (parsed.username || parsed.password) {
    throw new AppError("validation", "Source URL must not contain credentials");
  }
  return parsed.toString();
}

function parseRetrievedAt(value: string | null | undefined): Date | null {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new AppError("validation", "Source date must be YYYY-MM-DD");
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) throw new AppError("validation", "Source date is invalid");
  return parsed;
}

async function createSource(
  executor: DatabaseExecutor,
  input: {
    projectId: string;
    productId: string | null;
    url: string;
    title?: string | null;
    publisher?: string | null;
    retrievedAt?: string | null;
    note?: string | null;
    createdBy: string;
  },
): Promise<SourceDto> {
  const id = randomUUID();
  await executor.insert(source).values({
    id,
    projectId: input.projectId,
    productId: input.productId,
    url: normalizeSourceUrl(input.url),
    title: normalizeOptional(input.title, "Source title", 300),
    publisher: normalizeOptional(input.publisher, "Publisher", 200),
    retrievedAt: parseRetrievedAt(input.retrievedAt),
    note: normalizeOptional(input.note, "Source note", 2000),
    createdBy: input.createdBy,
  });
  const [row] = await executor.select().from(source).where(eq(source.id, id)).limit(1);
  if (!row) throw new Error("Source could not be loaded");
  return toSourceDto(row);
}

export async function getSource(executor: DatabaseExecutor, sourceId: string): Promise<SourceDto | null> {
  const [row] = await executor.select().from(source).where(eq(source.id, sourceId)).limit(1);
  return row ? toSourceDto(row) : null;
}

export async function listSources(executor: DatabaseExecutor, projectId: string): Promise<SourceDto[]> {
  const rows = await executor
    .select()
    .from(source)
    .where(eq(source.projectId, projectId))
    .orderBy(asc(source.createdAt));
  return rows.map(toSourceDto);
}

export async function getSpecField(executor: DatabaseExecutor, fieldId: string): Promise<SpecFieldDto | null> {
  const [row] = await executor.select().from(specField).where(eq(specField.id, fieldId)).limit(1);
  return row ? toSpecFieldDto(row) : null;
}

export async function listSpecFields(executor: DatabaseExecutor, projectId: string): Promise<SpecFieldDto[]> {
  const rows = await executor
    .select()
    .from(specField)
    .where(eq(specField.projectId, projectId))
    .orderBy(asc(specField.label));
  return rows.map(toSpecFieldDto);
}

export async function findOrCreateSpecField(
  executor: DatabaseExecutor,
  input: { projectId: string; label: string; createdBy: string },
): Promise<SpecFieldDto> {
  const label = validateLabel(input.label);
  const [existing] = await executor
    .select()
    .from(specField)
    .where(and(eq(specField.projectId, input.projectId), eq(specField.label, label)))
    .limit(1);
  if (existing) return toSpecFieldDto(existing);
  const id = randomUUID();
  await executor.insert(specField).values({
    id,
    projectId: input.projectId,
    label,
    createdBy: input.createdBy,
  });
  return (await getSpecField(executor, id)) as SpecFieldDto;
}

export async function getSpecEquivalence(
  executor: DatabaseExecutor,
  equivalenceId: string,
): Promise<SpecEquivalenceDto | null> {
  const [row] = await executor
    .select()
    .from(specEquivalence)
    .where(eq(specEquivalence.id, equivalenceId))
    .limit(1);
  return row ? toSpecEquivalenceDto(row) : null;
}

export async function listSpecEquivalences(
  executor: DatabaseExecutor,
  projectId: string,
): Promise<SpecEquivalenceDto[]> {
  const rows = await executor
    .select()
    .from(specEquivalence)
    .where(eq(specEquivalence.projectId, projectId))
    .orderBy(asc(specEquivalence.label));
  return rows.map(toSpecEquivalenceDto);
}

export async function listSpecifications(
  executor: DatabaseExecutor,
  projectId: string,
  options: { includeArchived?: boolean } = {},
): Promise<SpecificationDto[]> {
  const condition = options.includeArchived
    ? eq(specification.projectId, projectId)
    : and(eq(specification.projectId, projectId), sql`${specification.archivedAt} IS NULL`);
  const rows = await executor
    .select()
    .from(specification)
    .where(condition)
    .orderBy(asc(specification.createdAt), asc(specification.id));
  return rows.map(toSpecificationDto);
}

export async function getSpecification(
  executor: DatabaseExecutor,
  specificationId: string,
): Promise<SpecificationDto | null> {
  const [row] = await executor
    .select()
    .from(specification)
    .where(eq(specification.id, specificationId))
    .limit(1);
  return row ? toSpecificationDto(row) : null;
}

export async function createSpecification(
  executor: DatabaseExecutor,
  input: {
    projectId: string;
    productId: string;
    label: string;
    value: string;
    unit?: string | null;
    note?: string | null;
    source?: {
      url: string;
      title?: string | null;
      publisher?: string | null;
      retrievedAt?: string | null;
      note?: string | null;
    } | null;
    createdBy: string;
  },
): Promise<SpecificationDto> {
  const field = await findOrCreateSpecField(executor, {
    projectId: input.projectId,
    label: input.label,
    createdBy: input.createdBy,
  });
  const createdSource = input.source?.url.trim()
    ? await createSource(executor, {
        projectId: input.projectId,
        productId: input.productId,
        url: input.source.url,
        title: input.source.title,
        publisher: input.source.publisher,
        retrievedAt: input.source.retrievedAt,
        note: input.source.note,
        createdBy: input.createdBy,
      })
    : null;
  const id = randomUUID();
  await executor.insert(specification).values({
    id,
    projectId: input.projectId,
    productId: input.productId,
    fieldId: field.id,
    value: validateSpecValue(input.value),
    unit: normalizeOptional(input.unit, "Unit", 80),
    note: normalizeOptional(input.note, "Specification note", 2000),
    sourceId: createdSource?.id ?? null,
    createdBy: input.createdBy,
  });
  return (await getSpecification(executor, id)) as SpecificationDto;
}

export async function updateSpecification(
  executor: DatabaseExecutor,
  specificationId: string,
  input: {
    label?: string;
    value?: string;
    unit?: string | null;
    note?: string | null;
    source?:
      | {
          url: string;
          title?: string | null;
          publisher?: string | null;
          retrievedAt?: string | null;
          note?: string | null;
        }
      | null;
  },
): Promise<SpecificationDto> {
  const before = await getSpecification(executor, specificationId);
  if (!before) throw new AppError("not_found", "Specification not found");
  const values: Partial<typeof specification.$inferInsert> = {};
  if (input.label !== undefined) {
    const field = await findOrCreateSpecField(executor, {
      projectId: before.projectId,
      label: input.label,
      createdBy: before.createdBy,
    });
    if (field.id !== before.fieldId) values.fieldId = field.id;
  }
  if (input.value !== undefined) values.value = validateSpecValue(input.value);
  if (input.unit !== undefined) values.unit = normalizeOptional(input.unit, "Unit", 80);
  if (input.note !== undefined) values.note = normalizeOptional(input.note, "Specification note", 2000);
  if (input.source !== undefined) {
    if (!input.source || !input.source.url.trim()) {
      values.sourceId = null;
    } else {
      const existingSource = before.sourceId ? await getSource(executor, before.sourceId) : null;
      if (existingSource) {
        await executor
          .update(source)
          .set({
            url: normalizeSourceUrl(input.source.url),
            title: normalizeOptional(input.source.title, "Source title", 300),
            publisher: normalizeOptional(input.source.publisher, "Publisher", 200),
            retrievedAt: parseRetrievedAt(input.source.retrievedAt),
            note: normalizeOptional(input.source.note, "Source note", 2000),
          })
          .where(eq(source.id, existingSource.id));
      } else {
        const created = await createSource(executor, {
          projectId: before.projectId,
          productId: before.productId,
          url: input.source.url,
          title: input.source.title,
          publisher: input.source.publisher,
          retrievedAt: input.source.retrievedAt,
          note: input.source.note,
          createdBy: before.createdBy,
        });
        values.sourceId = created.id;
      }
    }
  }
  if (Object.keys(values).length === 0) return before;
  const [updated] = await executor
    .update(specification)
    .set(values)
    .where(eq(specification.id, specificationId))
    .returning();
  if (!updated) throw new AppError("not_found", "Specification not found");
  return toSpecificationDto(updated);
}

export async function archiveSpecification(
  executor: DatabaseExecutor,
  specificationId: string,
): Promise<SpecificationDto> {
  const before = await getSpecification(executor, specificationId);
  if (!before) throw new AppError("not_found", "Specification not found");
  if (before.archivedAt) return before;
  const [updated] = await executor
    .update(specification)
    .set({ archivedAt: new Date() })
    .where(eq(specification.id, specificationId))
    .returning();
  if (!updated) throw new AppError("not_found", "Specification not found");
  return toSpecificationDto(updated);
}

export async function linkSpecFields(
  executor: DatabaseExecutor,
  input: {
    projectId: string;
    fieldIds: string[];
    label: string;
    createdBy: string;
  },
): Promise<SpecEquivalenceDto> {
  const unique = [...new Set(input.fieldIds)];
  if (unique.length < 2) throw new AppError("validation", "Choose at least two fields");
  const fields = await executor
    .select()
    .from(specField)
    .where(and(eq(specField.projectId, input.projectId), inArray(specField.id, unique)));
  if (fields.length !== unique.length) throw new AppError("not_found", "Field not found");
  const id = randomUUID();
  await executor.insert(specEquivalence).values({
    id,
    projectId: input.projectId,
    label: validateLabel(input.label),
    createdBy: input.createdBy,
  });
  await executor.update(specField).set({ equivalenceId: id }).where(inArray(specField.id, unique));
  return (await getSpecEquivalence(executor, id)) as SpecEquivalenceDto;
}

export async function unlinkSpecField(
  executor: DatabaseExecutor,
  fieldId: string,
): Promise<SpecFieldDto> {
  const field = await getSpecField(executor, fieldId);
  if (!field) throw new AppError("not_found", "Field not found");
  if (!field.equivalenceId) return field;
  const [updated] = await executor
    .update(specField)
    .set({ equivalenceId: null })
    .where(eq(specField.id, fieldId))
    .returning();
  if (!updated) throw new AppError("not_found", "Field not found");
  return toSpecFieldDto(updated);
}

export async function renameSpecEquivalence(
  executor: DatabaseExecutor,
  equivalenceId: string,
  label: string,
): Promise<SpecEquivalenceDto> {
  const [updated] = await executor
    .update(specEquivalence)
    .set({ label: validateLabel(label) })
    .where(eq(specEquivalence.id, equivalenceId))
    .returning();
  if (!updated) throw new AppError("not_found", "Equivalence not found");
  return toSpecEquivalenceDto(updated);
}

function validateReviewTitle(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new AppError("validation", "Review title is required");
  if (trimmed.length > 300) throw new AppError("validation", "Review title is too long");
  return trimmed;
}

export async function getReview(executor: DatabaseExecutor, reviewId: string): Promise<ReviewDto | null> {
  const [row] = await executor.select().from(review).where(eq(review.id, reviewId)).limit(1);
  return row ? toReviewDto(row) : null;
}

export async function listReviews(
  executor: DatabaseExecutor,
  projectId: string,
  options: { includeArchived?: boolean } = {},
): Promise<ReviewDto[]> {
  const condition = options.includeArchived
    ? eq(review.projectId, projectId)
    : and(eq(review.projectId, projectId), sql`${review.archivedAt} IS NULL`);
  const rows = await executor
    .select()
    .from(review)
    .where(condition)
    .orderBy(asc(review.createdAt), asc(review.id));
  return rows.map(toReviewDto);
}

export async function createReview(
  executor: DatabaseExecutor,
  input: {
    projectId: string;
    productId: string | null;
    title: string;
    summary?: string | null;
    observations?: string | null;
    limitations?: string | null;
    source: {
      url: string;
      title?: string | null;
      publisher?: string | null;
      retrievedAt?: string | null;
      note?: string | null;
    };
    createdBy: string;
  },
): Promise<ReviewDto> {
  const sourceRow = await createSource(executor, {
    projectId: input.projectId,
    productId: input.productId,
    url: input.source.url,
    title: input.source.title,
    publisher: input.source.publisher,
    retrievedAt: input.source.retrievedAt,
    note: input.source.note,
    createdBy: input.createdBy,
  });
  const id = randomUUID();
  await executor.insert(review).values({
    id,
    projectId: input.projectId,
    productId: input.productId,
    sourceId: sourceRow.id,
    title: validateReviewTitle(input.title),
    summary: normalizeOptional(input.summary, "Review summary", 4000),
    observations: normalizeOptional(input.observations, "Review observations", 8000),
    limitations: normalizeOptional(input.limitations, "Review limitations", 4000),
    createdBy: input.createdBy,
  });
  return (await getReview(executor, id)) as ReviewDto;
}

export async function updateReview(
  executor: DatabaseExecutor,
  reviewId: string,
  input: {
    title?: string;
    summary?: string | null;
    observations?: string | null;
    limitations?: string | null;
    source?: {
      url: string;
      title?: string | null;
      publisher?: string | null;
      retrievedAt?: string | null;
      note?: string | null;
    } | null;
  },
): Promise<ReviewDto> {
  const before = await getReview(executor, reviewId);
  if (!before) throw new AppError("not_found", "Review not found");
  const values: Partial<typeof review.$inferInsert> = {};
  if (input.title !== undefined) values.title = validateReviewTitle(input.title);
  if (input.summary !== undefined) values.summary = normalizeOptional(input.summary, "Review summary", 4000);
  if (input.observations !== undefined) {
    values.observations = normalizeOptional(input.observations, "Review observations", 8000);
  }
  if (input.limitations !== undefined) {
    values.limitations = normalizeOptional(input.limitations, "Review limitations", 4000);
  }
  if (input.source !== undefined) {
    if (!input.source || !input.source.url.trim()) {
      throw new AppError("validation", "Source URL is required");
    }
    const existing = await getSource(executor, before.sourceId);
    if (existing) {
      await executor
        .update(source)
        .set({
          url: normalizeSourceUrl(input.source.url),
          title: normalizeOptional(input.source.title, "Source title", 300),
          publisher: normalizeOptional(input.source.publisher, "Publisher", 200),
          retrievedAt: parseRetrievedAt(input.source.retrievedAt),
          note: normalizeOptional(input.source.note, "Source note", 2000),
        })
        .where(eq(source.id, existing.id));
    }
  }
  if (Object.keys(values).length === 0) return before;
  const [updated] = await executor
    .update(review)
    .set(values)
    .where(eq(review.id, reviewId))
    .returning();
  if (!updated) throw new AppError("not_found", "Review not found");
  return toReviewDto(updated);
}

export async function archiveReview(
  executor: DatabaseExecutor,
  reviewId: string,
): Promise<ReviewDto> {
  const before = await getReview(executor, reviewId);
  if (!before) throw new AppError("not_found", "Review not found");
  if (before.archivedAt) return before;
  const [updated] = await executor
    .update(review)
    .set({ archivedAt: new Date() })
    .where(eq(review.id, reviewId))
    .returning();
  if (!updated) throw new AppError("not_found", "Review not found");
  return toReviewDto(updated);
}

export function isProposalKind(value: string): value is ProposalKind {
  return (PROPOSAL_KINDS as readonly string[]).includes(value);
}

export function isProposalStatus(value: string): value is ProposalStatus {
  return (PROPOSAL_STATUSES as readonly string[]).includes(value);
}

export async function getProposal(
  executor: DatabaseExecutor,
  proposalId: string,
): Promise<ProposalDto | null> {
  const [row] = await executor.select().from(proposal).where(eq(proposal.id, proposalId)).limit(1);
  return row ? toProposalDto(row) : null;
}

export async function listProposals(
  executor: DatabaseExecutor,
  projectId: string,
): Promise<ProposalDto[]> {
  const rows = await executor
    .select()
    .from(proposal)
    .where(eq(proposal.projectId, projectId))
    .orderBy(asc(proposal.createdAt), asc(proposal.id));
  return rows.map(toProposalDto);
}

export async function createProposal(
  executor: DatabaseExecutor,
  input: {
    projectId: string;
    productId: string | null;
    kind: ProposalKind;
    title: string;
    rationale?: string | null;
    payload: Record<string, unknown>;
    source?: {
      url: string;
      title?: string | null;
      publisher?: string | null;
      retrievedAt?: string | null;
      note?: string | null;
    } | null;
    createdBy: string;
  },
): Promise<ProposalDto> {
  if (!isProposalKind(input.kind)) throw new AppError("validation", "Unknown proposal kind");
  const title = input.title.trim();
  if (!title) throw new AppError("validation", "Proposal title is required");
  if (title.length > 300) throw new AppError("validation", "Proposal title is too long");
  const sourceRow = input.source?.url.trim()
    ? await createSource(executor, {
        projectId: input.projectId,
        productId: input.productId,
        url: input.source.url,
        title: input.source.title,
        publisher: input.source.publisher,
        retrievedAt: input.source.retrievedAt,
        note: input.source.note,
        createdBy: input.createdBy,
      })
    : null;
  const id = randomUUID();
  await executor.insert(proposal).values({
    id,
    projectId: input.projectId,
    productId: input.productId,
    kind: input.kind,
    title,
    rationale: normalizeOptional(input.rationale, "Proposal rationale", 4000),
    payload: input.payload,
    sourceId: sourceRow?.id ?? null,
    createdBy: input.createdBy,
  });
  return (await getProposal(executor, id)) as ProposalDto;
}

export async function reviewProposal(
  executor: DatabaseExecutor,
  proposalId: string,
  input: {
    status: "accepted" | "dismissed";
    reviewedBy: string;
    reviewNote?: string | null;
    acceptedEntityType?: string | null;
    acceptedEntityId?: string | null;
  },
): Promise<ProposalDto> {
  const before = await getProposal(executor, proposalId);
  if (!before) throw new AppError("not_found", "Proposal not found");
  if (before.status !== "pending") throw new AppError("invalid_state", "Proposal is already resolved");
  const [updated] = await executor
    .update(proposal)
    .set({
      status: input.status,
      reviewedBy: input.reviewedBy,
      reviewedAt: new Date(),
      reviewNote: normalizeOptional(input.reviewNote, "Review note", 4000),
      acceptedEntityType: input.acceptedEntityType ?? null,
      acceptedEntityId: input.acceptedEntityId ?? null,
    })
    .where(eq(proposal.id, proposalId))
    .returning();
  if (!updated) throw new AppError("not_found", "Proposal not found");
  return toProposalDto(updated);
}
