import { db } from "@/platform/db";
import { recordAuditEvent } from "@/modules/activity/public";
import {
  getPrincipal,
  type Permission,
  type ProjectRole,
  getProjectRolePermissions,
} from "@/modules/identity/public";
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
  createProposal as createProposalModule,
  createRequirement as createRequirementModule,
  createReview as createReviewModule,
  createSpecification as createSpecificationModule,
  getProposal,
  getQualification,
  getRequirement,
  getReview,
  getSource,
  getSpecEquivalence,
  getSpecField,
  getSpecification,
  isQualificationStatus,
  linkSpecFields as linkSpecFieldsModule,
  listProposals as listProposalRows,
  listQualificationsForProject,
  listRequirements as listRequirementRows,
  listReviews as listReviewRows,
  listSources as listSourceRows,
  listSpecEquivalences as listSpecEquivalenceRows,
  listSpecFields as listSpecFieldRows,
  listSpecifications as listSpecificationRows,
  moveRequirement as moveRequirementModule,
  renameSpecEquivalence as renameSpecEquivalenceModule,
  reviewProposal as reviewProposalModule,
  setQualification as setQualificationModule,
  unlinkSpecField as unlinkSpecFieldModule,
  updateRequirement as updateRequirementModule,
  updateReview as updateReviewModule,
  updateSpecification as updateSpecificationModule,
  type Moscow,
  type ProposalDto,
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
import { addProduct } from "./products";

export interface ResearchQualification extends QualificationDto {
  stale: boolean;
  conflict: boolean;
  unresolved: boolean;
}

export interface ResearchRequirement extends RequirementDto {
  qualifications: ResearchQualification[];
}

export interface ResearchProposal extends ProposalDto {
  createdByName: string;
  createdByKind: "human" | "agent" | "system";
  reviewedByName: string | null;
  stale: boolean;
}

