import type { ProductStatus, WorkflowStage } from "./labels";

export interface ActivityEventView {
  id: string;
  kind: "event";
  at: string;
  eventType: string;
  actorId: string;
  actorName: string;
  actorKind: "human" | "agent" | "system";
  initiatorName: string | null;
  projectId: string | null;
  projectTitle: string | null;
  productId: string | null;
  productName: string | null;
  reason: string | null;
  previousValues: unknown;
  newValues: unknown;
}

export interface ActivityCommentView {
  id: string;
  kind: "comment";
  at: string;
  projectId: string;
  projectTitle: string | null;
  productId: string | null;
  authorId: string;
  authorName: string;
  authorKind: "human" | "agent" | "system";
  body: string;
  createdAt: string;
  updatedAt: string;
  editedAt: string | null;
}

export type ActivityViewItem = ActivityEventView | ActivityCommentView;

export interface ActivityEventValues {
  workflow?: WorkflowStage;
  status?: ProductStatus;
  productName?: string;
  targetName?: string;
  role?: string;
  name?: string;
  quantity?: number;
}
