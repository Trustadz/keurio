import { readFile } from "node:fs/promises";
import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db, closeDb } from "@/platform/db";
import { actorFromUser, systemActor, type ApplicationActor } from "@/application/actor";
import {
  bootstrapFirstAdmin,
  clearUserPasskeys,
  issueEnrollment,
  setUserDisabled,
  setUserRole,
  createUser,
} from "@/application/identity";
import type { UserDto } from "@/modules/identity/public";
import {
  addComment,
  archiveProject,
  captureProduct,
  captureProject,
  changeProjectWorkflow,
  completeProject,
  editComment,
  getActivityFeed,
  getCommentRevisions,
  getProjectDetail,
  listProjects,
  reorderProject,
  grantProjectAccess,
  revokeProjectAccess,
  updateProjectDetails,
} from "@/application/projects";
import {
  addProduct,
  changeProductStatus,
  getProductDetail,
} from "@/application/products";
import {
  correctPurchase,
  recordPurchase,
  voidPurchase,
} from "@/application/purchases";
import {
  listWishlist,
  removeWishlist,
  setWishlist,
} from "@/application/wishlist";
import { authenticateAgentToken, findValidEnrollmentToken } from "@/modules/identity/public";
import { createAgent, listAgents, revokeAgentToken } from "@/application/agents";
import { listRoles, updateRolePermissions } from "@/application/roles";
import { actorFromAgent } from "@/application/actor";
import { getProjectImage, getProductImage, uploadImage } from "@/application/media";
import {
  acceptProposal,
  addRequirement,
  addReview,
  addSpecification,
  archiveRequirement,
  archiveReview,
  archiveSpecification,
  changeRequirement,
  changeReview,
  changeSpecification,
  dismissProposal,
  getResearchDetail,
  linkSpecFields,
  moveRequirement,
  setQualification,
  submitProposal,
  unlinkSpecField,
} from "@/application/research";
import { runMigrations } from "@/entrypoints/cli/migrate";

let userCounter = 0;

async function resetDatabase(): Promise<void> {
  await db.execute(
    sql.raw(
      `DROP SCHEMA IF EXISTS "identity", "projects", "products", "purchases", "activity", "media", "research", "platform" CASCADE`,
    ),
  );
  await runMigrations();
}

async function human(role: "user" | "admin" = "user"): Promise<{
  user: UserDto;
  actor: ApplicationActor;
}> {
  userCounter += 1;
  const user = await createUser(systemActor(), {
    name: `Test user ${userCounter}`,
    email: `test-${userCounter}@example.com`,
    role,
  });
  return { user, actor: actorFromUser(user) };
}

async function projectWithProduct(owner: ApplicationActor) {
  const project = await captureProject(owner, { title: "Television" });
  const product = await addProduct(owner, {
    projectId: project.id,
    name: "TV model",
  });
  await changeProductStatus(owner, project.id, product.id, "selected");
  return { project, product };
}

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await closeDb();
});

describe("project access and visibility", () => {
  it("keeps projects private and does not give app admins implicit access", async () => {
    const owner = await human();
    const stranger = await human();
    const admin = await human("admin");

    const project = await captureProject(owner.actor, { title: "Shared television" });
    const captured = await captureProduct(owner.actor, {
      productName: "Product",
      sourceUrl: "https://example.com/tv",
    });
    const productDetail = await getProductDetail(
      owner.actor,
      captured.projectId,
      captured.productId,
    );
    expect(productDetail.product.sourceUrl).toBe("https://example.com/tv");
    expect((await listProjects(owner.actor)).map((entry) => entry.project.id)).toEqual([
      project.id,
      captured.projectId,
    ]);
    expect(await listProjects(stranger.actor)).toHaveLength(0);
    await expect(getProjectDetail(stranger.actor, project.id)).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(getProjectDetail(admin.actor, project.id)).rejects.toMatchObject({
      code: "not_found",
    });

    await grantProjectAccess(owner.actor, project.id, stranger.user.id, "viewer");
    const detail = await getProjectDetail(stranger.actor, project.id);
    expect(detail.role).toBe("viewer");
    expect(detail.permissions["purchase.record"]).toBe(false);

    await revokeProjectAccess(owner.actor, project.id, stranger.user.id);
    await expect(getProjectDetail(stranger.actor, project.id)).rejects.toMatchObject({
      code: "not_found",
    });

    // The last owner cannot remove their own ownership through the access endpoint.
    await expect(grantProjectAccess(owner.actor, project.id, owner.user.id, "viewer")).rejects.toMatchObject({
      code: "invalid_state",
    });
  });
});

