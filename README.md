# IRONIX: Technical Assessment (Round 02), Athul

**Live demo:** https://kvathul7.github.io/ironix-stack-builder/  
**SEO analysis (PDF):** https://kvathul7.github.io/ironix-stack-builder/docs/IRONIX_SEO_Analysis_Athul.pdf

This repository holds both parts of the assessment:

| Part | Where |
|---|---|
| **01 SEO + AI search audit** (PDF, 3 pages) | [`docs/IRONIX_SEO_Analysis_Athul.pdf`](docs/IRONIX_SEO_Analysis_Athul.pdf) (source: [`docs/seo-analysis.html`](docs/seo-analysis.html)) |
| SEO proof of execution (JSON-LD snippets) | [`seo/snippets/`](seo/snippets), rendered sample in [`seo/examples/`](seo/examples) |
| **02 Custom feature proposals** | [below](#02-two-feature-proposals) |
| **02 Working prototype: "Build Your Stack"** | `index.html`, `src/`, `styles.css`, tests in `test/` |
| Shopify integration code | [`shopify/`](shopify) |

---

## 02 Two feature proposals

### Feature A: "Build Your Stack", a mix-and-match bundle builder (built)

**Problem.** The homepage sells a price ladder ("Take one 5% · Take two 30% · Take three 35% · pair any colourways"). The catalogue cannot express that ladder well:

- The 2-pack exists as **10 separate products** ("The Keeper Combo", one per colour pair). Adding a fifth colour would need 15, a sixth 21. Each one is another near-duplicate URL, which is SEO finding #1 in the audit.
- There is **no way to buy the advertised 3-vest tier** in one step, and nothing shows how close the customer is to the next discount.
- In a combo, both vests are chosen inside one product, which makes it hard to see the full outfit.

**How it works.** One page and one flow. The customer adds vests one at a time and picks a **colour and size per vest**. The ladder lights up as the stack grows, and a nudge says *"Add 1 more vest to unlock 35%"*. Pricing is calculated live: stack price, struck-through regular price, savings and per-vest price. **Add stack to cart** then sends the cheapest valid cart:

- **exactly 2 vests:** mapped to the matching **existing combo product**, in either order (e.g. White + Black → `ribbed-vests-combo-black-white`). This needs no discount app and keeps today's ₹1,799 price.
- **1 or 3+ vests:** individual variants, grouped, with a shared `_stack` line property. A server-side tiered discount prices them (see integration).

**Why it fits IRONIX.** Its whole offer is one hero product in four colours plus a quantity discount. Average order value is the main growth lever, and this feature makes the ladder easy to act on.

### Feature B: "Fit Finder" size recommender (proposed)

**Problem.** The refund policy allows exchanges only within **48 hours**, charges **₹150 per return** and refunds voluntary returns only as **store credit**. A wrong size is costly for the customer and for IRONIX (reverse logistics, COD orders that come back). A ribbed vest is fitted, so the right size depends on chest size and on how snug the customer wants it.

**How it works.** A short drawer on the product page asks for height, weight, chest (optional) and preferred fit (*snug / regular / relaxed*). It returns a size with a reason ("M: your chest of 96 cm sits mid-range for M; choose L for a relaxed fit") and pre-selects that variant. The answers are saved in `localStorage` and can be written to the line item (`_fit_profile`), so support can see the context when an exchange is requested.

**Why it fits IRONIX.** It cuts size exchanges, reduces size anxiety at checkout for COD buyers, and gives the product page a crawlable size table, which also helps the "write the facts down" AI step in the audit. It needs IRONIX's real garment measurements, which are not published, so I chose Feature A for the prototype.

---

## Prototype: run it

No dependencies, no build step. Needs Node 18+ (tested on Node 24).

```bash
git clone <this repo>
cd ironix-stack-builder
npm start          # http://localhost:5173
npm test           # 15 unit tests (pricing, validation, combo mapping, discount function)
```

Opening `index.html` directly also works, because there are no ES modules. The cart is a mock stored in `localStorage`, and **no real orders are placed**.

### Screenshots

| Two vests (maps to the existing combo) | Over-stock edge case | Cart | Mobile |
|---|---|---|---|
| ![](docs/screenshots/03-two-vests.png) | ![](docs/screenshots/04-over-stock.png) | ![](docs/screenshots/05-cart.png) | ![](docs/screenshots/07-mobile.png) |

### Core flow and the edge cases it handles

| Case | Behaviour |
|---|---|
| Size not chosen | "Add to cart" is blocked; the slot is outlined with "Choose a size for vest N." |
| Sold-out variant (sample data: White/L, Green/XL, Maroon/S) | The size button is disabled and struck through. When the colour is switched, an incompatible size is cleared |
| **Same variant in several slots exceeds stock** (Green/M has 2; the stack has 3) | Blocked with "Only 2 left in Green / M; your stack has 3." |
| Low stock (≤3) | "Only N left" warning, without exposing exact stock above the threshold |
| Max stack (6) | The "Add another vest" button is disabled |
| Pair in either order | Black+White and White+Black map to the same combo product |
| Corrupted or unavailable `localStorage` | The cart falls back to empty and the page still works |

Prices reproduce what ironix.in shows: 1 vest ₹1,249 (regular ₹1,311), 2 vests ₹1,799 (regular ₹2,622), 3+ vests 35% off (3 vests = ₹2,556).

### Code map

```
src/data.js     sample catalogue (colours, sizes, invented stock, tiers, combo map)
src/stack.js    pure logic: priceStack, validateStack, buildCartPayload (no DOM, unit-tested)
src/app.js      UI rendering + events; uses window.IRONIX_CART_ADAPTER if a theme provides one
test/           node:test suites
shopify/        theme section, markup snippet, Ajax cart adapter, discount function sketch
```

---

## Shopify integration

1. **Theme section** ([`shopify/sections/stack-builder.liquid`](shopify/sections/stack-builder.liquid)). It builds `window.IRONIX_CATALOG` from **live Liquid data**: the colour products are chosen in the theme editor, the combos come from a collection, and the tiers are section blocks. Merchants can therefore change colours, prices and tiers without code. Exact stock is never printed; it is capped to a "low stock" number.
2. **Assets.** `src/stack.js` → `assets/stack-logic.js`, `src/app.js` → `assets/stack-builder.js`, `styles.css` → `assets/stack-builder.css`, plus [`shopify/assets/stack-builder-cart.js`](shopify/assets/stack-builder-cart.js). When the adapter is present, the UI uses it automatically.
3. **Cart adapter.** For combos, it fetches `/products/<handle>.js`, matches the two size options and adds that variant. For other stacks, it posts the grouped items to `/cart/add.js`. A `422` error (sold out since page load) is shown to the customer. It then refreshes the theme cart drawer, or redirects to `/cart`.
4. **Pricing 1 and 3+ vests.** The tier discount must be applied **server side**, never in the browser:
   - **Recommended:** a Shopify **Discount Function** ([`shopify/extensions/stack-tier-discount/`](shopify/extensions/stack-tier-discount)). It counts lines from products tagged `ladder-eligible` and discounts relative to the compare-at price, because the single vest already includes its 5%. Combo products are excluded. The function is unit-tested here, but it is a *sketch*: scaffold it with the Shopify CLI and check the API version.
   - **No-code alternative:** automatic "amount off products" discounts with minimum quantities. Check how they combine in a test store first.

**Dependencies and setup.** Product metafields `custom.colour_name`, `custom.swatch` and `custom.colour_pair` (on combos); tag `ladder-eligible`; an Online Store 2.0 theme; a custom app for the Discount Function.

**Limitations.**
- The cart-drawer refresh event depends on the theme.
- `/cart/add.js` does not reserve stock, so it can still fail at checkout. This is handled by showing the 422 message.
- The 2-vest price comes from the combo products (₹1,799). The function's 31% tier on two loose singles gives ₹1,809. Align them, either with a fixed-amount tier or by changing the combo price.
- Same-colour combo option names (e.g. Black + Black) should be checked on the live products.
- The variant IDs, stock and colour→handle mapping in `src/data.js` are **sample data**, because product pages and JSON were rate-limited (HTTP 429/403) for automated requests.

---

## Walkthrough (3–5 min screen recording script)

1. *(0:00)* Show the ironix.in ladder and the 10 combo products: that is the problem.
2. *(0:40)* Open the demo. Click **Add stack to cart** with no size selected and show the error.
3. *(1:00)* Choose Black/M, add a vest (White is suggested). Show White/L disabled, choose M. The ladder moves to "Take two", the price is ₹1,799, and the nudge says "add 1 more".
4. *(1:45)* Open the developer view: this pair maps to the existing `ribbed-vests-combo-black-white` product.
5. *(2:15)* Add three Green/M vests: the over-stock error appears. Remove one and add to cart. Show the cart drawer and its persistence after a reload.
6. *(3:00)* Walk through `stack.js`, the tests (`npm test`) and the Shopify section and discount function.

## AI disclosure

I used Claude (Anthropic), via Claude Code, to crawl the public site, draft the documents and write code. I reviewed and tested all of it and can explain every part.
