import "dotenv/config";
import { execFileSync } from "node:child_process";
import { test, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

const ADMIN_EMAIL = "admin@example.com";
const APP_URL = "http://localhost:3100";

let sequence = 0;

function unique(label: string): string {
  sequence += 1;
  return `${label} ${Date.now()}-${sequence}`;
}

function runKeurio(args: string[]): string {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL;
  if (!testDatabaseUrl) throw new Error("TEST_DATABASE_URL is missing");
  return execFileSync("npm", ["run", "keurio", "--", ...args], {
    encoding: "utf8",
    env: {
      ...process.env,
      DATABASE_URL: testDatabaseUrl,
      TEST_DATABASE_URL: testDatabaseUrl,
      APP_URL,
    },
  });
}

function enrollmentLink(output: string): string {
  const match = /https?:\/\/\S+\/enroll\/\S+/.exec(output);
  if (!match) throw new Error(`No enrollment link in output:\n${output}`);
  return match[0];
}

async function enrolledContext(
  browser: Browser,
  enrollmentUrl: string,
  viewport = { width: 1360, height: 900 },
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  await page.goto(enrollmentUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /create a passkey/i }).click();
  await page.waitForURL("**/projects", { timeout: 30_000 });
  return { context, page };
}

async function adminPage(browser: Browser, viewport?: { width: number; height: number }) {
  const link = enrollmentLink(
    runKeurio(["users", "enroll", "--email", ADMIN_EMAIL, "--purpose", "recovery"]),
  );
  return enrolledContext(browser, link, viewport);
}

async function captureProject(page: Page, title: string) {
  await page.getByRole("button", { name: "Capture", exact: true }).click();
  await page.locator("#capture-title-input").fill(title);
  await page.getByRole("button", { name: "Add project" }).click();
  await expect(page.getByRole("link", { name: title }).first()).toBeVisible();
}

async function createPartner(): Promise<{ name: string; email: string; link: string }> {
  const name = `Robin ${Date.now()}-${(sequence += 1)}`;
  const email = `robin-${Date.now()}-${sequence}@example.com`;
  const output = runKeurio([
    "users",
    "create",
    "--name",
    name,
    "--email",
    email,
    "--role",
    "user",
  ]);
  return { name, email, link: enrollmentLink(output) };
}

test.describe.configure({ mode: "serial" });

test("the test-only login endpoint is unavailable without TEST_ENVIRONMENT", async ({
  request,
}) => {
  const response = await request.get(`${APP_URL}/api/auth/test-login?as=admin`);
  expect(response.status()).toBe(404);
});

test.beforeAll(() => {
  runKeurio(["bootstrap", "--name", "Test Admin", "--email", ADMIN_EMAIL]);
});

test("passkey enrollment, login and project capture work", async ({ browser }) => {
  const admin = await adminPage(browser);
  const { page } = admin;

  await page.getByRole("button", { name: /sign out/i }).click();
  await page.waitForURL("**/login");
  await page.getByRole("button", { name: /sign in with a passkey/i }).click();
  await page.waitForURL("**/projects");
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();

  const projectTitle = unique("Television");
  await captureProject(page, projectTitle);
  await expect(page.getByRole("link", { name: projectTitle }).first()).toBeVisible();

  const productName = unique("TV model");
  await page.getByRole("button", { name: "Capture", exact: true }).click();
  await page.getByRole("radio", { name: /I found a product/i }).check();
  await page.locator("#capture-product-name").fill(productName);
  await page.locator("#capture-source-url").fill("https://example.com/product");
  await page.getByRole("button", { name: "Add product" }).click();
  await page.waitForURL("**/projects/*");
  await expect(page.getByRole("link", { name: productName }).last()).toBeVisible();

  await page.locator("textarea[id^='comment-']").fill("First *version*");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText("First version").first()).toBeVisible();
  const commentItem = page.locator("li", { hasText: "First version" });
  await commentItem.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator("textarea[id^='edit-comment-']").fill("Second **version**");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Second version").first()).toBeVisible();
  const editedItem = page.locator("li", { hasText: "Second version" });
  await editedItem.getByRole("button", { name: "History" }).click();
  await expect(page.getByText("First version").last()).toBeVisible();

  await admin.context.close();
});

