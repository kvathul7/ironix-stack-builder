/*
 * Stack Builder core logic. No DOM access, so it runs in the browser and under `node --test`.
 * All money values are integers in paise (Rs. 1 = 100 paise), matching Shopify's Ajax API.
 */
(function (root) {
  function findVariant(catalog, colour, size) {
    return catalog.variants.find((v) => v.colour === colour && v.size === size) || null;
  }

  /** The tier with the highest minQty that the quantity reaches, or null for qty 0. */
  function tierFor(catalog, qty) {
    let tier = null;
    for (const t of catalog.tiers) if (qty >= t.minQty) tier = t;
    return tier;
  }

  function nextTierFor(catalog, qty) {
    return catalog.tiers.find((t) => t.minQty > qty) || null;
  }

  function roundRupee(paise) {
    return Math.round(paise / 100) * 100;
  }

  /**
   * Price for a stack of `qty` vests.
   * A fixed price is used when the tier defines one and qty equals that tier exactly
   * (keeps parity with the live single and combo prices). Otherwise percentOff applies to the
   * whole stack.
   */
  function priceStack(catalog, qty) {
    const unitCompare = catalog.product.compareAtPrice;
    const compareTotal = unitCompare * qty;
    const tier = tierFor(catalog, qty);
    const next = nextTierFor(catalog, qty);
    if (!tier) {
      return { qty, tier: null, nextTier: next, compareTotal: 0, total: 0, savings: 0, percentOff: 0, perUnit: 0, toNextTier: next ? next.minQty - qty : 0 };
    }
    let total;
    if (tier.fixedTotalPerSet && qty === tier.minQty) total = tier.fixedTotalPerSet;
    else total = roundRupee(compareTotal * (1 - tier.percentOff / 100));
    const savings = compareTotal - total;
    return {
      qty,
      tier,
      nextTier: next,
      compareTotal,
      total,
      savings,
      percentOff: Math.round((savings / compareTotal) * 100),
      perUnit: roundRupee(total / qty), // display only; the stack total is what gets charged
      toNextTier: next ? next.minQty - qty : 0,
    };
  }

  /**
   * Checks a stack, given as an array of slots { colour, size }.
   * Errors block add-to-cart; warnings are only shown to the customer.
   */
  function validateStack(catalog, slots) {
    const errors = [];
    const warnings = [];
    if (slots.length === 0) errors.push({ code: 'EMPTY', message: 'Add at least one vest to your stack.' });
    if (slots.length > catalog.maxStack) errors.push({ code: 'MAX', message: `A stack can hold up to ${catalog.maxStack} vests.` });

    const demand = new Map(); // variant id -> how many slots want it
    slots.forEach((slot, i) => {
      if (!slot.size) {
        errors.push({ code: 'NO_SIZE', slot: i, message: `Choose a size for vest ${i + 1}.` });
        return;
      }
      const v = findVariant(catalog, slot.colour, slot.size);
      if (!v) {
        errors.push({ code: 'UNKNOWN', slot: i, message: `Vest ${i + 1}: that colour/size does not exist.` });
        return;
      }
      if (v.inventory <= 0) {
        errors.push({ code: 'SOLD_OUT', slot: i, message: `Vest ${i + 1}: ${cap(slot.colour)} / ${slot.size} is sold out.` });
        return;
      }
      demand.set(v.id, (demand.get(v.id) || 0) + 1);
    });

    // Edge case: several slots ask for the same variant and together exceed the stock.
    demand.forEach((want, id) => {
      const v = catalog.variants.find((x) => x.id === id);
      if (want > v.inventory) {
        errors.push({ code: 'OVER_STOCK', variantId: id, message: `Only ${v.inventory} left in ${cap(v.colour)} / ${v.size}; your stack has ${want}.` });
      } else if (v.inventory <= 3) {
        warnings.push({ code: 'LOW_STOCK', variantId: id, message: `Only ${v.inventory} left in ${cap(v.colour)} / ${v.size}.` });
      }
    });

    return { ok: errors.length === 0, errors, warnings };
  }

  /** Key for the existing combo product that matches an unordered colour pair. */
  function comboKey(a, b) {
    return [a, b].sort().join('|');
  }

  /**
   * What would be sent to Shopify. Two strategies:
   *  - exactly 2 vests whose colour pair matches an existing combo product -> add that combo
   *    (the store already prices it, so no discount app is needed)
   *  - anything else -> add the individual variants with a shared `_stack` line property,
   *    and let a tiered discount (Shopify Function or automatic discount) price the cart.
   */
  function buildCartPayload(catalog, slots, stackId) {
    const check = validateStack(catalog, slots);
    if (!check.ok) return { ok: false, errors: check.errors };
    const price = priceStack(catalog, slots.length);

    if (slots.length === 2) {
      const handle = catalog.combos[comboKey(slots[0].colour, slots[1].colour)];
      if (handle) {
        // Combo products use one size option per colour, e.g. "Ribbed Vest - White (Size)".
        const [a, b] = [...slots].sort((x, y) => x.colour.localeCompare(y.colour));
        return {
          ok: true,
          strategy: 'combo-product',
          comboHandle: handle,
          selectedOptions: [
            { name: `Ribbed Vest - ${cap(a.colour)} (Size)`, value: a.size },
            { name: `Ribbed Vest - ${cap(b.colour)} (Size)`, value: b.size },
          ],
          expectedTotal: price.total,
        };
      }
    }

    const lines = new Map();
    slots.forEach((s) => {
      const v = findVariant(catalog, s.colour, s.size);
      lines.set(v.id, (lines.get(v.id) || 0) + 1);
    });
    return {
      ok: true,
      strategy: 'line-items',
      // Body for POST /cart/add.js
      body: {
        items: [...lines].map(([id, quantity]) => ({ id, quantity, properties: { _stack: stackId } })),
      },
      expectedTotal: price.total,
    };
  }

  function formatINR(paise) {
    return 'Rs. ' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function cap(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  const api = { findVariant, tierFor, nextTierFor, priceStack, validateStack, buildCartPayload, comboKey, formatINR };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StackLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
