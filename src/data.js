/*
 * Sample catalogue for the prototype.
 *
 * Modelled on what is publicly visible on ironix.in (27 Nov 2026):
 *  - "The Keeper" ribbed vest in Black, White, Green and Maroon, sizes S-XL
 *  - single vest Rs. 1,249 (regular Rs. 1,311)
 *  - "The Keeper Combo" 2-pack Rs. 1,799 (regular Rs. 2,622), one product per colour pair
 *  - homepage "Ladder": take one 5% off, take two ~30%, take three 35%
 *
 * ASSUMPTIONS (not visible publicly, invented for the demo):
 *  - variant IDs below are fake
 *  - stock levels are invented so the sold-out / low-stock states can be shown
 *  - the price of a 3+ stack is derived from the advertised 35% rate
 */
(function (root) {
  const SIZES = ['S', 'M', 'L', 'XL'];

  const COLOURS = [
    { id: 'black',  name: 'Black',  swatch: '#151515', handle: 'the-keeper' },
    { id: 'white',  name: 'White',  swatch: '#efeae0', handle: 'the-keeper-1' },
    { id: 'green',  name: 'Green',  swatch: '#1f4d3a', handle: 'the-keeper-2' },
    { id: 'maroon', name: 'Maroon', swatch: '#5c1a24', handle: 'the-keeper-3' },
  ];

  // Invented stock: 0 = sold out, 1-3 = "only N left"
  const STOCK = {
    black:  { S: 12, M: 30, L: 25, XL: 9 },
    white:  { S: 4,  M: 18, L: 0,  XL: 6 },   // White / L sold out -> edge case
    green:  { S: 7,  M: 2,  L: 14, XL: 0 },   // Green / M low, Green / XL sold out
    maroon: { S: 0,  M: 11, L: 8,  XL: 3 },
  };

  let fakeId = 50820000000000;
  const variants = [];
  COLOURS.forEach((c) => {
    SIZES.forEach((s) => {
      variants.push({
        id: fakeId++,
        productHandle: c.handle,
        colour: c.id,
        size: s,
        sku: `KPR-${c.id.slice(0, 3).toUpperCase()}-${s}`,
        price: 124900,          // paise, like Shopify's Ajax API
        compareAtPrice: 131100,
        inventory: STOCK[c.id][s],
      });
    });
  });

  // Price ladder. A tier applies to the WHOLE stack once the quantity is reached.
  // `fixedTotal` reproduces a price the store already sells at (the 2-pack combo).
  const TIERS = [
    { minQty: 1, percentOff: 5,  label: 'Take one',   fixedTotalPerSet: 124900 },
    { minQty: 2, percentOff: 31, label: 'Take two',   fixedTotalPerSet: 179900 },
    { minQty: 3, percentOff: 35, label: 'Take three' },
  ];

  // Existing combo products on the live store, one per unordered colour pair.
  // A 2-vest stack can be added to cart as one of these with no new discount logic.
  const COMBOS = {
    'black|black':   'ribbed-vests-combo-black-black',
    'black|white':   'ribbed-vests-combo-black-white',
    'black|green':   'ribbed-vests-combo-green-black',
    'black|maroon':  'ribbed-vests-combo-maroon-black',
    'white|white':   'ribbed-vests-combo-white-white',
    'green|white':   'ribbed-vests-combo-green-white',
    'maroon|white':  'ribbed-vests-combo-white-maroon',
    'green|green':   'ribbed-vests-combo-green-green',
    'green|maroon':  'ribbed-vest-combo-green-maroon',
    'maroon|maroon': 'ribbed-vests-combo-maroon-maroon',
  };

  const CATALOG = {
    product: { title: 'The Keeper Ribbed Vest', compareAtPrice: 131100 },
    sizes: SIZES,
    colours: COLOURS,
    variants,
    tiers: TIERS,
    combos: COMBOS,
    maxStack: 6,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CATALOG;
  else root.IRONIX_CATALOG = CATALOG;
})(typeof window !== 'undefined' ? window : globalThis);