describe("workflow, priority and product decisions stay independent", () => {
  it("reorders one shared project without changing status, hidden order or product facts", async () => {
    const owner = await human();
    const viewer = await human();
    const p1 = await captureProject(owner.actor, { title: "P1" });
    const p2 = await captureProject(owner.actor, { title: "P2" });
    const p3 = await captureProject(owner.actor, { title: "P3" });
    const p4 = await captureProject(owner.actor, { title: "P4" });
    const product = await addProduct(owner.actor, { projectId: p1.id, name: "Product" });

    await grantProjectAccess(owner.actor, p1.id, viewer.user.id, "contributor");
    await grantProjectAccess(owner.actor, p4.id, viewer.user.id, "contributor");
    await grantProjectAccess(owner.actor, p3.id, viewer.user.id, "viewer");

    expect(await listProjects(viewer.actor)).toHaveLength(3);

    await reorderProject(viewer.actor, p4.id, p1.id, "before");
    expect((await listProjects(owner.actor)).map((entry) => entry.project.id)).toEqual([
      p4.id,
      p1.id,
      p2.id,
      p3.id,
    ]);

    await changeProjectWorkflow(viewer.actor, p1.id, "decided");
    expect((await listProjects(owner.actor)).map((entry) => entry.project.id)).toEqual([
      p4.id,
      p1.id,
      p2.id,
      p3.id,
    ]);

    await changeProductStatus(owner.actor, p1.id, product.id, "rejected");
    const detail = await getProjectDetail(owner.actor, p1.id);
    expect(detail.project.workflow).toBe("decided");
    expect(detail.products[0]?.status).toBe("rejected");

    await expect(reorderProject(viewer.actor, p2.id, p1.id, "before")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("records a purchase without completing the project, then requires an explicit completion", async () => {
    const owner = await human();
    const { project, product } = await projectWithProduct(owner.actor);

    await recordPurchase(owner.actor, {
      projectId: project.id,
      productId: product.id,
      quantity: 2,
      acquiredOn: "2026-12-24",
      amount: "99.50",
      currency: "EUR",
      retailer: "Local shop",
    });

    const afterPurchase = await getProjectDetail(owner.actor, project.id);
    expect(afterPurchase.project.workflow).not.toBe("purchased");
    expect(afterPurchase.products[0]?.status).toBe("selected");
    expect(afterPurchase.purchases).toHaveLength(1);

    await completeProject(owner.actor, project.id);
    const afterCompletion = await getProjectDetail(owner.actor, project.id);
    expect(afterCompletion.project.workflow).toBe("purchased");
    expect(afterCompletion.purchases).toHaveLength(1);
  });
});

describe("purchases, wishlist and history", () => {
  it("corrects and voids purchases while retaining the record history", async () => {
    const owner = await human();
    const { project, product } = await projectWithProduct(owner.actor);
    const original = await recordPurchase(owner.actor, {
      projectId: project.id,
      productId: product.id,
      quantity: 1,
      acquiredOn: "2026-12-20",
      amount: "100.00",
      currency: "EUR",
    });

    const corrected = await correctPurchase(owner.actor, original.id, {
      quantity: 1,
      acquiredOn: "2026-12-24",
      amount: "90.00",
      currency: "EUR",
      retailer: "Second shop",
      reason: "Wrong price entered",
    });
    expect(corrected.id).not.toBe(original.id);
    expect(corrected.supersedesId).toBe(original.id);
    expect(corrected.amount).toEqual({ amountMinor: 9000, currency: "EUR" });

    const afterCorrection = await getProjectDetail(owner.actor, project.id);
    expect(afterCorrection.purchases.map((purchase) => purchase.status).sort()).toEqual([
      "active",
      "corrected",
    ]);

    await voidPurchase(owner.actor, corrected.id, "Returned it");
    const afterVoid = await getProjectDetail(owner.actor, project.id);
    expect(afterVoid.purchases.find((purchase) => purchase.id === corrected.id)?.status).toBe(
      "voided",
    );
    expect(afterVoid.purchases.find((purchase) => purchase.id === original.id)?.status).toBe(
      "corrected",
    );
  });

  it("keeps wishlist membership independent of project status and priority", async () => {
    const owner = await human();
    const { project } = await projectWithProduct(owner.actor);

    await setWishlist(owner.actor, project.id, {
      preference: "exact",
      notes: "The blue one",
    });
    await changeProjectWorkflow(owner.actor, project.id, "decided");
    await completeProject(owner.actor, project.id);

    const entry = (await listWishlist(owner.actor)).find(
      (item) => item.project.id === project.id,
    );
    expect(entry?.intent.preference).toBe("exact");
    expect(entry?.project.workflow).toBe("purchased");

    await removeWishlist(owner.actor, project.id);
    expect(await listWishlist(owner.actor)).toHaveLength(0);
  });
});

describe("comments, activity and account administration", () => {
  it("keeps comment revisions and activity history", async () => {
    const owner = await human();
    const project = await captureProject(owner.actor, { title: "Paint" });
    const comment = await addComment(owner.actor, {
      projectId: project.id,
      body: "First *version*",
    });
    const edited = await editComment(owner.actor, comment.id, "Second **version**");
    expect(edited.body).toBe("Second **version**");
    expect(edited.editedAt).not.toBeNull();

    const revisions = await getCommentRevisions(owner.actor, comment.id);
    expect(revisions).toHaveLength(1);
    expect(revisions[0]?.body).toBe("First *version*");

    const activity = await getActivityFeed(owner.actor);
    expect(activity.some((item) => item.kind === "comment")).toBe(true);

    const stranger = await human();
    await expect(editComment(stranger.actor, comment.id, "No access")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("protects the last admin and keeps enrollment links single-use", async () => {
    const admin = await human("admin");
    const second = await human("admin");

    await expect(setUserRole(systemActor(), admin.user.id, "user")).resolves.toMatchObject({
      role: "user",
    });
    // There is still one enabled admin, so demoting the second admin would leave none.
    await expect(setUserRole(systemActor(), second.user.id, "user")).rejects.toMatchObject({
      code: "invalid_state",
    });
    await expect(setUserDisabled(systemActor(), second.user.id, true)).rejects.toMatchObject({
      code: "invalid_state",
    });

    const first = await issueEnrollment(systemActor(), second.user.id, "invite");
    const replacement = await issueEnrollment(systemActor(), second.user.id, "recovery");
    expect(await findValidEnrollmentToken(first.token)).toBeNull();
    expect(await findValidEnrollmentToken(replacement.token)).not.toBeNull();

    await clearUserPasskeys(systemActor(), second.user.id);
  });

  it("bootstraps the first administrator once and archives without deleting", async () => {
    const result = await bootstrapFirstAdmin({
      name: "First admin",
      email: "first@example.com",
    });
    expect(result.user.role).toBe("admin");
    expect(await findValidEnrollmentToken(result.enrollment.token)).not.toBeNull();
    await expect(
      bootstrapFirstAdmin({ name: "Second", email: "second@example.com" }),
    ).rejects.toMatchObject({ code: "invalid_state" });

    const owner = await human();
    const project = await captureProject(owner.actor, { title: "Archive me" });
    await archiveProject(owner.actor, project.id, true);
    expect((await listProjects(owner.actor, { scope: "active" })).map((item) => item.project.id)).not.toContain(
      project.id,
    );
    expect(
      (await listProjects(owner.actor, { scope: "archived" })).map((item) => item.project.id),
    ).toContain(project.id);
  });

  it("keeps project and product detail behind project membership", async () => {
    const owner = await human();
    const stranger = await human();
    const { project, product } = await projectWithProduct(owner.actor);
    await expect(getProductDetail(stranger.actor, project.id, product.id)).rejects.toMatchObject({
      code: "not_found",
    });
    const updated = await updateProjectDetails(owner.actor, project.id, {
      description: "Longer description",
      budgetAmount: "500",
      budgetCurrency: "EUR",
    });
    expect(updated.budget).toEqual({ amountMinor: 50000, currency: "EUR" });
  });
});

describe("images", () => {
  it("uploads project and product images and enforces project membership", async () => {
    const owner = await human();
    const stranger = await human();
    const project = await captureProject(owner.actor, { title: "Television" });
    const bytes = await readFile("tests/fixtures/pixel.png");
    const image = await uploadImage(
      owner.actor,
      new File([bytes], "pixel.png", { type: "image/png" }),
    );
    expect(image.contentType).toBe("image/png");
    expect(image.byteSize).toBe(bytes.byteLength);

    const updated = await updateProjectDetails(owner.actor, project.id, {
      imageAssetId: image.id,
    });
    expect(updated.imageAssetId).toBe(image.id);
    const projectImage = await getProjectImage(owner.actor, project.id);
    expect(projectImage.contentType).toBe("image/png");
    expect(Buffer.from(projectImage.bytes).equals(bytes)).toBe(true);
    await expect(getProjectImage(stranger.actor, project.id)).rejects.toMatchObject({
      code: "not_found",
    });

    const product = await addProduct(owner.actor, {
      projectId: project.id,
      name: "TV",
      imageAssetId: image.id,
    });
    expect(product.imageAssetId).toBe(image.id);
    const productImage = await getProductImage(owner.actor, project.id, product.id);
    expect(productImage.contentType).toBe("image/png");

    await expect(
      updateProjectDetails(owner.actor, project.id, { imageAssetId: "missing-image" }),
    ).rejects.toMatchObject({ code: "validation" });
  });
});

describe("requirements and qualification", () => {
  it("keeps human assessment authoritative, flags conflicts and stale assessments, and does not auto-decide", async () => {
    const owner = await human();
    const viewer = await human();
    const stranger = await human();
    const { project, product } = await projectWithProduct(owner.actor);
    await grantProjectAccess(owner.actor, project.id, viewer.user.id, "viewer");

    const must = await addRequirement(owner.actor, project.id, {
      text: "At least 75 inches",
      expectedValue: ">= 75",
      moscow: "must",
    });
    const should = await addRequirement(owner.actor, project.id, {
      text: "Good HDR",
      moscow: "should",
    });

    await expect(
      addRequirement(viewer.actor, project.id, { text: "No", moscow: "could" }),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      addRequirement(stranger.actor, project.id, { text: "No", moscow: "could" }),
    ).rejects.toMatchObject({ code: "not_found" });

    const initial = await getResearchDetail(owner.actor, project.id);
    expect(initial.requirements.map((item) => item.id)).toEqual([must.id, should.id]);
    expect(initial.permissions["requirement.write"]).toBe(true);

    await setQualification(owner.actor, must.id, product.id, {
      status: "partial",
      note: "Close; check the exact panel",
    });
    let detail = await getResearchDetail(owner.actor, project.id);
    let assessment = detail.requirements
      .find((item) => item.id === must.id)
      ?.qualifications.find((item) => item.productId === product.id);
    expect(assessment?.status).toBe("partial");
    expect(assessment?.unresolved).toBe(true);
    expect(assessment?.conflict).toBe(false);
    expect(assessment?.stale).toBe(false);
    expect(assessment?.note).toBe("Close; check the exact panel");

    await setQualification(owner.actor, must.id, product.id, { status: "not_met" });
    detail = await getResearchDetail(owner.actor, project.id);
    assessment = detail.requirements
      .find((item) => item.id === must.id)
      ?.qualifications.find((item) => item.productId === product.id);
    expect(assessment?.conflict).toBe(true);
    expect(detail.products.find((item) => item.id === product.id)?.status).toBe("selected");
    expect(detail.project.workflow).toBe("inbox");

    await expect(
      setQualification(viewer.actor, must.id, product.id, { status: "met" }),
    ).rejects.toMatchObject({ code: "forbidden" });

    await changeRequirement(owner.actor, must.id, { moscow: "should" });
    detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.requirements.find((item) => item.id === must.id)?.revision).toBe(1);
    expect(
      detail.requirements
        .find((item) => item.id === must.id)
        ?.qualifications.find((item) => item.productId === product.id)?.stale,
    ).toBe(false);

    await changeRequirement(owner.actor, must.id, { text: "At least 80 inches" });
    detail = await getResearchDetail(owner.actor, project.id);
    const staleRequirement = detail.requirements.find((item) => item.id === must.id);
    expect(staleRequirement?.revision).toBe(2);
    expect(staleRequirement?.qualifications.find((item) => item.productId === product.id)?.stale).toBe(
      true,
    );
    expect(staleRequirement?.qualifications.length).toBe(1);

    await setQualification(owner.actor, must.id, product.id, {
      status: "met",
      note: "80-inch model",
    });
    detail = await getResearchDetail(owner.actor, project.id);
    const refreshed = detail.requirements.find((item) => item.id === must.id);
    expect(
      refreshed?.qualifications.find((item) => item.productId === product.id)?.stale,
    ).toBe(false);

    await addRequirement(owner.actor, project.id, {
      text: "Second must",
      moscow: "must",
    });
    await moveRequirement(owner.actor, should.id, "up");
    detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.requirements.map((item) => item.text).slice(0, 2)).toEqual([
      "Good HDR",
      "At least 80 inches",
    ]);

    await archiveRequirement(owner.actor, must.id);
    detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.requirements.map((item) => item.id)).not.toContain(must.id);
    expect((await getActivityFeed(owner.actor)).some((item) => item.event?.eventType === "qualification.updated")).toBe(
      true,
    );
  });
});

describe("specifications and field equivalence", () => {
  it("stores sourced claims, keeps conflicting claims and links equivalent fields", async () => {
    const owner = await human();
    const viewer = await human();
    const stranger = await human();
    const { project, product } = await projectWithProduct(owner.actor);
    const second = await addProduct(owner.actor, { projectId: project.id, name: "Second TV" });
    await grantProjectAccess(owner.actor, project.id, viewer.user.id, "viewer");

    const first = await addSpecification(owner.actor, project.id, {
      productId: product.id,
      label: "Screen size",
      value: "65",
      unit: "inch",
      source: {
        url: "https://example.com/tv",
        title: "Example TV",
        publisher: "Example",
        retrievedAt: "2026-12-26",
      },
    });
    expect(first.sourceId).not.toBeNull();

    await expect(
      addSpecification(viewer.actor, project.id, {
        productId: product.id,
        label: "No write",
        value: "1",
      }),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      addSpecification(stranger.actor, project.id, {
        productId: product.id,
        label: "No access",
        value: "1",
      }),
    ).rejects.toMatchObject({ code: "not_found" });

    const secondSpec = await addSpecification(owner.actor, project.id, {
      productId: second.id,
      label: "Display size",
      value: "75",
      unit: "inch",
    });

    let detail = await getResearchDetail(owner.actor, project.id);
    const screenField = detail.specFields.find((field) => field.label === "Screen size");
    const displayField = detail.specFields.find((field) => field.label === "Display size");
    expect(screenField).toBeTruthy();
    expect(displayField).toBeTruthy();
    expect(detail.specifications).toHaveLength(2);
    expect(detail.sources[0]?.url).toBe("https://example.com/tv");
    expect(detail.sources[0]?.publisher).toBe("Example");

    const equivalence = await linkSpecFields(owner.actor, project.id, {
      fieldIds: [screenField!.id, displayField!.id],
      label: "Screen size",
    });
    detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.specEquivalences.some((item) => item.id === equivalence.id)).toBe(true);
    expect(
      detail.specFields
        .filter((field) => [screenField!.id, displayField!.id].includes(field.id))
        .every((field) => field.equivalenceId === equivalence.id),
    ).toBe(true);

    await addSpecification(owner.actor, project.id, {
      productId: product.id,
      label: "Screen size",
      value: "66",
      unit: "inch",
      note: "Measured differently",
    });
    detail = await getResearchDetail(owner.actor, project.id);
    expect(
      detail.specifications.filter(
        (spec) => spec.productId === product.id && spec.fieldId === screenField!.id,
      ),
    ).toHaveLength(2);

    const updated = await changeSpecification(owner.actor, first.id, {
      value: "66",
      source: { url: "https://example.com/tv-2", title: "Updated source" },
    });
    expect(updated.value).toBe("66");
    expect(updated.sourceId).not.toBeNull();
    detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.sources.some((source) => source.url === "https://example.com/tv-2")).toBe(true);

    await unlinkSpecField(owner.actor, screenField!.id);
    detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.specFields.find((field) => field.id === screenField!.id)?.equivalenceId).toBe(
      null,
    );

    await archiveSpecification(owner.actor, secondSpec.id);
    detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.specifications.some((spec) => spec.id === secondSpec.id)).toBe(false);

    const activity = await getActivityFeed(owner.actor);
    expect(activity.some((item) => item.event?.eventType === "specification.created")).toBe(true);
    expect(activity.some((item) => item.event?.eventType === "spec_field.linked")).toBe(true);
  });
});

