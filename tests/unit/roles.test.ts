import { describe, expect, it } from "vitest";
import { hasPermission, permissionsForRole } from "@/modules/identity/roles";

describe("project role permissions", () => {
  it("gives the owner every permission", () => {
    for (const permission of permissionsForRole("owner")) {
      expect(hasPermission("owner", permission)).toBe(true);
    }
    expect(hasPermission("owner", "project.access")).toBe(true);
    expect(hasPermission("owner", "purchase.record")).toBe(true);
  });

  it("keeps purchase managers out of selection and workflow decisions", () => {
    expect(hasPermission("purchase_manager", "purchase.record")).toBe(true);
    expect(hasPermission("purchase_manager", "product.select")).toBe(false);
    expect(hasPermission("purchase_manager", "project.workflow")).toBe(false);
    expect(hasPermission("purchase_manager", "project.priority")).toBe(false);
  });

  it("lets researchers contribute facts without selecting products", () => {
    expect(hasPermission("researcher", "product.manage")).toBe(true);
    expect(hasPermission("researcher", "product.select")).toBe(false);
    expect(hasPermission("researcher", "project.access")).toBe(false);
  });

  it("keeps viewers read-only", () => {
    expect(hasPermission("viewer", "project.read")).toBe(true);
    expect(hasPermission("viewer", "activity.comment")).toBe(false);
    expect(hasPermission("viewer", "purchase.record")).toBe(false);
    expect(hasPermission("viewer", "project.workflow")).toBe(false);
  });
});
