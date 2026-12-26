import { db } from "@/platform/db";
import { recordAuditEvent } from "@/modules/activity/public";
import type { Permission, ProjectRole } from "@/modules/identity/public";
import {
  getProductInProject,
  listProductsForProject,
  type ProductDto,
} from "@/modules/products/public";
import { getProject, type ProjectDto } from "@/modules/projects/public";
import {
  archiveRequirement as archiveRequirementModule,
  archiveReview as archiveReviewModule,
  archiveSpecification as archiveSpecificationModule,
  createRequirement as createRequirementModule,
  createReview as createReviewModule,
  createSpecification as createSpecificationModule,
  getQualification,
  getRequirement,
  getReview,
  getSource,
  getSpecEquivalence,
  getSpecField,
  getSpecification,
  linkSpecFields as linkSpecFieldsModule,
  listQualificationsForProject,
  listRequirements as listRequirementRows,
  listReviews as listReviewRows,
  listSources as listSourceRows,
  listSpecEquivalences as listSpecEquivalenceRows,
  listSpecFields as listSpecFieldRows,
  listSpecifications as listSpecificationRows,
  moveRequirement as moveRequirementModule,
  renameSpecEquivalence as renameSpecEquivalenceModule,
  setQualification as setQualificationModule,
  unlinkSpecField as unlinkSpecFieldModule,
  updateRequirement as updateRequirementModule,
  updateReview as updateReviewModule,
  updateSpecification as updateSpecificationModule,
  type Moscow,
  type QualificationDto,
  type QualificationStatus,
  type RequirementDto,
  type ReviewDto,
  type SourceDto,
  type SpecEquivalenceDto,
  type SpecFieldDto,
  type SpecificationDto,
} from "@/modules/research/public";
import { AppError } from "@/shared/errors";
import {
  actorRef,
  permissionsFor,
  requireProjectPermission,
  type ApplicationActor,
} from "./actor";

export interface ResearchQualification extends QualificationDto {
  stale: boolean;
  conflict: boolean;
  unresolved: boolean;
}

export interface ResearchRequirement extends RequirementDto {
  qualifications: ResearchQualification[];
}

export interface ResearchDetail {
  project: ProjectDto;
  role: ProjectRole;
  permissions: Record<Permission, boolean>;
  requirements: ResearchRequirement[];
  products: ProductDto[];
  specifications: SpecificationDto[];
  specFields: SpecFieldDto[];
  specEquivalences: SpecEquivalenceDto[];
  reviews: ReviewDto[];
  sources: SourceDto[];
}

function normalizeNote(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed ? trimmed : null;
}

function researchFlags(
  requirement: RequirementDto,
  qualification: QualificationDto,
): Pick<ResearchQualification, "stale" | "conflict" | "unresolved"> {
  return {
    stale: qualification.requirementRevision !== requirement.revision,
    conflict: requirement.moscow === "must" && qualification.status === "not_met",
    unresolved:
      requirement.moscow === "must" &&
      (qualification.status === "partial" || qualification.status === "unknown"),
  };
}

export async function getResearchDetail(
  actor: ApplicationActor,
  projectId: string,
): Promise<ResearchDetail> {
  const role = await requireProjectPermission(db, actor, projectId, "requirement.read");
  const project = await getProject(db, projectId);
  if (!project) throw new AppError("not_found", "Project not found");
  const [
    requirements,
    products,
    qualifications,
    specifications,
    specFields,
    specEquivalences,
    sources,
    reviews,
  ] = await Promise.all([
    listRequirementRows(db, projectId),
    listProductsForProject(db, projectId),
    listQualificationsForProject(db, projectId),
    listSpecificationRows(db, projectId),
    listSpecFieldRows(db, projectId),
    listSpecEquivalenceRows(db, projectId),
    listSourceRows(db, projectId),
    listReviewRows(db, projectId),
  ]);

  const byRequirement = new Map<string, QualificationDto[]>();
  for (const qualification of qualifications) {
    const list = byRequirement.get(qualification.requirementId) ?? [];
    list.push(qualification);
    byRequirement.set(qualification.requirementId, list);
  }

  return {
    project,
    role,
    permissions: permissionsFor(role, actor.scopes),
    requirements: requirements.map((requirement) => ({
      ...requirement,
      qualifications: (byRequirement.get(requirement.id) ?? []).map((qualification) => ({
        ...qualification,
        ...researchFlags(requirement, qualification),
      })),
    })),
    products,
    specifications,
    specFields,
    specEquivalences,
    reviews,
    sources,
  };
}