describe("reviews", () => {
  it("records sourced reviews for products and projects, keeps history and checks permission", async () => {
    const owner = await human();
    const viewer = await human();
    const stranger = await human();
    const { project, product } = await projectWithProduct(owner.actor);
    await grantProjectAccess(owner.actor, project.id, viewer.user.id, "viewer");

    const productReview = await addReview(owner.actor, project.id, {
      productId: product.id,
      title: "Independent TV review",
      summary: "Strong picture, average sound.",
      observations: "Tested in a bright room.",
      limitations: "Short test period.",
      source: {
        url: "https://example.com/review",
        title: "Example review",
        publisher: "Example",
        retrievedAt: "2026-12-26",
      },
    });
    const projectReview = await addReview(owner.actor, project.id, {
      title: "Living room context",
      summary: "The room faces north.",
      source: {
        url: "https://example.com/context",
        title: "Room notes",
      },
    });

    await expect(
      addReview(viewer.actor, project.id, {
        title: "No",
        source: { url: "https://example.com/no" },
      }),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      addReview(stranger.actor, project.id, {
        title: "No",
        source: { url: "https://example.com/no" },
      }),
    ).rejects.toMatchObject({ code: "not_found" });

    let detail = await getResearchDetail(viewer.actor, project.id);
    expect(detail.reviews).toHaveLength(2);
    expect(detail.reviews.find((item) => item.id === productReview.id)?.productId).toBe(product.id);
    expect(detail.reviews.find((item) => item.id === projectReview.id)?.productId).toBeNull();
    expect(detail.sources.some((source) => source.url === "https://example.com/review")).toBe(true);

    const updated = await changeReview(owner.actor, productReview.id, {
      title: "Updated review",
      observations: "Retested in a dark room.",
      source: { url: "https://example.com/review-2", title: "Updated source" },
    });
    expect(updated.title).toBe("Updated review");
    expect(updated.observations).toBe("Retested in a dark room.");
    detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.sources.some((source) => source.url === "https://example.com/review-2")).toBe(true);

    await archiveReview(owner.actor, productReview.id);
    detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.reviews).toHaveLength(1);
    const activity = await getActivityFeed(owner.actor);
    expect(activity.some((item) => item.event?.eventType === "review.created")).toBe(true);
    expect(activity.some((item) => item.event?.eventType === "review.archived")).toBe(true);
  });
});

