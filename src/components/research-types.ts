import type { Moscow, ProductStatus, QualificationStatus } from "./labels";

export interface ResearchQualification {
  id: string;
  projectId: string;
  requirementId: string;
  productId: string;
  status: QualificationStatus;
  note: string | null;
  requirementRevision: number;
  assessedBy: string;
  assessedAt: Date;
  updatedAt: Date;
  stale: boolean;
  conflict: boolean;
  unresolved: boolean;
}

export interface ResearchRequirement {
  id: string;
  projectId: string;
  text: string;
  expectedValue: string | null;
  moscow: Moscow;
  position: number;
  revision: number;
  archivedAt: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  qualifications: ResearchQualification[];
}

export interface ResearchProduct {
  id: string;
  name: string;
  status: ProductStatus;
}
