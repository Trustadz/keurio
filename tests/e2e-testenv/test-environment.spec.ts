import { expect, test } from "@playwright/test";

test.describe.configure({ mode: "serial" });

test("auto signs in as admin and switches to a non-admin member", async ({ page }) => {
  await page.goto("/");
  await page.waitForURL("**/projects");
  await expect(page.getByText("Test Admin").first()).toBeVisible();
  await expect(page.getByText("TEST ENVIRONMENT")).toBeVisible();
  await expect(page.getByText("Administrator").first()).toBeVisible();

  await page.getByRole("link", { name: "Switch to non-admin member" }).click();
  await page.waitForURL("**/projects");
  await expect(page.getByText("Test Member").first()).toBeVisible();
  await expect(page.getByText("Member").first()).toBeVisible();
  await expect(page.getByText("TEST ENVIRONMENT")).toBeVisible();

  await page.goto("/settings/users");
  await expect(page.getByText("That page is not here")).toBeVisible();

  await page.getByRole("link", { name: "Switch to admin" }).click();
  await page.waitForURL("**/settings/users");
  await expect(page.getByText("Test Admin").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Accounts", level: 1 })).toBeVisible();
});
