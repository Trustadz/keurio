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
  createRequirement as createRequirementModule,
  getQualification,
  getRequirement,
  listQualificationsForProject,
  listRequirements as listRequirementRows,
  moveRequirement as moveRequirementModule,
  setQualification as setQualificationModule,
  updateRequirement as updateRequirementModule,
  type Moscow,
  type QualificationDto,
  type QualificationStatus,
  type RequirementDto,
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
  const [requirements, products, qualifications] = await Promise.all([
    listRequirementRows(db, projectId),
    listProductsForProject(db, projectId),
    listQualificationsForProject(db, projectId),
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
    permissions: permissionsFor(role),
    requirements: requirements.map((requirement) => ({
      ...requirement,
      qualifications: (byRequirement.get(requirement.id) ?? []).map((qualification) => ({
        ...qualification,
        ...researchFlags(requirement, qualification),
      })),
    })),
    products,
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
