// Tiered "Ladder" product discount, run by Shopify at checkout (server side, so it cannot be bypassed).
// SKETCH: verify target and output names against the API version your scaffold generates.
//
// The single Keeper is already sold at Rs. 1,249 (5% under its Rs. 1,311 compare-at price), so the
// tier % is measured against the compare-at price, and only the extra gap is discounted.
// Example: 3 vests at 35% => target Rs. 852.15 each => discount on Rs. 1,249 = 31.77%.

const TIERS = [
  { minQty: 3, percent: 35, message: 'Ladder: 35% off 3+ Keepers' },
  { minQty: 2, percent: 31, message: 'Ladder: 31% off 2 Keepers' },
];

export function cartLinesDiscountsGenerateRun(input) {
  if (!input.discount.discountClasses.includes('PRODUCT')) return { operations: [] };

  const lines = input.cart.lines.filter(
    (l) => l.merchandise.__typename === 'ProductVariant' && l.merchandise.product.inLadder
  );
  const qty = lines.reduce((n, l) => n + l.quantity, 0);
  const tier = TIERS.find((t) => qty >= t.minQty);
  if (!tier) return { operations: [] };

  const candidates = lines
    .map((l) => {
      const price = Number(l.cost.amountPerQuantity.amount);
      const compareAt = Number(l.cost.compareAtAmountPerQuantity?.amount ?? price);
      const target = compareAt * (1 - tier.percent / 100);
      const pct = Math.round((1 - target / price) * 10000) / 100; // 2 decimals
      return pct > 0
        ? { message: tier.message, targets: [{ cartLine: { id: l.id } }], value: { percentage: { value: pct } } }
        : null;
    })
    .filter(Boolean);

  return candidates.length
    ? { operations: [{ productDiscountsAdd: { candidates, selectionStrategy: 'ALL' } }] }
    : { operations: [] };
}
