import { describe, expect, it } from "vitest";
import type { ActivityEventView } from "@/components/activity-types";
import { describeEvent } from "@/components/event-description";

function event(overrides: Partial<ActivityEventView>): ActivityEventView {
  return {
    id: "event-1",
    kind: "event",
    at: new Date().toISOString(),
    eventType: "project.created",
    actorId: "user-1",
    actorName: "Tristan",
    actorKind: "human",
    initiatorName: null,
    projectId: "project-1",
    projectTitle: null,
    productId: null,
    productName: null,
    reason: null,
    previousValues: null,
    newValues: null,
    ...overrides,
  };
}

describe("event descriptions", () => {
  it("describes workflow changes with both stages", () => {
    const result = describeEvent(
      event({
        eventType: "project.workflow_changed",
        previousValues: { workflow: "researching" },
        newValues: { workflow: "decided" },
      }),
    );
    expect(result.title).toBe("Changed stage from Researching to Decided");
  });

  it("includes product names and both statuses", () => {
    const result = describeEvent(
      event({
        eventType: "product.status_changed",
        productId: "product-1",
        previousValues: { status: "candidate", productName: "TV" },
        newValues: { status: "selected", productName: "TV" },
      }),
    );
    expect(result.detail).toBe("TV · Candidate · Selected");
  });

  it("names the person a project was shared with", () => {
    const result = describeEvent(
      event({
        eventType: "access.granted",
        newValues: { role: "purchase_manager", targetName: "Robin" },
      }),
    );
    expect(result.title).toBe("Shared the project with Robin");
    expect(result.detail).toBe("Role: Purchase Manager");
  });

  it("describes a recorded purchase without implying completion", () => {
    const result = describeEvent(
      event({
        eventType: "purchase.recorded",
        newValues: { productName: "Paints", quantity: 2 },
      }),
    );
    expect(result.title).toBe("Recorded a purchase");
    expect(result.detail).toBe("Paints · Quantity 2");
  });
});
