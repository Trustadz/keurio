import {
  PRODUCT_STATUS_LABELS,
  PROJECT_ROLE_LABELS,
  WISHLIST_PREFERENCE_LABELS,
  WORKFLOW_LABELS,
  type ProductStatus,
  type ProjectRole,
  type WishlistPreference,
  type WorkflowStage,
} from "./labels";
import type { ActivityEventView } from "./activity-types";

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function workflow(value: unknown): string | null {
  return typeof value === "string" && value in WORKFLOW_LABELS
    ? WORKFLOW_LABELS[value as WorkflowStage]
    : null;
}

function status(value: unknown): string | null {
  return typeof value === "string" && value in PRODUCT_STATUS_LABELS
    ? PRODUCT_STATUS_LABELS[value as ProductStatus]
    : null;
}

function role(value: unknown): string | null {
  return typeof value === "string" && value in PROJECT_ROLE_LABELS
    ? PROJECT_ROLE_LABELS[value as ProjectRole]
    : null;
}

function preference(value: unknown): string | null {
  return typeof value === "string" && value in WISHLIST_PREFERENCE_LABELS
    ? WISHLIST_PREFERENCE_LABELS[value as WishlistPreference]
    : null;
}

export function describeEvent(event: ActivityEventView): { title: string; detail: string | null } {
  const previous = record(event.previousValues);
  const next = record(event.newValues);
  const productName = event.productName ?? text(next.productName) ?? text(previous.productName);
  const targetName = text(next.targetName) ?? text(previous.targetName);

  switch (event.eventType) {
    case "project.created":
      return { title: "Created the project", detail: text(next.title) };
    case "project.updated":
      return { title: "Updated project details", detail: null };
    case "project.workflow_changed":
      return {
        title: `Changed stage${workflow(previous.workflow) ? ` from ${workflow(previous.workflow)}` : ""}${
          workflow(next.workflow) ? ` to ${workflow(next.workflow)}` : ""
        }`,
        detail: null,
      };
    case "project.completed":
      return { title: "Marked the project as purchased", detail: null };
    case "project.reordered":
      return {
        title: "Changed priority order",
        detail:
          text(next.position) === "before"
            ? "Moved before another project"
            : "Moved after another project",
      };
    case "project.archived":
      return { title: "Archived the project", detail: null };
    case "project.unarchived":
      return { title: "Restored the project", detail: null };
    case "project.wishlist_added":
      return { title: "Added the project to the wishlist", detail: preference(next.preference) };
    case "project.wishlist_updated":
      return {
        title: "Changed the wishlist preference",
        detail:
          preference(previous.preference) && preference(next.preference)
            ? `${preference(previous.preference)} → ${preference(next.preference)}`
            : preference(next.preference),
      };
    case "project.wishlist_removed":
      return { title: "Removed the project from the wishlist", detail: null };
    case "access.granted":
      return {
        title: targetName ? `Shared the project with ${targetName}` : "Shared the project",
        detail: role(next.role) ? `Role: ${role(next.role)}` : null,
      };
    case "access.changed":
      return {
        title: targetName ? `Changed access for ${targetName}` : "Changed project access",
        detail: role(next.role) ? `Role: ${role(next.role)}` : null,
      };
    case "access.revoked":
      return {
        title: targetName ? `Removed access for ${targetName}` : "Removed project access",
        detail: null,
      };
    case "product.created":
      return { title: "Added a product", detail: productName };
    case "product.updated":
      return { title: "Updated product details", detail: productName };
    case "product.status_changed":
      return {
        title: "Changed product status",
        detail: [productName, status(previous.status), status(next.status)]
          .filter(Boolean)
          .join(" · "),
      };
    case "purchase.recorded":
      return {
        title: "Recorded a purchase",
        detail: [productName, typeof next.quantity === "number" ? `Quantity ${next.quantity}` : null]
          .filter(Boolean)
          .join(" · "),
      };
    case "purchase.corrected":
      return { title: "Corrected a purchase record", detail: productName };
    case "purchase.voided":
      return { title: "Voided a purchase record", detail: productName };
    default:
      return { title: event.eventType.replaceAll(".", " "), detail: null };
  }
}
