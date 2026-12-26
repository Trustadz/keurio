import type { ProductStatus, WorkflowStage } from "./labels";

export interface ProjectCardData {
  id: string;
  title: string;
  workflow: WorkflowStage;
  productName: string | null;
  productStatus: ProductStatus | null;
  imageUrl: string | null;
  projectImageUrl: string | null;
  targetPrice: string | null;
  budget: string | null;
  blockerNote: string | null;
  wishlist: boolean;
  workflowChangedAt: string;
  archived: boolean;
  canEdit: boolean;
  canMoveWorkflow: boolean;
  canReorder: boolean;
  canArchive: boolean;
}