export interface ResearchAttentionItem {
  id: string;
  kind:
    | "must_conflict"
    | "must_unresolved"
    | "stale_qualification"
    | "stale_proposal"
    | "spec_conflict"
    | "pending_proposal";
  title: string;
  detail: string | null;
  requirementId?: string;
  productId?: string;
  proposalId?: string;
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
  proposals: ResearchProposal[];
  attention: ResearchAttentionItem[];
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
    proposalRows,
  ] = await Promise.all([
    listRequirementRows(db, projectId),
    listProductsForProject(db, projectId),
    listQualificationsForProject(db, projectId),
    listSpecificationRows(db, projectId),
    listSpecFieldRows(db, projectId),
    listSpecEquivalenceRows(db, projectId),
    listSourceRows(db, projectId),
    listReviewRows(db, projectId),
    listProposalRows(db, projectId),
  ]);

  const byRequirement = new Map<string, QualificationDto[]>();
  for (const qualification of qualifications) {
    const list = byRequirement.get(qualification.requirementId) ?? [];
    list.push(qualification);
    byRequirement.set(qualification.requirementId, list);
  }

  const requirementDetails: ResearchRequirement[] = requirements.map((requirement) => ({
    ...requirement,
    qualifications: (byRequirement.get(requirement.id) ?? []).map((qualification) => ({
      ...qualification,
      ...researchFlags(requirement, qualification),
    })),
  }));
  const principalIds = [
    ...new Set(
      proposalRows
        .flatMap((proposal) => [proposal.createdBy, proposal.reviewedBy])
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const principals = await Promise.all(principalIds.map((id) => getPrincipal(db, id)));
  const principalById = new Map(
    principals.filter((item): item is NonNullable<typeof item> => Boolean(item)).map((item) => [item.id, item]),
  );
  const proposalDetails: ResearchProposal[] = proposalRows.map((proposal) => {
    const createdBy = principalById.get(proposal.createdBy);
    const reviewedBy = proposal.reviewedBy ? principalById.get(proposal.reviewedBy) : null;
    return {
      ...proposal,
      createdByName: createdBy?.displayName ?? "Unknown",
      createdByKind: createdBy?.kind ?? "human",
      reviewedByName: reviewedBy?.displayName ?? null,
      stale: proposalStale(proposal, requirementDetails),
    };
  });

  return {
    project,
    role,
    permissions: permissionsFor(await getProjectRolePermissions(db, role), actor.scopes),
    requirements: requirementDetails,
    products,
    specifications,
    specFields,
    specEquivalences,
    reviews,
    proposals: proposalDetails,
    attention: buildResearchAttention(
      requirementDetails,
      products,
      specifications,
      specFields,
      proposalDetails,
    ),
    sources,
  };
}

function proposalStale(
  proposal: ProposalDto,
  requirements: ResearchRequirement[],
): boolean {
  if (proposal.kind !== "qualification" || proposal.status !== "pending") return false;
  const requirementId =
    typeof proposal.payload.requirementId === "string" ? proposal.payload.requirementId : null;
  const revision =
    typeof proposal.payload.requirementRevision === "number"
      ? proposal.payload.requirementRevision
      : null;
  if (!requirementId || revision === null) return false;
  const requirement = requirements.find((item) => item.id === requirementId);
  return Boolean(requirement) && requirement!.revision !== revision;
}

function buildResearchAttention(
  requirements: ResearchRequirement[],
  products: ProductDto[],
  specifications: SpecificationDto[],
  specFields: SpecFieldDto[],
  proposals: ResearchProposal[],
): ResearchAttentionItem[] {
  const items: ResearchAttentionItem[] = [];
  const productById = new Map(products.map((product) => [product.id, product]));
  const fieldById = new Map(specFields.map((field) => [field.id, field]));

  for (const requirement of requirements) {
    if (requirement.moscow !== "must") continue;
    for (const product of products) {
      const qualification = requirement.qualifications.find((item) => item.productId === product.id);
      if (!qualification) {
        items.push({
          id: `must_unresolved:${requirement.id}:${product.id}`,
          kind: "must_unresolved",
          title: `Unresolved Must: ${requirement.text}`,
          detail: product.name,
          requirementId: requirement.id,
          productId: product.id,
        });
        continue;
      }
      if (qualification.conflict) {
        items.push({
          id: `must_conflict:${requirement.id}:${product.id}`,
          kind: "must_conflict",
          title: `Must conflict: ${requirement.text}`,
          detail: product.name,
          requirementId: requirement.id,
          productId: product.id,
        });
      } else if (qualification.unresolved) {
        items.push({
          id: `must_unresolved:${requirement.id}:${product.id}`,
          kind: "must_unresolved",
          title: `Unresolved Must: ${requirement.text}`,
          detail: product.name,
          requirementId: requirement.id,
          productId: product.id,
        });
      }
      if (qualification.stale) {
        items.push({
          id: `stale_qualification:${requirement.id}:${product.id}`,
          kind: "stale_qualification",
          title: `Stale assessment: ${requirement.text}`,
          detail: product.name,
          requirementId: requirement.id,
          productId: product.id,
        });
      }
    }
  }

  const claimsByField = new Map<string, SpecificationDto[]>();
  for (const specification of specifications) {
    const key = `${specification.productId}:${specification.fieldId}`;
    const list = claimsByField.get(key) ?? [];
    list.push(specification);
    claimsByField.set(key, list);
  }
  for (const [key, claims] of claimsByField) {
    const values = new Set(
      claims.map((claim) => `${claim.value.trim()}\u0000${claim.unit?.trim() ?? ""}`),
    );
    if (values.size <= 1) continue;
    const first = claims[0];
    if (!first) continue;
    items.push({
      id: `spec_conflict:${key}`,
      kind: "spec_conflict",
      title: `Conflicting specification: ${fieldById.get(first.fieldId)?.label ?? "Field"}`,
      detail: productById.get(first.productId)?.name ?? null,
      productId: first.productId,
    });
  }

  for (const proposal of proposals) {
    if (proposal.status !== "pending") continue;
    items.push({
      id: `pending_proposal:${proposal.id}`,
      kind: "pending_proposal",
      title: proposal.title,
      detail: proposal.createdByName,
      productId: proposal.productId ?? undefined,
      proposalId: proposal.id,
    });
    if (proposal.stale) {
      items.push({
        id: `stale_proposal:${proposal.id}`,
        kind: "stale_proposal",
        title: `Stale proposal: ${proposal.title}`,
        detail: proposal.createdByName,
        productId: proposal.productId ?? undefined,
        proposalId: proposal.id,
      });
    }
  }

  return items;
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

function requiredPayloadText(value: unknown, message: string): string {
  if (typeof value !== "string" || !value.trim()) throw new AppError("validation", message);
  return value.trim();
}

function optionalPayloadText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}


export async function submitProposal(
  actor: ApplicationActor,
  projectId: string,
  input: {
    kind: "candidate" | "qualification" | "finding";
    productId?: string | null;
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
    reason?: string | null;
  },
): Promise<ProposalDto> {
  await requireProjectPermission(db, actor, projectId, "research.contribute");
  const payload: Record<string, unknown> = { ...input.payload };
  let productId = input.productId ?? null;
  let product = productId ? await getProductInProject(db, projectId, productId) : null;
  if (productId && !product) throw new AppError("not_found", "Product not found");

  if (input.kind === "candidate") {
    requiredPayloadText(payload.name, "Candidate name is required");
  } else if (input.kind === "qualification") {
    const requirementId = requiredPayloadText(payload.requirementId, "Requirement is required");
    const targetProductId = requiredPayloadText(
      payload.productId ?? productId,
      "Product is required",
    );
    const requirement = await getRequirement(db, requirementId);
    if (!requirement || requirement.projectId !== projectId) {
      throw new AppError("not_found", "Requirement not found");
    }
    const targetProduct = await getProductInProject(db, projectId, targetProductId);
    if (!targetProduct) throw new AppError("not_found", "Product not found");
    const status = requiredPayloadText(payload.status, "Qualification status is required");
    if (!isQualificationStatus(status)) {
      throw new AppError("validation", "Unknown qualification status");
    }
    payload.requirementId = requirementId;
    payload.productId = targetProductId;
    payload.status = status;
    payload.requirementRevision = requirement.revision;
    payload.note = optionalPayloadText(payload.note);
    product = targetProduct;
    productId = targetProductId;
  } else if (input.kind === "finding") {
    requiredPayloadText(payload.title, "Finding title is required");
    if (!input.source?.url.trim()) {
      throw new AppError("validation", "A source URL is required for a finding");
    }
    payload.sourceUrl = input.source.url;
    payload.sourceTitle = input.source.title ?? null;
    payload.publisher = input.source.publisher ?? null;
    payload.retrievedAt = input.source.retrievedAt ?? null;
    payload.sourceNote = input.source.note ?? null;
  }

  return db.transaction(async (tx) => {
    const created = await createProposalModule(tx, {
      projectId,
      productId,
      kind: input.kind,
      title: input.title,
      rationale: input.rationale,
      payload,
      source: input.source,
      createdBy: actor.id,
    });
    await recordAuditEvent(tx, {
      eventType: "proposal.created",
      scopeType: product ? "product" : "project",
      projectId,
      productId: product?.id ?? null,
      targetType: "proposal",
      targetId: created.id,
      actor: actorRef(actor),
      newValues: {
        kind: created.kind,
        title: created.title,
        productName: product?.name ?? null,
        sourceUrl: created.sourceId ? (await getSource(tx, created.sourceId))?.url ?? null : null,
      },
      reason: input.reason ?? null,
    });
    return created;
  });
}

export async function acceptProposal(
  actor: ApplicationActor,
  proposalId: string,
  input: { reviewNote?: string | null } = {},
): Promise<ProposalDto> {
  const proposal = await getProposal(db, proposalId);
  if (!proposal) throw new AppError("not_found", "Proposal not found");
  await requireProjectPermission(db, actor, proposal.projectId, "research.review");
  if (proposal.status !== "pending") throw new AppError("invalid_state", "Proposal is already resolved");
  let acceptedEntityType: string;
  let acceptedEntityId: string;
  let productName: string | null = null;

  if (proposal.kind === "candidate") {
    const name = requiredPayloadText(proposal.payload.name, "Candidate name is required");
    const product = await addProduct(actor, {
      projectId: proposal.projectId,
      name,
      brand: optionalPayloadText(proposal.payload.brand),
      model: optionalPayloadText(proposal.payload.model),
      variant: optionalPayloadText(proposal.payload.variant),
      description: optionalPayloadText(proposal.payload.description),
      sourceUrl: optionalPayloadText(proposal.payload.sourceUrl),
      imageUrl: optionalPayloadText(proposal.payload.imageUrl),
      targetAmount: optionalPayloadText(proposal.payload.targetAmount),
      targetCurrency: optionalPayloadText(proposal.payload.targetCurrency),
    });
    acceptedEntityType = "product";
    acceptedEntityId = product.id;
    productName = product.name;
  } else if (proposal.kind === "qualification") {
    const requirementId = requiredPayloadText(proposal.payload.requirementId, "Requirement is required");
    const productId = requiredPayloadText(proposal.payload.productId, "Product is required");
    const status = requiredPayloadText(proposal.payload.status, "Qualification status is required");
    if (!isQualificationStatus(status)) {
      throw new AppError("validation", "Unknown qualification status");
    }
    const requirement = await getRequirement(db, requirementId);
    if (!requirement || requirement.projectId !== proposal.projectId) {
      throw new AppError("not_found", "Requirement not found");
    }
    const revision =
      typeof proposal.payload.requirementRevision === "number"
        ? proposal.payload.requirementRevision
        : null;
    if (revision === null || revision !== requirement.revision) {
      throw new AppError(
        "invalid_state",
        "The requirement changed; dismiss this proposal or ask for a new one",
      );
    }
    const qualification = await setQualification(actor, requirementId, productId, {
      status,
      note: optionalPayloadText(proposal.payload.note),
    });
    if (!qualification) throw new AppError("not_found", "Qualification not found");
    acceptedEntityType = "qualification";
    acceptedEntityId = qualification.id;
    productName = (await getProductInProject(db, proposal.projectId, productId))?.name ?? null;
  } else {
    const title = requiredPayloadText(proposal.payload.title, "Finding title is required");
    const source = proposal.sourceId ? await getSource(db, proposal.sourceId) : null;
    if (!source) throw new AppError("validation", "A source URL is required for a finding");
    const review = await addReview(actor, proposal.projectId, {
      productId: proposal.productId,
      title,
      summary: optionalPayloadText(proposal.payload.summary),
      observations: optionalPayloadText(proposal.payload.observations),
      limitations: optionalPayloadText(proposal.payload.limitations),
      source: {
        url: source.url,
        title: source.title,
        publisher: source.publisher,
        retrievedAt: source.retrievedAt ? source.retrievedAt.toISOString() : null,
        note: source.note,
      },
    });
    acceptedEntityType = "review";
    acceptedEntityId = review.id;
    productName = proposal.productId
      ? (await getProductInProject(db, proposal.projectId, proposal.productId))?.name ?? null
      : null;
  }

  return db.transaction(async (tx) => {
    const reviewed = await reviewProposalModule(tx, proposalId, {
      status: "accepted",
      reviewedBy: actor.id,
      reviewNote: input.reviewNote,
      acceptedEntityType,
      acceptedEntityId,
    });
    await recordAuditEvent(tx, {
      eventType: "proposal.accepted",
      scopeType: productName ? "product" : "project",
      projectId: proposal.projectId,
      productId: proposal.productId,
      targetType: "proposal",
      targetId: proposalId,
      actor: actorRef(actor),
      previousValues: { status: "pending", kind: proposal.kind, title: proposal.title },
      newValues: {
        status: "accepted",
        acceptedEntityType,
        acceptedEntityId,
        productName,
      },
      reason: input.reviewNote ?? null,
    });
    return reviewed;
  });
}

export async function dismissProposal(
  actor: ApplicationActor,
  proposalId: string,
  input: { reviewNote?: string | null } = {},
): Promise<ProposalDto> {
  const proposal = await getProposal(db, proposalId);
  if (!proposal) throw new AppError("not_found", "Proposal not found");
  await requireProjectPermission(db, actor, proposal.projectId, "research.review");
  if (proposal.status !== "pending") throw new AppError("invalid_state", "Proposal is already resolved");
  return db.transaction(async (tx) => {
    const reviewed = await reviewProposalModule(tx, proposalId, {
      status: "dismissed",
      reviewedBy: actor.id,
      reviewNote: input.reviewNote,
    });
    await recordAuditEvent(tx, {
      eventType: "proposal.dismissed",
      scopeType: "project",
      projectId: proposal.projectId,
      productId: proposal.productId,
      targetType: "proposal",
      targetId: proposalId,
      actor: actorRef(actor),
      previousValues: { status: "pending", kind: proposal.kind, title: proposal.title },
      newValues: { status: "dismissed" },
      reason: input.reviewNote ?? null,
    });
    return reviewed;
  });
}