describe("agent tokens and scoped access", () => {
  it("authenticates agent tokens, intersects token scopes with project roles, and supports revocation", async () => {
    const admin = await human("admin");
    const owner = await human();
    const viewer = await human();
    const { project, product } = await projectWithProduct(owner.actor);

    const created = await createAgent(admin.actor, {
      name: "Research agent",
      tokenName: "primary",
      scopes: [
        "project.read",
        "product.read",
        "requirement.read",
        "research.contribute",
        "activity.read",
      ],
    });
    expect(created.token.startsWith("keari_agent_")).toBe(true);
    expect(created.agent.name).toBe("Research agent");
    expect(created.agent.tokens[0]?.scopes).toContain("research.contribute");

    await expect(
      createAgent(viewer.actor, {
        name: "Not allowed",
        tokenName: "x",
        scopes: ["project.read"],
      }),
    ).rejects.toMatchObject({ code: "forbidden" });

    const authenticated = await authenticateAgentToken(db, created.token);
    expect(authenticated?.principal.id).toBe(created.agent.id);
    const agentActor = actorFromAgent(authenticated!.principal, authenticated!.token.scopes);
    expect(await listProjects(agentActor)).toHaveLength(0);

    await grantProjectAccess(owner.actor, project.id, created.agent.id, "researcher");
    const requirement = await addRequirement(owner.actor, project.id, {
      text: "Agent must not edit",
      moscow: "must",
    });
    const detail = await getProjectDetail(agentActor, project.id);
    expect(detail.permissions["project.read"]).toBe(true);
    expect(detail.permissions["research.contribute"]).toBe(true);
    expect(detail.permissions["requirement.write"]).toBe(false);
    expect(detail.permissions["qualification.write"]).toBe(false);

    await addSpecification(agentActor, project.id, {
      productId: product.id,
      label: "Panel",
      value: "OLED",
      source: { url: "https://example.com/agent-source", title: "Agent source" },
    });
    await expect(
      addRequirement(agentActor, project.id, { text: "Agent must not edit", moscow: "must" }),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      setQualification(agentActor, requirement.id, product.id, { status: "met" }),
    ).rejects.toMatchObject({ code: "forbidden" });

    const agents = await listAgents(admin.actor);
    expect(agents.some((agent) => agent.id === created.agent.id)).toBe(true);
    const tokenId = created.agent.tokens[0]!.id;
    await revokeAgentToken(admin.actor, tokenId);
    expect(await authenticateAgentToken(db, created.token)).toBeNull();
  });
});

