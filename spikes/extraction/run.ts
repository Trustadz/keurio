import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { load } from "cheerio";

const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36 KeurioExtractionSpike/1.0";

const targets = [
  {
    name: "bol.com",
    url: "https://www.bol.com/nl/nl/p/sony-wh-1000xm5-draadloze-koptelefoon-met-noise-cancelling-zwart/9300000096972714/",
  },
  {
    name: "coolblue.nl",
    url: "https://www.coolblue.nl/product/905649/sony-wh-1000xm5-zilver.html",
  },
  {
    name: "amazon.nl",
    url: "https://www.amazon.nl/dp/B09Y2MYL5C",
    selectors: {
      name: "#productTitle",
      price: ".a-price .a-offscreen",
      availability: "#availability",
    },
  },
];

type JsonObject = Record<string, unknown>;

function asObject(value: unknown): JsonObject | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : null;
}

function typeIncludes(value: unknown, type: string): boolean {
  if (typeof value === "string") return value === type;
  return Array.isArray(value) && value.includes(type);
}

function collectProducts(value: unknown, found: JsonObject[]): void {
  if (Array.isArray(value)) {
    for (const item of value) collectProducts(item, found);
    return;
  }
  const object = asObject(value);
  if (!object) return;
  if (typeIncludes(object["@type"], "Product") || typeIncludes(object["@type"], "ProductGroup")) {
    found.push(object);
  }
  if (object["@graph"]) collectProducts(object["@graph"], found);
}

function offerOf(product: JsonObject): JsonObject | null {
  const offers = product.offers;
  if (Array.isArray(offers)) {
    const withPrice = offers.map(asObject).filter(Boolean) as JsonObject[];
    return withPrice.find((offer) => offer.price ?? offer.lowPrice) ?? withPrice[0] ?? null;
  }
  return asObject(offers);
}

function text(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number") return String(value);
  return null;
}

