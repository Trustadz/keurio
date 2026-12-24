export type WorkflowStage =
  | "inbox"
  | "backlog"
  | "researching"
  | "decided"
  | "ready"
  | "purchased";

export const WORKFLOW_ORDER: WorkflowStage[] = [
  "inbox",
  "backlog",
  "researching",
  "decided",
  "ready",
  "purchased",
];

export const WORKFLOW_LABELS: Record<WorkflowStage, string> = {
  inbox: "Inbox",
  backlog: "Backlog",
  researching: "Researching",
  decided: "Decided",
  ready: "Ready to buy",
  purchased: "Purchased",
};

export type ProductStatus = "candidate" | "shortlisted" | "selected" | "rejected";

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  candidate: "Candidate",
  shortlisted: "Shortlisted",
  selected: "Selected",
  rejected: "Rejected",
};

export type WishlistPreference = "exact" | "alternatives" | "still_deciding";

export const WISHLIST_PREFERENCE_LABELS: Record<WishlistPreference, string> = {
  exact: "Exact product",
  alternatives: "Alternatives acceptable",
  still_deciding: "Still deciding",
};

export type ProjectRole =
  | "owner"
  | "contributor"
  | "researcher"
  | "price_monitor"
  | "purchase_manager"
  | "viewer";

export const PROJECT_ROLE_LABELS: Record<ProjectRole, string> = {
  owner: "Owner",
  contributor: "Contributor",
  researcher: "Researcher",
  price_monitor: "Price Monitor",
  purchase_manager: "Purchase Manager",
  viewer: "Viewer",
};

export type PurchaseStatus = "active" | "corrected" | "voided";

export const PURCHASE_STATUS_LABELS: Record<PurchaseStatus, string> = {
  active: "Active",
  corrected: "Corrected",
  voided: "Voided",
};