describe("research proposals and attention", () => {
  it("requires human review, makes accepted proposals explicit, and derives stale attention", async () => {
    const owner = await human();
    const viewer = await human();
    const admin = await human("admin");
    const { project, product } = await projectWithProduct(owner.actor);
    await grantProjectAccess(owner.actor, project.id, viewer.user.id, "viewer");
    const requirement = await addRequirement(owner.actor, project.id, {
      text: "Must be 65 inches",
      moscow: "must",
    });

    const candidate = await submitProposal(owner.actor, project.id, {
      kind: "candidate",
      title: "Candidate set",
      payload: { name: "Proposed TV", sourceUrl: "https://example.com/candidate" },
    });
    expect(candidate.status).toBe("pending");
    let detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.proposals.some((item) => item.id === candidate.id)).toBe(true);
    expect(
      detail.attention.some(
        (item) => item.kind === "pending_proposal" && item.proposalId === candidate.id,
      ),
    ).toBe(true);
    await expect(
      submitProposal(viewer.actor, project.id, {
        kind: "candidate",
        title: "Viewer candidate",
        payload: { name: "Nope" },
      }),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(acceptProposal(viewer.actor, candidate.id)).rejects.toMatchObject({
      code: "forbidden",
    });

    const acceptedCandidate = await acceptProposal(owner.actor, candidate.id);
    expect(acceptedCandidate.acceptedEntityType).toBe("product");
    detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.products.find((item) => item.id === acceptedCandidate.acceptedEntityId)?.name).toBe(
      "Proposed TV",
    );

    const qualificationProposal = await submitProposal(owner.actor, project.id, {
      kind: "qualification",
      title: "TV fits",
      productId: product.id,
      payload: {
        requirementId: requirement.id,
        productId: product.id,
        status: "partial",
        note: "Measure again",
      },
    });
    detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.proposals.find((item) => item.id === qualificationProposal.id)?.stale).toBe(false);
    await changeRequirement(owner.actor, requirement.id, { text: "Must be 75 inches" });
    detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.proposals.find((item) => item.id === qualificationProposal.id)?.stale).toBe(true);
    expect(
      detail.attention.some(
        (item) => item.kind === "stale_proposal" && item.proposalId === qualificationProposal.id,
      ),
    ).toBe(true);
    await expect(acceptProposal(owner.actor, qualificationProposal.id)).rejects.toMatchObject({
      code: "invalid_state",
    });
    const dismissed = await dismissProposal(owner.actor, qualificationProposal.id);
    expect(dismissed.status).toBe("dismissed");

    const finding = await submitProposal(owner.actor, project.id, {
      kind: "finding",
      title: "Measured depth",
      productId: product.id,
      payload: {
        title: "Measured depth",
        summary: "Measured 74 inches",
        observations: "At eye height",
        limitations: "One sample",
      },
      source: { url: "https://example.com/finding", title: "Measurement" },
    });
    const acceptedFinding = await acceptProposal(owner.actor, finding.id);
    expect(acceptedFinding.acceptedEntityType).toBe("review");
    detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.reviews.some((item) => item.id === acceptedFinding.acceptedEntityId)).toBe(true);

    const agent = await createAgent(admin.actor, {
      name: "Proposal agent",
      tokenName: "primary",
      scopes: ["project.read", "research.contribute"],
    });
    await grantProjectAccess(owner.actor, project.id, agent.agent.id, "researcher");
    const authenticated = await authenticateAgentToken(db, agent.token);
    const agentActor = actorFromAgent(authenticated!.principal, authenticated!.token.scopes);
    const agentProposal = await submitProposal(agentActor, project.id, {
      kind: "candidate",
      title: "Agent candidate",
      payload: { name: "Agent candidate product" },
    });
    detail = await getResearchDetail(owner.actor, project.id);
    expect(detail.proposals.find((item) => item.id === agentProposal.id)?.createdByKind).toBe("agent");
    await expect(acceptProposal(agentActor, agentProposal.id)).rejects.toMatchObject({
      code: "forbidden",
    });

    const activity = await getActivityFeed(owner.actor);
    expect(activity.some((item) => item.event?.eventType === "proposal.created")).toBe(true);
    expect(activity.some((item) => item.event?.eventType === "proposal.accepted")).toBe(true);
    expect(activity.some((item) => item.event?.eventType === "proposal.dismissed")).toBe(true);
  });
});