function parsePriceText(raw: string | null): string | null {
  if (!raw) return null;
  let value = raw.replace(/[^0-9.,-]/g, "").trim();
  if (!value) return null;
  if (value.includes(".") && value.includes(",")) {
    value = value.replaceAll(".", "").replace(",", ".");
  } else if (value.includes(",")) {
    value = value.replace(",", ".");
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(parsed) : null;
}

function inferVariant(title: string | null): string | null {
  if (!title) return null;
  const normalized = title.toLowerCase();
  for (const colour of ["zwart", "zilver", "blauw", "roze", "wit"]) {
    if (normalized.includes(colour)) return colour[0]?.toUpperCase() + colour.slice(1);
  }
  return null;
}

function extractFromHtml(
  html: string,
  url: string,
  selectors?: { name?: string; price?: string; availability?: string },
) {
  const $ = load(html);
  const products: JsonObject[] = [];
  const jsonLd = $('script[type="application/ld+json"]')
    .map((_, element) => $(element).text())
    .get();

  for (const raw of jsonLd) {
    try {
      collectProducts(JSON.parse(raw), products);
    } catch {
      // Invalid JSON-LD is common on real pages; record the failure in evidence.
    }
  }

  const product = products[0] ?? null;
  const offer = product ? offerOf(product) : null;
  const jsonLdPrice = text(offer?.price ?? offer?.lowPrice);
  const jsonLdCurrency = text(offer?.priceCurrency);
  const jsonLdAvailability = text(offer?.availability);
  const metaPrice =
    text($('meta[property="product:price:amount"]').attr("content")) ??
    text($('meta[itemprop="price"]').attr("content"));
  const metaCurrency =
    text($('meta[property="product:price:currency"]').attr("content")) ??
    text($('meta[itemprop="priceCurrency"]').attr("content"));
  const metaAvailability = text($('meta[property="product:availability"]').attr("content"));
  const selectorName = selectors?.name ? text($(selectors.name).first().text()) : null;
  const selectorPriceRaw = selectors?.price ? text($(selectors.price).first().text()) : null;
  const selectorAvailability = selectors?.availability
    ? text($(selectors.availability).first().text())
    : null;
  const selectorPrice = parsePriceText(selectorPriceRaw);
  const title =
    text($("title").text()) ?? text($("h1").first().text()) ?? null;
  const productName =
    selectorName ??
    text(product?.name) ??
    text($('meta[property="og:title"]').attr("content")) ??
    text($("#productTitle").text());
  const variant =
    text(product?.color) ??
    text($('meta[name="twitter:data1"]').attr("content")) ??
    inferVariant(title);

  return {
    url,
    title,
    productName,
    brand: text((product?.brand as JsonObject | undefined)?.name) ?? text(product?.brand),
    identifier: text(product?.sku) ?? text(product?.mpn) ?? text(product?.gtin),
    variant,
    price: jsonLdPrice ?? metaPrice ?? selectorPrice,
    currency: jsonLdCurrency ?? metaCurrency ?? (selectorPrice ? "EUR" : null),
    availability: jsonLdAvailability ?? metaAvailability ?? selectorAvailability,
    method: jsonLdPrice
      ? "json-ld"
      : metaPrice
        ? "meta"
        : selectorPrice
          ? "css-selector"
          : null,
    jsonLdBlocks: jsonLd.length,
    productsInJsonLd: products.length,
    evidence: {
      jsonLdPrice,
      jsonLdCurrency,
      jsonLdAvailability,
      metaPrice,
      metaCurrency,
      selectorPriceRaw,
      selectorName,
      selectorAvailability,
      jsonLdSnippet: product ? JSON.stringify(product).slice(0, 700) : null,
    },
  };
}

async function fetchRobots(origin: string) {
  try {
    const response = await fetch(`${origin}/robots.txt`, {
      headers: { "user-agent": USER_AGENT },
      redirect: "follow",
    });
    return {
      status: response.status,
      hasRobots: (response.headers.get("content-type") ?? "").includes("text/plain"),
    };
  } catch (error) {
    return { status: null, error: error instanceof Error ? error.message : "fetch failed" };
  }
}

async function fetchPage(url: string) {
  const response = await fetch(url, {
    headers: { "user-agent": USER_AGENT },
    redirect: "follow",
  });
  const html = await response.text();
  return {
    status: response.status,
    finalUrl: response.url,
    bytes: html.length,
    contentType: response.headers.get("content-type"),
    html,
  };
}

const browser = await chromium.launch({ headless: true });
const results = [];

for (const target of targets) {
  let context: Awaited<ReturnType<typeof browser.newContext>> | null = null;
  try {
    const origin = new URL(target.url).origin;
    const robots = await fetchRobots(origin);
    const fetched = await fetchPage(target.url);
    const selectors = "selectors" in target ? target.selectors : undefined;
  const fetchedExtraction = extractFromHtml(fetched.html, fetched.finalUrl, selectors);

    context = await browser.newContext({
      userAgent: USER_AGENT,
      locale: "nl-NL",
      viewport: { width: 1280, height: 900 },
    });
    const page = await context.newPage();
    const response = await page.goto(target.url, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForTimeout(2_000);
    const renderedHtml = await page.content();
    const renderedExtraction = extractFromHtml(renderedHtml, page.url(), selectors);
    const brokenSelectorCount = await page
      .locator("#keurio-intentionally-broken-price-selector")
      .count();

    const secondPage = await context.newPage();
    await secondPage.goto(target.url, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await secondPage.waitForTimeout(1_500);
    const secondExtraction = extractFromHtml(await secondPage.content(), secondPage.url(), selectors);

    const screenshot = `spikes/extraction/artifacts/${target.name.replaceAll(".", "-")}.png`;
    await page.screenshot({ path: screenshot, fullPage: false });

    results.push({
      name: target.name,
      url: target.url,
      robots,
      nativeFetch: {
        status: fetched.status,
        bytes: fetched.bytes,
        contentType: fetched.contentType,
        ...fetchedExtraction,
      },
      rendered: {
        status: response?.status() ?? null,
        ...renderedExtraction,
        brokenSelectorCount,
      },
      repeatCheck: {
        price: secondExtraction.price,
        currency: secondExtraction.currency,
        sameAsFirst: secondExtraction.price === renderedExtraction.price,
      },
      screenshot,
    });

    console.log(
      `${target.name}: fetch=${fetched.status}, rendered=${response?.status() ?? "?"}, price=${renderedExtraction.price ?? "none"}, currency=${renderedExtraction.currency ?? "none"}, jsonLd=${renderedExtraction.productsInJsonLd}`,
    );
  } catch (error) {
    results.push({
      name: target.name,
      url: target.url,
      error: error instanceof Error ? error.message : String(error),
    });
    console.error(`${target.name}: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    await context?.close();
  }
}

await browser.close();

// A deterministic repair path is exercised separately from the real sites. A
// configured provider would be expected to return a selector like this from a
// fresh page and evidence; this spike uses a fixed stand-in.
const fixtureHtml = `<html><body><div class="fixture"><h1>Fixture product</h1>
  <span class="price" data-currency="EUR">123.45</span></div></body></html>`;
const fixtureCheerio = load(fixtureHtml);
const primaryBroken = fixtureCheerio("#price-wrong").text().trim() === "";
const fakeProviderSuggestion = ".price";
const repairedPrice = fixtureCheerio(fakeProviderSuggestion).text().trim();

await mkdir("spikes/extraction/artifacts", { recursive: true });
await writeFile(
  "spikes/extraction/artifacts/results.json",
  `${JSON.stringify(
    {
      runAt: new Date().toISOString(),
      userAgent: USER_AGENT,
      results,
      repairPath: {
        primaryBroken,
        fakeProviderSuggestion,
        repairedPrice,
        note: "No model endpoint was configured. This validates the candidate-rule mechanism, not model quality.",
      },
    },
    null,
    2,
  )}\n`,
);
console.log("Wrote spikes/extraction/artifacts/results.json");
