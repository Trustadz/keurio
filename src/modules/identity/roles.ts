export const APP_ROLES = ["user", "admin"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const PROJECT_ROLES = [
  "owner",
  "contributor",
  "researcher",
  "price_monitor",
  "purchase_manager",
  "viewer",
] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];

export const PERMISSIONS = [
  "project.read",
  "project.edit",
  "project.priority",
  "project.workflow",
  "project.archive",
  "project.access",
  "product.read",
  "product.manage",
  "product.select",
  "requirement.read",
  "requirement.write",
  "qualification.write",
  "research.contribute",
  "research.review",
  "offer.read",
  "offer.manage",
  "offer.monitor",
  "purchase.record",
  "purchase.correct",
  "wishlist.manage",
  "activity.read",
  "activity.comment",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const PROJECT_ROLE_LABELS: Record<ProjectRole, string> = {
  owner: "Owner",
  contributor: "Contributor",
  researcher: "Researcher",
  price_monitor: "Price Monitor",
  purchase_manager: "Purchase Manager",
  viewer: "Viewer",
};

export const PROJECT_ROLE_DESCRIPTIONS: Record<ProjectRole, string> = {
  owner: "Full project control, including sharing and workflow.",
  contributor: "Can edit research, products, requirements and project details.",
  researcher: "Can add research and requirements, but cannot make decisions or select products.",
  price_monitor: "Can manage offers and monitoring, but cannot make purchase or selection decisions.",
  purchase_manager: "Can see intended products and register or correct purchases.",
  viewer: "Read-only access to the project.",
};

export const DEFAULT_ROLE_PERMISSIONS: Record<ProjectRole, readonly Permission[]> = {
  owner: PERMISSIONS,
  contributor: [
    "project.read",
    "project.edit",
    "project.priority",
    "project.workflow",
    "project.archive",
    "product.read",
    "product.manage",
    "product.select",
    "requirement.read",
    "requirement.write",
    "qualification.write",
    "research.contribute",
    "research.review",
    "offer.read",
    "offer.manage",
    "wishlist.manage",
    "activity.read",
    "activity.comment",
  ],
  researcher: [
    "project.read",
    "product.read",
    "product.manage",
    "requirement.read",
    "requirement.write",
    "qualification.write",
    "research.contribute",
    "research.review",
    "activity.read",
    "activity.comment",
  ],
  price_monitor: [
    "project.read",
    "product.read",
    "offer.read",
    "offer.manage",
    "offer.monitor",
    "activity.read",
    "activity.comment",
  ],
  purchase_manager: [
    "project.read",
    "product.read",
    "offer.read",
    "purchase.record",
    "purchase.correct",
    "wishlist.manage",
    "activity.read",
    "activity.comment",
  ],
  viewer: ["project.read", "product.read", "requirement.read", "offer.read", "activity.read"],
};

export function permissionsForRole(role: ProjectRole): readonly Permission[] {
  return DEFAULT_ROLE_PERMISSIONS[role];
}

export function hasPermission(role: ProjectRole, permission: Permission): boolean {
  return DEFAULT_ROLE_PERMISSIONS[role].includes(permission);
}

export function isProjectRole(value: string): value is ProjectRole {
  return (PROJECT_ROLES as readonly string[]).includes(value);
}

export function isAppRole(value: string): value is AppRole {
  return (APP_ROLES as readonly string[]).includes(value);
}

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}
