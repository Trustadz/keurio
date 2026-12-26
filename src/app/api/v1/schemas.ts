import { z } from "zod";
import { APP_ROLES, PROJECT_ROLES } from "@/modules/identity/public";
import { PRODUCT_STATUSES } from "@/modules/products/public";
import { PROJECT_WORKFLOWS } from "@/modules/projects/public";
import { WISHLIST_PREFERENCES } from "@/modules/purchases/public";
import {
  MOSCOW_VALUES,
  PROPOSAL_KINDS,
  QUALIFICATION_STATUSES,
} from "@/modules/research/public";

const optionalText = z.string().nullable().optional();
const optionalMoney = z.string().nullable().optional();

export const projectCaptureSchema = z.object({
  title: z.string().min(1),
  description: optionalText,
  budgetAmount: optionalMoney,
  budgetCurrency: optionalMoney,
  blockerNote: optionalText,
  shoppingIntent: optionalText,
});

export const productCaptureSchema = z.object({
  projectTitle: optionalText,
  productName: optionalText,
  sourceUrl: optionalText,
  targetAmount: optionalMoney,
  targetCurrency: optionalMoney,
});

export const agentCreateSchema = z.object({
  name: z.string().min(1),
  tokenName: z.string().min(1),
  scopes: z.array(z.string().min(1)).min(1),
});

export const projectUpdateSchema = z.object({
  title: z.string().optional(),
  description: optionalText,
  imageAssetId: optionalText,
  budgetAmount: optionalMoney,
  budgetCurrency: optionalMoney,
  blockerNote: optionalText,
  shoppingIntent: optionalText,
  reason: optionalText,
});

export const projectWorkflowSchema = z.object({
  workflow: z.enum(PROJECT_WORKFLOWS),
  reason: optionalText,
});

export const projectCompleteSchema = z.object({
  reason: optionalText,
});

export const projectArchiveSchema = z.object({
  archived: z.boolean(),
  reason: optionalText,
});

export const projectReorderSchema = z.object({
  targetProjectId: z.string().min(1),
  position: z.enum(["before", "after"]),
});

export const projectGrantSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(PROJECT_ROLES),
  reason: optionalText,
});

export const projectRevokeSchema = z.object({
  reason: optionalText,
});

export const productCreateSchema = z.object({
  name: z.string().min(1),
  brand: optionalText,
  model: optionalText,
  variant: optionalText,
  description: optionalText,
  sourceUrl: optionalText,
  imageUrl: optionalText,
  imageAssetId: optionalText,
  targetAmount: optionalMoney,
  targetCurrency: optionalMoney,
});

export const requirementCreateSchema = z.object({
  text: z.string().min(1),
  expectedValue: optionalText,
  moscow: z.enum(MOSCOW_VALUES),
  reason: optionalText,
});

export const requirementUpdateSchema = z.object({
  text: z.string().optional(),
  expectedValue: optionalText,
  moscow: z.enum(MOSCOW_VALUES).optional(),
  reason: optionalText,
});

export const requirementMoveSchema = z.object({
  direction: z.enum(["up", "down"]),
});

export const qualificationSetSchema = z.object({
  status: z.enum(QUALIFICATION_STATUSES).nullable(),
  note: optionalText,
  reason: optionalText,
});

const specSourceSchema = z
  .object({
    url: z.string().min(1),
    title: optionalText,
    publisher: optionalText,
    retrievedAt: optionalText,
    note: optionalText,
  })
  .nullable()
  .optional();

export const specificationCreateSchema = z.object({
  productId: z.string().min(1),
  label: z.string().min(1),
  value: z.string().min(1),
  unit: optionalText,
  note: optionalText,
  source: specSourceSchema,
  reason: optionalText,
});

export const specificationUpdateSchema = z.object({
  label: z.string().min(1).optional(),
  value: z.string().min(1).optional(),
  unit: optionalText,
  note: optionalText,
  source: specSourceSchema,
  reason: optionalText,
});

export const specFieldLinkSchema = z.object({
  fieldIds: z.array(z.string().min(1)).min(2),
  label: z.string().min(1),
  reason: optionalText,
});

const reviewSourceSchema = z.object({
  url: z.string().min(1),
  title: optionalText,
  publisher: optionalText,
  retrievedAt: optionalText,
  note: optionalText,
});

export const reviewCreateSchema = z.object({
  productId: optionalText,
  title: z.string().min(1),
  summary: optionalText,
  observations: optionalText,
  limitations: optionalText,
  source: reviewSourceSchema,
  reason: optionalText,
});

export const reviewUpdateSchema = z.object({
  title: z.string().min(1).optional(),
  summary: optionalText,
  observations: optionalText,
  limitations: optionalText,
  source: reviewSourceSchema.nullable().optional(),
  reason: optionalText,
});

export const roleUpdateSchema = z.object({
  permissions: z.array(z.string().min(1)),
});

export const proposalCreateSchema = z.object({
  kind: z.enum(PROPOSAL_KINDS),
  productId: optionalText,
  title: z.string().min(1),
  rationale: optionalText,
  payload: z.record(z.string(), z.unknown()),
  source: reviewSourceSchema.nullable().optional(),
  reason: optionalText,
});

export const proposalReviewSchema = z.object({
  reviewNote: optionalText,
});

export const specEquivalenceRenameSchema = z.object({
  label: z.string().min(1),
  reason: optionalText,
});

export const productUpdateSchema = z.object({
  name: z.string().optional(),
  brand: optionalText,
  model: optionalText,
  variant: optionalText,
  description: optionalText,
  sourceUrl: optionalText,
  imageUrl: optionalText,
  imageAssetId: optionalText,
  targetAmount: optionalMoney,
  targetCurrency: optionalMoney,
  reason: optionalText,
});

export const productStatusSchema = z.object({
  status: z.enum(PRODUCT_STATUSES),
  reason: optionalText,
});

export const purchaseCreateSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(100000),
  acquiredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: optionalMoney,
  currency: optionalMoney,
  retailer: optionalText,
  note: optionalText,
});

export const purchaseCorrectionSchema = z.object({
  quantity: z.number().int().min(1).max(100000),
  acquiredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: optionalMoney,
  currency: optionalMoney,
  retailer: optionalText,
  note: optionalText,
  reason: optionalText,
});

export const purchaseVoidSchema = z.object({
  reason: optionalText,
});

export const commentCreateSchema = z.object({
  productId: z.string().nullable().optional(),
  body: z.string().min(1),
});

export const commentEditSchema = z.object({
  body: z.string().min(1),
});

export const wishlistSchema = z.object({
  preference: z.enum(WISHLIST_PREFERENCES),
  notes: optionalText,
});

export const userCreateSchema = z.object({
  name: z.string().min(1),
  email: z.string().min(1),
  role: z.enum(APP_ROLES),
});

export const userPatchSchema = z.object({
  name: z.string().optional(),
  email: z.string().optional(),
  role: z.enum(APP_ROLES).optional(),
  disabled: z.boolean().optional(),
  reason: optionalText,
});

export const userEnrollmentSchema = z.object({
  purpose: z.enum(["invite", "recovery"]).default("recovery"),
});

export const ownProfileSchema = z.object({
  name: z.string().min(1),
});

