# Price-extraction feasibility spike (M0)

Status: one-off spike, not production monitoring. Run with `npm run spike:extraction`.
It does not write to the Keurio database and is not part of the application image.

Product tested: Sony WH-1000XM5, on 24 December 2026. The target market is the
Netherlands, so Amazon.nl is used as the Dutch Amazon surface.

| Retailer | Product URL | Result |
|---|---|---|
| bol.com | [Sony WH-1000XM5 Zwart](https://www.bol.com/nl/nl/p/sony-wh-1000xm5-draadloze-koptelefoon-met-noise-cancelling-zwart/9300000096972714/) | €229.95, EUR, Zwart, JSON-LD `ProductGroup`; no structured availability |
| Coolblue | [Sony WH-1000XM5 Zilver](https://www.coolblue.nl/product/905649/sony-wh-1000xm5-zilver.html) | €259, EUR, InStock, Zilver, JSON-LD `Product`; SKU 905649 |
| Amazon.nl | [Sony WH-1000XM5 Zwart](https://www.amazon.nl/dp/B09Y2MYL5C) | €201.49, EUR, Zwart, availability text "Nog slechts 3 op voorraad."; no Product JSON-LD, CSS selector required |

## What was tested

- Native `fetch` plus Cheerio, and Playwright Chromium with a Dutch locale, both
  with a normal browser user agent. No login, CAPTCHA, paywall or anti-bot
  circumvention was attempted.
- Product identity, variant, price, currency and availability where available.
- A second fresh page load for a repeat check. All three prices were stable in
  this run.
- A deliberately broken selector; it returned no price, as expected.
- A deterministic repair path using a stand-in provider that proposes a
  different selector. No model endpoint was configured, so this verifies the
  candidate-rule mechanism, not model quality. A real provider, fresh-load
  validation, context checks and evidence storage remain M3 work.

Raw results and screenshots are under `spikes/extraction/artifacts/` (ignored).

## Findings and limitations

- JSON-LD worked for bol.com and Coolblue, but `ProductGroup` on bol.com does not
  expose availability and the product name is not the specific variant name.
  The page title was needed to identify "Zwart".
- Amazon.nl did not expose Product JSON-LD in this run. Its price, title and
  availability needed specific CSS selectors. Amazon selectors are expected to
  change frequently.
- English/US Amazon was not tested because the household focus is the
  Netherlands. This is not a claim of retailer coverage.
- Prices and availability change by session, location, time and experiments. A
  single successful run does not prove reliable daily extraction, and this spike
  did not test rate limits, retries, variation changes, bot challenges or
  identity verification.
- There is no AI configuration in the M0/M1 build, so AI repair and independent
  verification are unmeasured. Manual entry and clear failure states are the
  required fallback until M3.

This supports the planned approach: source-backed extraction first, declarative
CSS/JSON-LD rules where reliable, independent verification for suspicious
changes, and visible manual recovery. It does not establish production support
for any retailer.
