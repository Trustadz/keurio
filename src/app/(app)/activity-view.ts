import type { ActivityItem } from "@/modules/activity/public";
import type { ActivityViewItem } from "@/components/activity-types";

function valueAsRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

export function toActivityViews(
  items: ActivityItem[],
  maps: {
    projectTitles?: Map<string, string>;
    productNames?: Map<string, string>;
  } = {},
): ActivityViewItem[] {
  return items.map((item) => {
    if (item.kind === "event" && item.event) {
      const event = item.event;
      const projectId = event.projectId;
      const productId = event.productId;
      const fromValues =
        valueAsRecord(event.newValues).productName ??
        valueAsRecord(event.previousValues).productName;
      return {
        id: event.id,
        kind: "event",
        at: event.occurredAt.toISOString(),
        eventType: event.eventType,
        actorId: event.actorId,
        actorName: event.actorName,
        actorKind: event.actorKind,
        initiatorName: event.initiatorName,
        projectId,
        projectTitle: projectId ? (maps.projectTitles?.get(projectId) ?? null) : null,
        productId,
        productName: productId
          ? (maps.productNames?.get(productId) ?? (typeof fromValues === "string" ? fromValues : null))
          : null,
        reason: event.reason,
        previousValues: event.previousValues,
        newValues: event.newValues,
      };
    }

    const comment = item.comment;
    if (!comment) {
      return {
        id: item.id,
        kind: "comment",
        at: item.at.toISOString(),
        projectId: "",
        projectTitle: null,
        productId: null,
        authorId: "",
        authorName: "Unknown",
        authorKind: "system",
        body: "",
        createdAt: item.at.toISOString(),
        updatedAt: item.at.toISOString(),
        editedAt: null,
      };
    }

    return {
      id: comment.id,
      kind: "comment",
      at: comment.createdAt.toISOString(),
      projectId: comment.projectId,
      projectTitle: maps.projectTitles?.get(comment.projectId) ?? null,
      productId: comment.productId,
      authorId: comment.authorId,
      authorName: comment.authorName,
      authorKind: comment.authorKind,
      body: comment.body,
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
      editedAt: comment.editedAt ? comment.editedAt.toISOString() : null,
    };
  });
}
