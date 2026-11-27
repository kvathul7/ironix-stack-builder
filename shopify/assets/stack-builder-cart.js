/*
 * Shopify cart adapter for the Stack Builder. Replaces the demo's localStorage cart.
 * Uses the public Ajax Cart API, so no app or private token is needed.
 */
(function () {
  const root = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';

  async function resolveComboVariant(handle, selectedOptions) {
    const res = await fetch(`${root}products/${handle}.js`);
    if (!res.ok) throw new Error('This combo is not available right now.');
    const product = await res.json();
    // product.options is in variant option order, e.g. "Ribbed Vest - Black (Size)", "Ribbed Vest - White (Size)".
    const wanted = product.options.map((opt) => {
      const name = typeof opt === 'string' ? opt : opt.name;
      const sel = selectedOptions.find((o) => o.name.toLowerCase() === name.toLowerCase());
      return sel ? sel.value : null;
    });
    // For same-colour combos (e.g. Black + Black) the option names differ by theme setup;
    // verify the option naming on those products before going live.
    const variant = product.variants.find((v) => v.options.every((val, i) => wanted[i] === null || val === wanted[i]));
    if (!variant) throw new Error('That size combination is not offered as a combo.');
    if (!variant.available) throw new Error('That size combination is sold out. Try another size.');
    return variant.id;
  }

  window.IRONIX_CART_ADAPTER = async function (payload) {
    let body;
    if (payload.strategy === 'combo-product') {
      const id = await resolveComboVariant(payload.comboHandle, payload.selectedOptions);
      body = { items: [{ id, quantity: 1 }] };
    } else {
      body = payload.body;
    }

    const res = await fetch(`${root}cart/add.js`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      // 422 = sold out or not enough stock since the page loaded.
      const err = await res.json().catch(() => ({}));
      throw new Error(err.description || err.message || 'Could not add to cart.');
    }

    // Refresh the theme's cart UI. Event names differ per theme, so check the live theme.
    // If there is no drawer, go to the cart page.
    document.dispatchEvent(new CustomEvent('cart:refresh', { bubbles: true }));
    if (!document.querySelector('cart-drawer, #CartDrawer, [data-cart-drawer]')) window.location.href = `${root}cart`;
  };
})();
