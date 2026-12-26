import "dotenv/config";
import { execFileSync } from "node:child_process";
import { test, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const ADMIN_EMAIL = "admin@example.com";
const APP_URL = "http://localhost:3100";

let sequence = 0;

function unique(label: string): string {
  sequence += 1;
  return `${label} ${Date.now()}-${sequence}`;
}

function runKeari(args: string[]): string {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL;
  if (!testDatabaseUrl) throw new Error("TEST_DATABASE_URL is missing");
  return execFileSync("npm", ["run", "keari", "--", ...args], {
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
    runKeari(["users", "enroll", "--email", ADMIN_EMAIL, "--purpose", "recovery"]),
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
  const output = runKeari([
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
  runKeari(["bootstrap", "--name", "Test Admin", "--email", ADMIN_EMAIL]);
});

test("passkey enrollment, login and project capture work", async ({ browser }) => {
  const admin = await adminPage(browser);
  const { page } = admin;

  await page.locator("summary").click();
  await page.getByRole("button", { name: /sign out/i }).click();
  await page.waitForURL("**/login");
  await page.getByRole("button", { name: /sign in with a passkey/i }).click();
  await page.waitForURL("**/projects");
  await expect(page.getByRole("heading", { name: "Projects", exact: true })).toBeVisible();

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
  runKeari([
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
  await expect(page.getByRole("heading", { name: "Projects", exact: true })).toBeVisible();
  await context.close();
});

test("project and product images upload, and single-line names edit inline", async ({
  browser,
}) => {
  const admin = await adminPage(browser);
  const { page } = admin;

  const projectTitle = unique("Image project");
  await captureProject(page, projectTitle);
  await page.getByRole("link", { name: projectTitle }).first().click();
  await page.waitForURL("**/projects/*");

  const renamedProject = unique("Renamed project");
  await page.getByRole("button", { name: "Edit project title" }).click();
  await page.getByRole("textbox", { name: "project title" }).fill(renamedProject);
  await page.getByRole("textbox", { name: "project title" }).press("Enter");
  await expect(page.getByRole("button", { name: "Edit project title" })).toHaveText(
    renamedProject,
  );

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const projectDialog = page.locator("dialog[open]");
  await projectDialog.locator("input[type=file]").setInputFiles("tests/fixtures/pixel.png");
  await expect(projectDialog.getByRole("button", { name: "Remove image" })).toBeVisible();
  await projectDialog.getByRole("button", { name: "Save project" }).click();
  await expect(page.locator('img[src*="/image?v="]').first()).toBeVisible();

  const productName = unique("Image product");
  await page.getByRole("button", { name: "Add product" }).click();
  const productDialog = page.locator("dialog[open]");
  await productDialog.getByLabel("Name").fill(productName);
  await productDialog.locator("input[type=file]").setInputFiles("tests/fixtures/pixel.png");
  await expect(productDialog.getByRole("button", { name: "Remove image" })).toBeVisible();
  await productDialog.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByRole("link", { name: productName })).toBeVisible();
  await page.getByRole("link", { name: productName }).click();
  await page.waitForURL("**/products/*");

  const renamedProduct = unique("Renamed product");
  await page.getByRole("button", { name: "Edit product name" }).click();
  await page.getByRole("textbox", { name: "product name" }).fill(renamedProduct);
  await page.getByRole("textbox", { name: "product name" }).press("Enter");
  await expect(page.getByRole("button", { name: "Edit product name" })).toHaveText(
    renamedProduct,
  );
  await expect(page.locator('img[src*="/products/"][src*="/image?v="]').first()).toBeVisible();
  await admin.context.close();
});

test("theme switcher and mobile bottom navigation work", async ({ browser }) => {
  const admin = await adminPage(browser, { width: 390, height: 844 });
  const { page } = admin;

  await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeHidden();

  await page.locator("summary").click();
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
    .toBe("dark");
  await page.getByRole("button", { name: "Light", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
    .toBe("light");
  await page.getByRole("button", { name: "Auto", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.getAttribute("data-theme")))
    .toBeNull();

  await page.getByRole("link", { name: "Profile settings" }).click();
  await page.waitForURL("**/settings");
  const name = unique("Renamed admin");
  await page.getByRole("button", { name: "Edit display name" }).click();
  await page.getByRole("textbox", { name: "display name" }).fill(name);
  await page.getByRole("textbox", { name: "display name" }).press("Enter");
  await expect(page.getByRole("button", { name: "Edit display name" })).toHaveText(name);
  await admin.context.close();
});

test("requirements and qualification conflicts work", async ({ browser }) => {
  const admin = await adminPage(browser);
  const { page } = admin;

  const projectTitle = unique("Research project");
  await captureProject(page, projectTitle);
  await page.getByRole("link", { name: projectTitle }).first().click();
  await page.waitForURL("**/projects/*");

  const productName = unique("Research product");
  await page.getByRole("button", { name: "Add product" }).click();
  const productDialog = page.locator("dialog[open]");
  await productDialog.getByLabel("Name").fill(productName);
  await productDialog.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByRole("link", { name: productName })).toBeVisible();

  await page.getByRole("link", { name: "Research", exact: true }).click();
  await page.waitForURL("**/research");
  await expect(page.getByRole("heading", { name: "Research", exact: true })).toBeVisible();

  await page.locator("#requirement-text").fill("At least 75 inches");
  await page.locator("#requirement-expected").fill(">= 75");
  await page.getByRole("button", { name: "Add requirement" }).click();
  await expect(page.getByRole("button", { name: "Edit requirement", exact: true })).toHaveText(
    "At least 75 inches",
  );

  await page.getByLabel(`${productName} assessment for At least 75 inches`).selectOption("not_met");
  await expect(page.getByText("Conflict", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Edit requirement", exact: true }).click();
  await page.getByRole("textbox", { name: "requirement", exact: true }).fill("At least 80 inches");
  await page.getByRole("textbox", { name: "requirement", exact: true }).press("Enter");
  await expect(page.getByRole("button", { name: "Edit requirement", exact: true })).toHaveText(
    "At least 80 inches",
  );
  await expect(page.getByText("Stale", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: `Edit note for ${productName}` }).click();
  await page.getByRole("textbox", { name: `note for ${productName}`, exact: true }).fill("Check the panel");
  await page.getByRole("textbox", { name: `note for ${productName}`, exact: true }).press("Enter");
  await expect(page.getByText("Check the panel", { exact: true })).toBeVisible();

  await admin.context.close();
});

test("specifications with sources compare and link equivalent fields", async ({ browser }) => {
  const admin = await adminPage(browser);
  const { page } = admin;

  const projectTitle = unique("Spec project");
  await captureProject(page, projectTitle);
  await page.getByRole("link", { name: projectTitle }).first().click();
  await page.waitForURL("**/projects/*");

  const firstProduct = unique("Spec product A");
  const secondProduct = unique("Spec product B");
  for (const name of [firstProduct, secondProduct]) {
    await page.getByRole("button", { name: "Add product" }).click();
    const dialog = page.locator("dialog[open]");
    await dialog.getByLabel("Name").fill(name);
    await dialog.getByRole("button", { name: "Add product" }).click();
    await expect(page.getByRole("link", { name })).toBeVisible();
  }

  await page.getByRole("link", { name: "Research", exact: true }).click();
  await page.waitForURL("**/research");
  await page.getByRole("tab", { name: "Specifications" }).click();

  async function addSpec(product: string, label: string, value: string, source?: string) {
    const form = page.locator("form").filter({ has: page.locator("#spec-label") });
    if (!(await form.isVisible())) {
      await page.locator("summary", { hasText: /^Add specification$/ }).click();
    }
    await page.locator("#spec-product").selectOption({ label: product });
    await page.locator("#spec-label").fill(label);
    await page.locator("#spec-value").fill(value);
    await page.locator("#spec-unit").fill("inch");
    if (source) {
      await page.locator("#spec-source-url").fill("https://example.com/spec");
      await page.locator("#spec-source-title").fill(source);
    }
    await form.locator('button[type="submit"]').click();
    await expect(page.getByText(value, { exact: true }).first()).toBeVisible();
  }

  await addSpec(firstProduct, "Screen size", "65", "Spec sheet");
  await addSpec(secondProduct, "Display size", "75");
  await page.waitForTimeout(500);

  await page.getByRole("button", { name: `Edit specification value for ${firstProduct}` }).click();
  await page
    .getByRole("textbox", { name: `specification value for ${firstProduct}` })
    .fill("66");
  await page
    .getByRole("textbox", { name: `specification value for ${firstProduct}` })
    .press("Enter");
  await expect(
    page.getByRole("button", { name: `Edit specification value for ${firstProduct}` }),
  ).toHaveText("66");

  await page.locator("summary", { hasText: /^Link fields$/ }).click();
  await page.locator("#link-field-left").selectOption({ label: "Screen size" });
  await page.locator("#link-field-right").selectOption({ label: "Display size" });
  await page.locator("#link-field-label").fill("Screen size");
  await page
    .locator("form")
    .filter({ has: page.locator("#link-field-left") })
    .locator('button[type="submit"]')
    .click();
  await expect(page.locator("table").getByText("Display size", { exact: true }).first()).toBeVisible();

  await addSpec(firstProduct, "Screen size", "70");
  await expect(page.getByText("Conflict", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Spec sheet" })).toBeVisible();

  await page.getByLabel("Differences only").check();
  await expect(page.locator("table").getByText("Screen size", { exact: true }).first()).toBeVisible();

  await admin.context.close();
});

test("reviews are sourced, editable and archivable", async ({ browser }) => {
  const admin = await adminPage(browser);
  const { page } = admin;
  page.on("dialog", (dialog) => void dialog.accept());

  const projectTitle = unique("Review project");
  await captureProject(page, projectTitle);
  await page.getByRole("link", { name: projectTitle }).first().click();
  await page.waitForURL("**/projects/*");

  const productName = unique("Reviewed product");
  await page.getByRole("button", { name: "Add product" }).click();
  const productDialog = page.locator("dialog[open]");
  await productDialog.getByLabel("Name").fill(productName);
  await productDialog.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByRole("link", { name: productName })).toBeVisible();

  await page.getByRole("link", { name: "Research", exact: true }).click();
  await page.waitForURL("**/research");
  await page.getByRole("tab", { name: "Reviews" }).click();

  await page.locator("summary", { hasText: /^Add review$/ }).click();
  await page.locator("#review-product").selectOption({ label: productName });
  await page.locator("#review-title").fill("Independent review");
  await page.locator("#review-source-url").fill("https://example.com/review");
  await page.locator("#review-source-title").fill("Example review");
  await page.locator("#review-publisher").fill("Example publisher");
  await page.locator("#review-retrieved").fill("2026-12-26");
  await page.locator("#review-summary").fill("Strong picture, average sound.");
  await page.locator("#review-observations").fill("Tested in a bright room.");
  await page.locator("#review-limitations").fill("Short test period.");
  await page
    .locator("form")
    .filter({ has: page.locator("#review-title") })
    .locator('button[type="submit"]')
    .click();

  await expect(page.getByText("Independent review", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Example review" })).toBeVisible();
  await expect(page.getByText("Strong picture, average sound.")).toBeVisible();

  await page.getByRole("button", { name: "Edit review title" }).click();
  await page
    .getByRole("textbox", { name: "review title", exact: true })
    .fill("Updated review");
  await page
    .getByRole("textbox", { name: "review title", exact: true })
    .press("Enter");
  await expect(page.getByRole("button", { name: "Edit review title" })).toHaveText(
    "Updated review",
  );

  await page.getByRole("button", { name: "Archive Updated review" }).click();
  await expect(page.getByText("No reviews.", { exact: true })).toBeVisible();

  await admin.context.close();
});

test("agent tokens read context, contribute, propose and can be revoked", async ({
  browser,
  request,
}) => {
  const admin = await adminPage(browser);
  const { page } = admin;
  page.on("dialog", (dialog) => void dialog.accept());

  const agentName = unique("E2E Agent");
  await page.goto(`${APP_URL}/settings/agents`);
  await page.locator("#agent-name").fill(agentName);
  await page.locator("#agent-token-name").fill("E2E token");
  await page.getByRole("button", { name: "Create agent" }).click();
  await expect(page.getByText("Agent token", { exact: true })).toBeVisible();
  const token = (await page.locator("pre").last().textContent())?.trim();
  if (!token?.startsWith("keari_agent_")) throw new Error(`No agent token in page: ${token}`);

  const projectTitle = unique("Agent project");
  await page.goto(APP_URL);
  await captureProject(page, projectTitle);
  await page.getByRole("link", { name: projectTitle }).first().click();
  await page.waitForURL("**/projects/*");
  const projectId = page.url().split("/projects/")[1];
  const projectUrl = page.url();

  const productName = unique("Agent-visible product");
  await page.getByRole("button", { name: "Add product" }).click();
  const productDialog = page.locator("dialog[open]");
  await productDialog.getByLabel("Name").fill(productName);
  await productDialog.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByRole("link", { name: productName })).toBeVisible();

  await page.getByRole("button", { name: "Share", exact: true }).click();
  await page.locator("#share-user").selectOption({ label: `${agentName} (agent)` });
  await page.locator("#share-role").selectOption("researcher");
  await page.getByRole("button", { name: "Add to project" }).click();
  await page.getByRole("button", { name: "Close" }).click();

  const headers = { Authorization: `Bearer ${token}` };
  const contextResponse = await request.get(`${APP_URL}/api/agent/v1/projects/${projectId}`, {
    headers,
  });
  expect(contextResponse.status()).toBe(200);
  const contextPayload = await contextResponse.json();
  expect(contextPayload.data.project.project.title).toBe(projectTitle);
  expect(contextPayload.data.research).not.toBeNull();
  const productId = contextPayload.data.project.products[0]?.id;
  expect(productId).toBeTruthy();

  const productResponse = await request.post(
    `${APP_URL}/api/agent/v1/projects/${projectId}/products`,
    {
      headers,
      data: { name: "Agent-suggested product", sourceUrl: "https://example.com/agent-product" },
    },
  );
  expect(productResponse.status()).toBe(200);

  const specResponse = await request.post(
    `${APP_URL}/api/agent/v1/projects/${projectId}/specifications`,
    {
      headers,
      data: {
        productId,
        label: "Agent panel",
        value: "OLED",
        source: { url: "https://example.com/agent-source", title: "Agent source" },
      },
    },
  );
  expect(specResponse.status()).toBe(200);

  const forbiddenResponse = await request.post(
    `${APP_URL}/api/agent/v1/projects/${projectId}/requirements`,
    { headers, data: { text: "Agent must not add", moscow: "must" } },
  );
  expect(forbiddenResponse.status()).toBe(404);

  const adminResponse = await request.get(`${APP_URL}/api/v1/settings/agents`);
  expect(adminResponse.status()).toBe(401);

  const mcpTransport = new StreamableHTTPClientTransport(new URL(`${APP_URL}/api/mcp`), {
    requestInit: { headers },
  });
  const mcp = new Client({ name: "keari-e2e", version: "0.1.0" });
  await mcp.connect(mcpTransport);
  const toolList = await mcp.listTools();
  expect(toolList.tools.map((tool) => tool.name)).toEqual(
    expect.arrayContaining([
      "get_project_context",
      "add_research_fact",
      "submit_research_proposal",
    ]),
  );
  const mcpContext = await mcp.callTool({
    name: "get_project_context",
    arguments: { projectId },
  });
  expect(mcpContext.isError).not.toBe(true);
  const mcpContextText = mcpContext.content.find((item) => item.type === "text");
  if (!mcpContextText || mcpContextText.type !== "text") {
    throw new Error("MCP context returned no text");
  }
  expect(JSON.parse(mcpContextText.text).project.project.title).toBe(projectTitle);
  const mcpFact = await mcp.callTool({
    name: "add_research_fact",
    arguments: {
      projectId,
      productId,
      label: "MCP panel",
      value: "QLED",
      source: { url: "https://example.com/mcp-source", title: "MCP source" },
    },
  });
  expect(mcpFact.isError).not.toBe(true);
  const mcpAfter = await mcp.callTool({
    name: "get_project_context",
    arguments: { projectId },
  });
  const mcpAfterText = mcpAfter.content.find((item) => item.type === "text");
  if (!mcpAfterText || mcpAfterText.type !== "text") {
    throw new Error("MCP context returned no text");
  }
  expect(
    JSON.parse(mcpAfterText.text).research.specFields.some(
      (field: { label: string }) => field.label === "MCP panel",
    ),
  ).toBe(true);
  await mcp.close();
  await mcpTransport.close();

  const unauthorizedMcp = await request.post(`${APP_URL}/api/mcp`, {
    headers: { "content-type": "application/json", accept: "application/json" },
    data: "{}",
  });
  expect(unauthorizedMcp.status()).toBe(401);

  const proposalResponse = await request.post(
    `${APP_URL}/api/agent/v1/projects/${projectId}/proposals`,
    {
      headers,
      data: {
        kind: "candidate",
        title: "Agent candidate",
        payload: { name: "Agent candidate product" },
      },
    },
  );
  expect(proposalResponse.status()).toBe(200);

  await page.goto(`${projectUrl}/research`);
  await page.getByRole("tab", { name: "Attention" }).click();
  await expect(page.getByText("Agent candidate", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByText("No pending proposals.")).toBeVisible();
  await page.locator("summary", { hasText: /^History$/ }).click();
  await expect(page.getByText("Accepted", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Product" })).toBeVisible();

  await page.goto(projectUrl);
  await page.goto(`${APP_URL}/settings/agents`);
  await page.getByRole("button", { name: "Revoke" }).click();
  await expect(page.getByText("Revoked", { exact: true })).toBeVisible();

  const revokedResponse = await request.get(
    `${APP_URL}/api/agent/v1/projects/${projectId}`,
    { headers },
  );
  expect(revokedResponse.status()).toBe(401);
  await admin.context.close();
});

test("admins configure role permission collections", async ({ browser }) => {
  const admin = await adminPage(browser);
  const { page } = admin;

  await page.goto(`${APP_URL}/settings/roles`);
  await expect(page.getByRole("heading", { name: "Roles" })).toBeVisible();

  const contributorSection = page.locator("section", {
    has: page.getByRole("heading", { name: "Contributor" }),
  });
  const researchPermission = contributorSection.getByRole("checkbox", {
    name: "Add research/facts/reviews",
  });
  await expect(researchPermission).toBeChecked();
  await researchPermission.uncheck();
  await contributorSection.getByRole("button", { name: "Save" }).click();
  await expect(contributorSection.getByRole("button", { name: "Save" })).toBeEnabled();

  await page.reload();
  const reloadedContributor = page.locator("section", {
    has: page.getByRole("heading", { name: "Contributor" }),
  });
  await expect(
    reloadedContributor.getByRole("checkbox", { name: "Add research/facts/reviews" }),
  ).not.toBeChecked();

  const ownerSection = page.locator("section", {
    has: page.getByRole("heading", { name: "Owner" }),
  });
  await expect(
    ownerSection.getByRole("checkbox", { name: "Add research/facts/reviews" }),
  ).toBeDisabled();

  await admin.context.close();
});
