import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { type DatabaseExecutor } from "@/platform/db";
import type { ActorRef } from "@/shared/actor";
import { AppError } from "@/shared/errors";
import { auditEvent, comment, commentRevision } from "./schema";

export type AuditScope = "project" | "product" | "user" | "system";

export interface AuditEventDto {
  id: string;
  eventType: string;
  scopeType: AuditScope;
  projectId: string | null;
  productId: string | null;
  targetType: string | null;
  targetId: string | null;
  actorId: string;
  actorKind: ActorRef["kind"];
  actorName: string;
  initiatorId: string | null;
  initiatorKind: ActorRef["kind"] | null;
  initiatorName: string | null;
  previousValues: unknown;
  newValues: unknown;
  reason: string | null;
  runId: string | null;
  occurredAt: Date;
}

export interface CommentDto {
  id: string;
  projectId: string;
  productId: string | null;
  authorId: string;
  authorKind: ActorRef["kind"];
  authorName: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
  editedAt: Date | null;
}

export interface CommentRevisionDto {
  id: string;
  commentId: string;
  body: string;
  editedBy: string;
  editedByName: string;
  createdAt: Date;
}

export interface ActivityItem {
  id: string;
  kind: "event" | "comment";
  at: Date;
  event?: AuditEventDto;
  comment?: CommentDto;
}

function toAuditDto(row: typeof auditEvent.$inferSelect): AuditEventDto {
  return {
    id: row.id,
    eventType: row.eventType,
    scopeType: row.scopeType,
    projectId: row.projectId,
    productId: row.productId,
    targetType: row.targetType,
    targetId: row.targetId,
    actorId: row.actorId,
    actorKind: row.actorKind,
    actorName: row.actorName,
    initiatorId: row.initiatorId,
    initiatorKind: row.initiatorKind,
    initiatorName: row.initiatorName,
    previousValues: row.previousValues,
    newValues: row.newValues,
    reason: row.reason,
    runId: row.runId,
    occurredAt: row.occurredAt,
  };
}

function toCommentDto(row: typeof comment.$inferSelect): CommentDto {
  return {
    id: row.id,
    projectId: row.projectId,
    productId: row.productId,
    authorId: row.authorId,
    authorKind: row.authorKind,
    authorName: row.authorName,
    body: row.body,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    editedAt: row.editedAt,
  };
}

export async function recordAuditEvent(
  executor: DatabaseExecutor,
  input: {
    eventType: string;
    scopeType: AuditScope;
    projectId?: string | null;
    productId?: string | null;
    targetType?: string | null;
    targetId?: string | null;
    actor: ActorRef;
    initiator?: ActorRef | null;
    previousValues?: unknown;
    newValues?: unknown;
    reason?: string | null;
    runId?: string | null;
  },
): Promise<AuditEventDto> {
  if (!input.eventType.trim()) throw new AppError("validation", "Audit event type is required");
  if (input.reason && input.reason.length > 20000) {
    throw new AppError("validation", "Reason is too long");
  }
  const id = randomUUID();
  await executor.insert(auditEvent).values({
    id,
    eventType: input.eventType,
    scopeType: input.scopeType,
    projectId: input.projectId ?? null,
    productId: input.productId ?? null,
    targetType: input.targetType ?? null,
    targetId: input.targetId ?? null,
    actorId: input.actor.id,
    actorKind: input.actor.kind,
    actorName: input.actor.displayName,
    initiatorId: input.initiator?.id ?? null,
    initiatorKind: input.initiator?.kind ?? null,
    initiatorName: input.initiator?.displayName ?? null,
    previousValues: input.previousValues ?? null,
    newValues: input.newValues ?? null,
    reason: input.reason?.trim() || null,
    runId: input.runId ?? null,
  });
  const [row] = await executor.select().from(auditEvent).where(eq(auditEvent.id, id)).limit(1);
  if (!row) throw new AppError("not_found", "Audit event was not saved");
  return toAuditDto(row);
}

export async function listAuditEventsForProjects(
  executor: DatabaseExecutor,
  projectIds: string[],
  limit = 100,
): Promise<AuditEventDto[]> {
  if (projectIds.length === 0) return [];
  const rows = await executor
    .select()
    .from(auditEvent)
    .where(inArray(auditEvent.projectId, projectIds))
    .orderBy(desc(auditEvent.occurredAt))
    .limit(limit);
  return rows.map(toAuditDto);
}

export async function createComment(
  executor: DatabaseExecutor,
  input: {
    projectId: string;
    productId?: string | null;
    author: ActorRef;
    body: string;
  },
): Promise<CommentDto> {
  const body = input.body.trim();
  if (!body) throw new AppError("validation", "Comment cannot be empty");
  if (body.length > 20000) throw new AppError("validation", "Comment is too long");
  const id = randomUUID();
  await executor.insert(comment).values({
    id,
    projectId: input.projectId,
    productId: input.productId ?? null,
    authorId: input.author.id,
    authorKind: input.author.kind,
    authorName: input.author.displayName,
    body,
  });
  const row = await getComment(executor, id);
  if (!row) throw new AppError("not_found", "Comment was not saved");
  return row;
}

