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

export interface ResearchSource {
  id: string;
  projectId: string;
  productId: string | null;
  url: string;
  title: string | null;
  publisher: string | null;
  retrievedAt: Date | null;
  note: string | null;
  createdBy: string;
  createdAt: Date;
}

export interface ResearchSpecField {
  id: string;
  projectId: string;
  label: string;
  equivalenceId: string | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ResearchSpecEquivalence {
  id: string;
  projectId: string;
  label: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ResearchSpecification {
  id: string;
  projectId: string;
  productId: string;
  fieldId: string;
  value: string;
  unit: string | null;
  note: string | null;
  sourceId: string | null;
  archivedAt: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ResearchReview {
  id: string;
  projectId: string;
  productId: string | null;
  sourceId: string;
  title: string;
  summary: string | null;
  observations: string | null;
  limitations: string | null;
  archivedAt: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}
