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

export type Moscow = "must" | "should" | "could" | "wont";

export const MOSCOW_LABELS: Record<Moscow, string> = {
  must: "Must",
  should: "Should",
  could: "Could",
  wont: "Won't",
};

export const MOSCOW_ORDER: Moscow[] = ["must", "should", "could", "wont"];

export type QualificationStatus = "met" | "partial" | "not_met" | "unknown";

export const QUALIFICATION_STATUS_LABELS: Record<QualificationStatus, string> = {
  met: "Met",
  partial: "Partial",
  not_met: "Not met",
  unknown: "Unknown",
};

export const PERMISSION_LABELS: Record<string, string> = {
  "project.read": "Read project",
  "project.edit": "Edit project",
  "project.priority": "Change priority",
  "project.workflow": "Change workflow",
  "project.archive": "Archive project",
  "project.access": "Share project",
  "product.read": "Read products",
  "product.manage": "Add/edit products",
  "product.select": "Select/reject products",
  "requirement.read": "Read requirements",
  "requirement.write": "Edit requirements",
  "qualification.write": "Qualify products",
  "research.contribute": "Add research/facts/reviews",
  "research.review": "Review research",
  "offer.read": "Read offers",
  "offer.manage": "Manage offers",
  "offer.monitor": "Monitor offers",
  "purchase.record": "Record purchases",
  "purchase.correct": "Correct purchases",
  "wishlist.manage": "Manage wishlist",
  "activity.read": "Read activity",
  "activity.comment": "Comment",
};