describe("project role configuration", () => {
  it("lets only app admins change role permission collections and applies them immediately", async () => {
    const admin = await human("admin");
    const owner = await human();
    const contributor = await human();
    const { project, product } = await projectWithProduct(owner.actor);
    await grantProjectAccess(owner.actor, project.id, contributor.user.id, "contributor");

    await addSpecification(contributor.actor, project.id, {
      productId: product.id,
      label: "Before role change",
      value: "Yes",
    });

    const roles = await listRoles(admin.actor);
    const contributorRole = roles.find((role) => role.role === "contributor");
    expect(contributorRole?.permissions).toContain("research.contribute");
    expect(roles.find((role) => role.role === "owner")?.permissions).toContain("project.access");

    await updateRolePermissions(
      admin.actor,
      "contributor",
      (contributorRole?.permissions ?? []).filter((permission) => permission !== "research.contribute"),
    );

    const detail = await getProjectDetail(contributor.actor, project.id);
    expect(detail.permissions["research.contribute"]).toBe(false);
    await expect(
      addSpecification(contributor.actor, project.id, {
        productId: product.id,
        label: "After role change",
        value: "No",
      }),
    ).rejects.toMatchObject({ code: "forbidden" });
    expect(detail.permissions["project.read"]).toBe(true);

    await expect(
      updateRolePermissions(owner.actor, "contributor", ["project.read"]),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      updateRolePermissions(admin.actor, "owner", ["project.read"]),
    ).rejects.toMatchObject({ code: "invalid_state" });

    const updated = await listRoles(admin.actor);
    expect(updated.find((role) => role.role === "contributor")?.permissions).not.toContain(
      "research.contribute",
    );
  });
});