export async function getComment(
  executor: DatabaseExecutor,
  commentId: string,
): Promise<CommentDto | null> {
  const [row] = await executor.select().from(comment).where(eq(comment.id, commentId)).limit(1);
  return row ? toCommentDto(row) : null;
}

export async function editComment(
  executor: DatabaseExecutor,
  input: {
    commentId: string;
    editor: ActorRef;
    body: string;
  },
): Promise<CommentDto> {
  const existing = await getComment(executor, input.commentId);
  if (!existing) throw new AppError("not_found", "Comment not found");
  if (existing.authorId !== input.editor.id) {
    throw new AppError("forbidden", "Only the author can edit this comment");
  }
  const body = input.body.trim();
  if (!body) throw new AppError("validation", "Comment cannot be empty");
  if (body.length > 20000) throw new AppError("validation", "Comment is too long");
  if (body === existing.body) return existing;

  await executor.insert(commentRevision).values({
    id: randomUUID(),
    commentId: existing.id,
    body: existing.body,
    editedBy: input.editor.id,
    editedByName: input.editor.displayName,
  });
  const [updated] = await executor
    .update(comment)
    .set({ body, editedAt: new Date() })
    .where(eq(comment.id, existing.id))
    .returning();
  if (!updated) throw new AppError("not_found", "Comment not found");
  return toCommentDto(updated);
}

export async function listCommentRevisions(
  executor: DatabaseExecutor,
  commentId: string,
): Promise<CommentRevisionDto[]> {
  return executor
    .select({
      id: commentRevision.id,
      commentId: commentRevision.commentId,
      body: commentRevision.body,
      editedBy: commentRevision.editedBy,
      editedByName: commentRevision.editedByName,
      createdAt: commentRevision.createdAt,
    })
    .from(commentRevision)
    .where(eq(commentRevision.commentId, commentId))
    .orderBy(asc(commentRevision.createdAt));
}

export async function listCommentsForProjects(
  executor: DatabaseExecutor,
  projectIds: string[],
  limit = 100,
): Promise<CommentDto[]> {
  if (projectIds.length === 0) return [];
  const rows = await executor
    .select()
    .from(comment)
    .where(inArray(comment.projectId, projectIds))
    .orderBy(desc(comment.createdAt))
    .limit(limit);
  return rows.map(toCommentDto);
}

export async function listCommentsForProject(
  executor: DatabaseExecutor,
  projectId: string,
  productId?: string,
): Promise<CommentDto[]> {
  const rows = await executor
    .select()
    .from(comment)
    .where(
      productId
        ? and(eq(comment.projectId, projectId), eq(comment.productId, productId))
        : eq(comment.projectId, projectId),
    )
    .orderBy(asc(comment.createdAt));
  return rows.map(toCommentDto);
}

export async function listActivityForProjects(
  executor: DatabaseExecutor,
  projectIds: string[],
  limit = 100,
): Promise<ActivityItem[]> {
  if (projectIds.length === 0) return [];
  const events = await listAuditEventsForProjects(executor, projectIds, limit);
  const comments = await listCommentsForProjects(executor, projectIds, limit);
  const items: ActivityItem[] = [
    ...events.map((event) => ({ id: event.id, kind: "event" as const, at: event.occurredAt, event })),
    ...comments.map((item) => ({ id: item.id, kind: "comment" as const, at: item.createdAt, comment: item })),
  ];
  items.sort((left, right) => right.at.getTime() - left.at.getTime());
  return items.slice(0, limit);
}

export async function listActivityForProduct(
  executor: DatabaseExecutor,
  projectId: string,
  productId: string,
  limit = 100,
): Promise<ActivityItem[]> {
  const eventRows = await executor
    .select()
    .from(auditEvent)
    .where(and(eq(auditEvent.projectId, projectId), eq(auditEvent.productId, productId)))
    .orderBy(desc(auditEvent.occurredAt))
    .limit(limit);
  const commentRows = await executor
    .select()
    .from(comment)
    .where(and(eq(comment.projectId, projectId), eq(comment.productId, productId)))
    .orderBy(desc(comment.createdAt))
    .limit(limit);
  const items: ActivityItem[] = [
    ...eventRows.map((event) => ({
      id: event.id,
      kind: "event" as const,
      at: event.occurredAt,
      event: toAuditDto(event),
    })),
    ...commentRows.map((row) => ({
      id: row.id,
      kind: "comment" as const,
      at: row.createdAt,
      comment: toCommentDto(row),
    })),
  ];
  items.sort((left, right) => right.at.getTime() - left.at.getTime());
  return items.slice(0, limit);
}