export async function addRequirement(
  actor: ApplicationActor,
  projectId: string,
  input: {
    text: string;
    expectedValue?: string | null;
    moscow: Moscow;
    reason?: string | null;
  },
): Promise<RequirementDto> {
  await requireProjectPermission(db, actor, projectId, "requirement.write");
  return db.transaction(async (tx) => {
    const created = await createRequirementModule(tx, {
      projectId,
      text: input.text,
      expectedValue: input.expectedValue,
      moscow: input.moscow,
      createdBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: "requirement.created",
      scopeType: "project",
      projectId,
      targetType: "requirement",
      targetId: created.id,
      actor: actorRef(actor),
      newValues: {
        text: created.text,
        expectedValue: created.expectedValue,
        moscow: created.moscow,
        revision: created.revision,
        position: created.position,
      },
      reason: input.reason ?? null,
    });
    return created;
  });
}

export async function changeRequirement(
  actor: ApplicationActor,
  requirementId: string,
  input: {
    text?: string;
    expectedValue?: string | null;
    moscow?: Moscow;
    reason?: string | null;
  },
): Promise<RequirementDto> {
  const before = await getRequirement(db, requirementId);
  if (!before) throw new AppError("not_found", "Requirement not found");
  await requireProjectPermission(db, actor, before.projectId, "requirement.write");
  return db.transaction(async (tx) => {
    const updated = await updateRequirementModule(tx, requirementId, {
      text: input.text,
      expectedValue: input.expectedValue,
      moscow: input.moscow,
    });
    if (
      updated.text === before.text &&
      updated.expectedValue === before.expectedValue &&
      updated.moscow === before.moscow &&
      updated.revision === before.revision
    ) {
      return before;
    }
    await recordAuditEvent(tx, {
      eventType: "requirement.updated",
      scopeType: "project",
      projectId: before.projectId,
      targetType: "requirement",
      targetId: requirementId,
      actor: actorRef(actor),
      previousValues: {
        text: before.text,
        expectedValue: before.expectedValue,
        moscow: before.moscow,
        revision: before.revision,
      },
      newValues: {
        text: updated.text,
        expectedValue: updated.expectedValue,
        moscow: updated.moscow,
        revision: updated.revision,
      },
      reason: input.reason ?? null,
    });
    return updated;
  });
}

export async function archiveRequirement(
  actor: ApplicationActor,
  requirementId: string,
): Promise<RequirementDto> {
  const before = await getRequirement(db, requirementId);
  if (!before) throw new AppError("not_found", "Requirement not found");
  await requireProjectPermission(db, actor, before.projectId, "requirement.write");
  if (before.archivedAt) return before;
  return db.transaction(async (tx) => {
    const archived = await archiveRequirementModule(tx, requirementId);
    await recordAuditEvent(tx, {
      eventType: "requirement.archived",
      scopeType: "project",
      projectId: before.projectId,
      targetType: "requirement",
      targetId: requirementId,
      actor: actorRef(actor),
      previousValues: { text: before.text, moscow: before.moscow, revision: before.revision },
    });
    return archived;
  });
}

export async function moveRequirement(
  actor: ApplicationActor,
  requirementId: string,
  direction: "up" | "down",
): Promise<void> {
  const before = await getRequirement(db, requirementId);
  if (!before) throw new AppError("not_found", "Requirement not found");
  await requireProjectPermission(db, actor, before.projectId, "requirement.write");
  return db.transaction(async (tx) => {
    const next = await listRequirementRows(tx, before.projectId);
    const group = next.filter((row) => row.moscow === before.moscow);
    const index = group.findIndex((row) => row.id === requirementId);
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    await moveRequirementModule(tx, requirementId, direction);
    if (!group[targetIndex]) return;
    await recordAuditEvent(tx, {
      eventType: "requirement.reordered",
      scopeType: "project",
      projectId: before.projectId,
      targetType: "requirement",
      targetId: requirementId,
      actor: actorRef(actor),
      newValues: { direction, moscow: before.moscow, text: before.text },
    });
  });
}