test("priority and workflow stay independent, and partner purchases stay explicit", async ({
  browser,
}) => {
  const admin = await adminPage(browser);
  const { page } = admin;

  const first = unique("Priority one");
  const second = unique("Priority two");
  await captureProject(page, first);
  await captureProject(page, second);

  await page.getByRole("link", { name: "Priority list" }).click();
  await page.waitForURL("**/projects?view=list");
  const priorityList = page.getByRole("list", { name: "Active projects in priority order" });
  await expect(priorityList.getByRole("link", { name: first })).toBeVisible();
  await page.getByRole("button", { name: `Move ${first} down` }).click();
  await expect(
    priorityList.getByRole("link", { name: first }),
  ).toBeVisible();

  const stageForFirst = page.getByLabel(`Move ${first} to status`);
  await stageForFirst.selectOption("decided");
  await expect(stageForFirst).toHaveValue("decided");

  await page.getByRole("link", { name: "Board" }).click();
  await page.waitForURL("**/projects");

  const partner = await createPartner();
  const productName = unique("Partner product");
  await page.goto(APP_URL);
  await page.getByRole("button", { name: "Capture", exact: true }).click();
  await page.getByRole("radio", { name: /I found a product/i }).check();
  await page.locator("#capture-product-name").fill(productName);
  await page.locator("#capture-source-url").fill("https://example.com/partner-product");
  await page.getByRole("button", { name: "Add product" }).click();
  await page.waitForURL("**/projects/*");
  await page.locator("select[id^='quick-status-']").first().selectOption("selected");
  await expect(page.locator("select[id^='quick-status-']").first()).toHaveValue("selected");

  await page.locator("#wishlist-preference").selectOption("exact");
  await page.locator("#wishlist-notes").fill("Please pick the blue one.");
  await page.getByRole("button", { name: "Add to wishlist" }).click();
  await expect(page.getByRole("button", { name: "Save wishlist intent" })).toBeVisible();
  const projectUrl = page.url();

  await page.getByRole("button", { name: "Share", exact: true }).click();
  await page.locator("#share-user").selectOption({ label: `${partner.name} (${partner.email})` });
  await page.locator("#share-role").selectOption("purchase_manager");
  await page.getByRole("button", { name: "Add to project" }).click();
  await page.getByRole("button", { name: "Close" }).click();

  const partnerContext = await enrolledContext(browser, partner.link);
  const partnerPage = partnerContext.page;
  await partnerPage.getByRole("link", { name: /Wishlist/ }).click();
  await partnerPage.waitForURL("**/wishlist");
  await expect(partnerPage.getByText(productName).first()).toBeVisible();
  await partnerPage.locator("summary", { hasText: "Record a purchase" }).click();
  await partnerPage.locator("input[inputmode='decimal']").last().fill("249.99");
  await partnerPage.getByRole("button", { name: "Record purchase" }).click();
  await expect(partnerPage.getByText("Bought").first()).toBeVisible();

  await page.goto(projectUrl);
  await expect(page.getByText("249.99").first()).toBeVisible();
  await page.getByRole("button", { name: "Mark purchased and complete" }).click();
  await expect(page.getByText("Completed").first()).toBeVisible();

  await page.goto(APP_URL);
  const privateTitle = unique("Private");
  await page.getByRole("button", { name: "Capture", exact: true }).click();
  await page.locator("#capture-title-input").fill(privateTitle);
  await page.getByRole("button", { name: "Add project" }).click();
  await expect(page.getByRole("link", { name: privateTitle }).first()).toBeVisible();
  await page.getByRole("link", { name: privateTitle }).first().click();
  await page.waitForURL("**/projects/*");
  const privateUrl = page.url();

  await partnerPage.goto(privateUrl);
  await expect(partnerPage.getByText("That page is not here")).toBeVisible();

  await admin.context.close();
  await partnerContext.context.close();
});

test("settings, passkeys and account administration are usable", async ({ browser }) => {
  const admin = await adminPage(browser);
  const { page } = admin;

  await page.goto(`${APP_URL}/settings`);
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  const before = await page.getByRole("button", { name: "Remove" }).count();
  await page.getByRole("button", { name: "Remove" }).first().click();
  await expect(page.getByRole("button", { name: "Remove" })).toHaveCount(before - 1, {
    timeout: 30_000,
  });

  await page.goto(`${APP_URL}/settings/users`);
  await expect(page.getByRole("heading", { name: "Accounts", level: 1 })).toBeVisible();
  const name = unique("Invitee");
  const email = `invitee-${Date.now()}@example.com`;
  await page.locator("#new-user-name").fill(name);
  await page.locator("#new-user-email").fill(email);
  await page.getByRole("button", { name: "Create account and link" }).click();
  await expect(page.getByText(/Single-use enrollment link/)).toBeVisible();
  await expect(page.getByText(email).first()).toBeVisible();

  await admin.context.close();
});

test("phone-width list, wishlist and settings do not overflow horizontally", async ({
  browser,
}) => {
  const admin = await adminPage(browser, { width: 390, height: 844 });
  const { page } = admin;

  for (const path of ["/projects?view=list", "/wishlist", "/settings"]) {
    await page.goto(`${APP_URL}${path}`);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(2);
  }

  await admin.context.close();
});

test("an existing account can sign in through the configured PocketID OIDC provider", async ({
  browser,
}) => {
  runKeurio([
    "users",
    "create",
    "--name",
    "Pocket User",
    "--email",
    "pocket@example.com",
    "--role",
    "user",
  ]);
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${APP_URL}/login`);
  await page.getByRole("button", { name: "Continue with PocketID" }).click();
  await page.waitForURL("**/projects", { timeout: 30_000 });
  await expect(page.getByText("Pocket User").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
  await context.close();
});