export async function setQualification(
  actor: ApplicationActor,
  requirementId: string,
  productId: string,
  input: {
    status: QualificationStatus | null;
    note?: string | null;
    reason?: string | null;
  },
): Promise<QualificationDto | null> {
  const requirement = await getRequirement(db, requirementId);
  if (!requirement) throw new AppError("not_found", "Requirement not found");
  const product = await getProductInProject(db, requirement.projectId, productId);
  if (!product) throw new AppError("not_found", "Product not found");
  await requireProjectPermission(db, actor, requirement.projectId, "qualification.write");
  const before = await getQualification(db, requirementId, productId);
  const note = normalizeNote(input.note);
  if (
    before &&
    before.status === input.status &&
    before.note === note &&
    before.requirementRevision === requirement.revision
  ) {
    return before;
  }
  if (!before && input.status === null) return null;

  return db.transaction(async (tx) => {
    const updated = await setQualificationModule(tx, {
      projectId: requirement.projectId,
      requirementId,
      productId,
      status: input.status,
      note,
      requirementRevision: requirement.revision,
      assessedBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: input.status === null ? "qualification.cleared" : "qualification.updated",
      scopeType: "product",
      projectId: requirement.projectId,
      productId,
      targetType: "qualification",
      targetId: requirementId,
      actor: actorRef(actor),
      previousValues: before
        ? { status: before.status, note: before.note, requirementRevision: before.requirementRevision }
        : null,
      newValues: {
        productName: product.name,
        requirementText: requirement.text,
        moscow: requirement.moscow,
        requirementId,
        status: input.status,
        note,
        requirementRevision: requirement.revision,
      },
      reason: input.reason ?? null,
    });
    return updated;
  });
}

async function specAuditValues(
  executor: Parameters<typeof getSpecification>[0],
  specificationId: string,
): Promise<Record<string, unknown>> {
  const specification = await getSpecification(executor, specificationId);
  if (!specification) return {};
  const field = await getSpecField(executor, specification.fieldId);
  const source = specification.sourceId ? await getSource(executor, specification.sourceId) : null;
  return {
    label: field?.label ?? null,
    value: specification.value,
    unit: specification.unit,
    note: specification.note,
    sourceUrl: source?.url ?? null,
    sourceTitle: source?.title ?? null,
  };
}

export async function addSpecification(
  actor: ApplicationActor,
  projectId: string,
  input: {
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
    reason?: string | null;
  },
): Promise<SpecificationDto> {
  await requireProjectPermission(db, actor, projectId, "research.contribute");
  const product = await getProductInProject(db, projectId, input.productId);
  if (!product) throw new AppError("not_found", "Product not found");
  return db.transaction(async (tx) => {
    const created = await createSpecificationModule(tx, {
      projectId,
      productId: input.productId,
      label: input.label,
      value: input.value,
      unit: input.unit,
      note: input.note,
      source: input.source,
      createdBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: "specification.created",
      scopeType: "product",
      projectId,
      productId: product.id,
      targetType: "specification",
      targetId: created.id,
      actor: actorRef(actor),
      newValues: {
        productName: product.name,
        ...(await specAuditValues(tx, created.id)),
      },
      reason: input.reason ?? null,
    });
    return created;
  });
}

export async function changeSpecification(
  actor: ApplicationActor,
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
    reason?: string | null;
  },
): Promise<SpecificationDto> {
  const before = await getSpecification(db, specificationId);
  if (!before) throw new AppError("not_found", "Specification not found");
  await requireProjectPermission(db, actor, before.projectId, "research.contribute");
  const product = await getProductInProject(db, before.projectId, before.productId);
  const beforeValues = await specAuditValues(db, specificationId);
  return db.transaction(async (tx) => {
    const updated = await updateSpecificationModule(tx, specificationId, {
      label: input.label,
      value: input.value,
      unit: input.unit,
      note: input.note,
      source: input.source,
    });
    const afterValues = await specAuditValues(tx, specificationId);
    const unchanged = JSON.stringify(beforeValues) === JSON.stringify(afterValues);
    if (unchanged) return before;
    await recordAuditEvent(tx, {
      eventType: "specification.updated",
      scopeType: "product",
      projectId: before.projectId,
      productId: before.productId,
      targetType: "specification",
      targetId: specificationId,
      actor: actorRef(actor),
      previousValues: { productName: product?.name ?? null, ...beforeValues },
      newValues: { productName: product?.name ?? null, ...afterValues },
      reason: input.reason ?? null,
    });
    return updated;
  });
}

export async function archiveSpecification(
  actor: ApplicationActor,
  specificationId: string,
): Promise<SpecificationDto> {
  const before = await getSpecification(db, specificationId);
  if (!before) throw new AppError("not_found", "Specification not found");
  await requireProjectPermission(db, actor, before.projectId, "research.contribute");
  if (before.archivedAt) return before;
  return db.transaction(async (tx) => {
    const archived = await archiveSpecificationModule(tx, specificationId);
    await recordAuditEvent(tx, {
      eventType: "specification.archived",
      scopeType: "product",
      projectId: before.projectId,
      productId: before.productId,
      targetType: "specification",
      targetId: specificationId,
      actor: actorRef(actor),
      previousValues: await specAuditValues(tx, specificationId),
    });
    return archived;
  });
}

export async function linkSpecFields(
  actor: ApplicationActor,
  projectId: string,
  input: { fieldIds: string[]; label: string; reason?: string | null },
): Promise<SpecEquivalenceDto> {
  await requireProjectPermission(db, actor, projectId, "research.contribute");
  return db.transaction(async (tx) => {
    const labels = await Promise.all(
      input.fieldIds.map(async (fieldId) => (await getSpecField(tx, fieldId))?.label ?? null),
    );
    const equivalence = await linkSpecFieldsModule(tx, {
      projectId,
      fieldIds: input.fieldIds,
      label: input.label,
      createdBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: "spec_field.linked",
      scopeType: "project",
      projectId,
      targetType: "spec_equivalence",
      targetId: equivalence.id,
      actor: actorRef(actor),
      newValues: { label: equivalence.label, fieldLabels: labels.filter(Boolean) },
      reason: input.reason ?? null,
    });
    return equivalence;
  });
}

export async function unlinkSpecField(actor: ApplicationActor, fieldId: string): Promise<SpecFieldDto> {
  const field = await getSpecField(db, fieldId);
  if (!field) throw new AppError("not_found", "Field not found");
  await requireProjectPermission(db, actor, field.projectId, "research.contribute");
  const equivalence = field.equivalenceId
    ? await getSpecEquivalence(db, field.equivalenceId)
    : null;
  return db.transaction(async (tx) => {
    const updated = await unlinkSpecFieldModule(tx, fieldId);
    await recordAuditEvent(tx, {
      eventType: "spec_field.unlinked",
      scopeType: "project",
      projectId: field.projectId,
      targetType: "spec_field",
      targetId: fieldId,
      actor: actorRef(actor),
      previousValues: { label: field.label, equivalenceLabel: equivalence?.label ?? null },
    });
    return updated;
  });
}

export async function renameSpecEquivalence(
  actor: ApplicationActor,
  equivalenceId: string,
  label: string,
): Promise<SpecEquivalenceDto> {
  const equivalence = await getSpecEquivalence(db, equivalenceId);
  if (!equivalence) throw new AppError("not_found", "Equivalence not found");
  await requireProjectPermission(db, actor, equivalence.projectId, "research.contribute");
  return db.transaction(async (tx) => {
    const updated = await renameSpecEquivalenceModule(tx, equivalenceId, label);
    await recordAuditEvent(tx, {
      eventType: "spec_field.renamed",
      scopeType: "project",
      projectId: equivalence.projectId,
      targetType: "spec_equivalence",
      targetId: equivalenceId,
      actor: actorRef(actor),
      previousValues: { label: equivalence.label },
      newValues: { label: updated.label },
    });
    return updated;
  });
}

async function reviewAuditValues(
  executor: Parameters<typeof getReview>[0],
  reviewId: string,
): Promise<Record<string, unknown>> {
  const review = await getReview(executor, reviewId);
  if (!review) return {};
  const source = await getSource(executor, review.sourceId);
  return {
    title: review.title,
    summary: review.summary,
    observations: review.observations,
    limitations: review.limitations,
    sourceUrl: source?.url ?? null,
    sourceTitle: source?.title ?? null,
    publisher: source?.publisher ?? null,
  };
}

export async function addReview(
  actor: ApplicationActor,
  projectId: string,
  input: {
    productId?: string | null;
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
    reason?: string | null;
  },
): Promise<ReviewDto> {
  await requireProjectPermission(db, actor, projectId, "research.contribute");
  const product = input.productId
    ? await getProductInProject(db, projectId, input.productId)
    : null;
  if (input.productId && !product) throw new AppError("not_found", "Product not found");
  return db.transaction(async (tx) => {
    const created = await createReviewModule(tx, {
      projectId,
      productId: input.productId ?? null,
      title: input.title,
      summary: input.summary,
      observations: input.observations,
      limitations: input.limitations,
      source: input.source,
      createdBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: "review.created",
      scopeType: product ? "product" : "project",
      projectId,
      productId: product?.id ?? null,
      targetType: "review",
      targetId: created.id,
      actor: actorRef(actor),
      newValues: {
        productName: product?.name ?? null,
        ...(await reviewAuditValues(tx, created.id)),
      },
      reason: input.reason ?? null,
    });
    return created;
  });
}

export async function changeReview(
  actor: ApplicationActor,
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
    reason?: string | null;
  },
): Promise<ReviewDto> {
  const before = await getReview(db, reviewId);
  if (!before) throw new AppError("not_found", "Review not found");
  await requireProjectPermission(db, actor, before.projectId, "research.contribute");
  const product = before.productId
    ? await getProductInProject(db, before.projectId, before.productId)
    : null;
  const beforeValues = await reviewAuditValues(db, reviewId);
  return db.transaction(async (tx) => {
    const updated = await updateReviewModule(tx, reviewId, input);
    const afterValues = await reviewAuditValues(tx, reviewId);
    if (JSON.stringify(beforeValues) === JSON.stringify(afterValues)) return before;
    await recordAuditEvent(tx, {
      eventType: "review.updated",
      scopeType: product ? "product" : "project",
      projectId: before.projectId,
      productId: product?.id ?? null,
      targetType: "review",
      targetId: reviewId,
      actor: actorRef(actor),
      previousValues: { productName: product?.name ?? null, ...beforeValues },
      newValues: { productName: product?.name ?? null, ...afterValues },
      reason: input.reason ?? null,
    });
    return updated;
  });
}

export async function archiveReview(
  actor: ApplicationActor,
  reviewId: string,
): Promise<ReviewDto> {
  const before = await getReview(db, reviewId);
  if (!before) throw new AppError("not_found", "Review not found");
  await requireProjectPermission(db, actor, before.projectId, "research.contribute");
  if (before.archivedAt) return before;
  const product = before.productId
    ? await getProductInProject(db, before.projectId, before.productId)
    : null;
  return db.transaction(async (tx) => {
    const archived = await archiveReviewModule(tx, reviewId);
    await recordAuditEvent(tx, {
      eventType: "review.archived",
      scopeType: product ? "product" : "project",
      projectId: before.projectId,
      productId: product?.id ?? null,
      targetType: "review",
      targetId: reviewId,
      actor: actorRef(actor),
      previousValues: await reviewAuditValues(tx, reviewId),
    });
    return archived;
  });
}
