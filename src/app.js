/* UI layer for the Stack Builder prototype. Business rules live in stack.js. */
(function () {
  const C = window.IRONIX_CATALOG;
  const L = window.StackLogic;
  const $ = (id) => document.getElementById(id);

  const CART_KEY = 'ironix-demo-cart';
  const state = {
    // Start with one vest, size not chosen yet: a common real-world starting point.
    slots: [{ colour: 'black', size: null }],
    cart: loadCart(),
    showErrors: false,
  };

  // ---------- rendering ----------
  function vestSVG(colour, small) {
    const fill = C.colours.find((c) => c.id === colour).swatch;
    const stroke = colour === 'white' ? '#bdb6a8' : 'rgba(255,255,255,.15)';
    return `<svg class="vest${small ? ' small' : ''}" viewBox="0 0 120 150" aria-hidden="true">
      <path d="M38 6c4 18 40 18 44 0l14 4c-4 22 2 34 14 44v90c0 3-2 5-5 5H15c-3 0-5-2-5-5V54C22 44 28 32 24 10z"
        fill="${fill}" stroke="${stroke}" stroke-width="2"/>
      ${[30, 42, 54, 66, 78, 90].map((x) => `<line x1="${x}" y1="${x < 40 || x > 80 ? 60 : 28}" x2="${x}" y2="146" stroke="rgba(0,0,0,.18)" stroke-width="1.2"/>`).join('')}
      <text x="60" y="78" text-anchor="middle" font-size="9" fill="${colour === 'white' ? '#333' : '#c9c9c9'}" font-family="Arial" letter-spacing="2">IRONIX</text>
    </svg>`;
  }

  function renderLadder() {
    const qty = state.slots.length;
    const current = L.tierFor(C, qty);
    $('ladder').innerHTML = C.tiers
      .map((t) => {
        const reached = qty >= t.minQty;
        const active = current && current.minQty === t.minQty;
        return `<li class="${reached ? 'reached' : ''} ${active ? 'active' : ''}">
          <span class="step">${t.minQty}${t.minQty === C.tiers[C.tiers.length - 1].minQty ? '+' : ''}</span>
          <span class="t-label">${t.label}</span>
          <span class="t-off">${t.percentOff}% off</span>
        </li>`;
      })
      .join('');
    const p = L.priceStack(C, qty);
    $('nudge').textContent = p.nextTier
      ? `Add ${p.toNextTier} more vest${p.toNextTier > 1 ? 's' : ''} to unlock ${p.nextTier.percentOff}% off the whole stack.`
      : qty >= C.maxStack
      ? `Maximum stack reached (${C.maxStack}).`
      : `Best rate unlocked: ${p.tier.percentOff}% off every vest.`;
  }

  function renderPreview() {
    $('stackPreview').innerHTML = state.slots
      .map((s, i) => `<figure>${vestSVG(s.colour)}<figcaption>${cap(s.colour)} · ${s.size || '<em>size?</em>'}</figcaption></figure>`)
      .join('');
  }

  function renderSlots() {
    const list = $('slots');
    list.innerHTML = '';
    const tpl = $('slotTpl');
    const check = L.validateStack(C, state.slots);

    state.slots.forEach((slot, i) => {
      const li = tpl.content.firstElementChild.cloneNode(true);
      li.querySelector('.slot-title').innerHTML = `${vestSVG(slot.colour, true)} Vest ${i + 1}`;
      const rm = li.querySelector('.remove');
      rm.hidden = state.slots.length === 1;
      rm.addEventListener('click', () => {
        state.slots.splice(i, 1);
        render();
      });

      const sw = li.querySelector('.swatches');
      sw.setAttribute('aria-label', `Colour for vest ${i + 1}`);
      C.colours.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'swatch' + (slot.colour === c.id ? ' on' : '');
        b.style.setProperty('--sw', c.swatch);
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(slot.colour === c.id));
        b.setAttribute('aria-label', c.name);
        b.title = c.name;
        b.addEventListener('click', () => {
          slot.colour = c.id;
          // Edge case: keep the chosen size only if it is in stock in the new colour.
          const v = slot.size && L.findVariant(C, c.id, slot.size);
          if (v && v.inventory <= 0) slot.size = null;
          render();
        });
        sw.appendChild(b);
      });

      const sz = li.querySelector('.sizes');
      sz.setAttribute('aria-label', `Size for vest ${i + 1}`);
      C.sizes.forEach((s) => {
        const v = L.findVariant(C, slot.colour, s);
        const out = !v || v.inventory <= 0;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'size' + (slot.size === s ? ' on' : '') + (out ? ' out' : '');
        b.textContent = s;
        b.disabled = out;
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(slot.size === s));
        b.setAttribute('aria-label', out ? `${s}, sold out` : s);
        b.addEventListener('click', () => {
          slot.size = s;
          render();
        });
        sz.appendChild(b);
      });

      const note = li.querySelector('.slot-note');
      const own = check.errors.filter((e) => e.slot === i);
      const v = slot.size && L.findVariant(C, slot.colour, slot.size);
      if (state.showErrors && own.length) {
        note.textContent = own[0].message;
        note.className = 'slot-note err';
        li.classList.add('invalid');
      } else if (v && v.inventory > 0 && v.inventory <= 3) {
        note.textContent = `Only ${v.inventory} left in this size.`;
        note.className = 'slot-note warn';
      } else {
        note.textContent = '';
      }
      list.appendChild(li);
    });

    $('addSlot').disabled = state.slots.length >= C.maxStack;
    $('addSlot').textContent = state.slots.length >= C.maxStack ? `Stack full (${C.maxStack} max)` : '+ Add another vest';
  }

  function renderSummary() {
    const p = L.priceStack(C, state.slots.length);
    $('summary').innerHTML = `
      <div class="line"><span>${p.qty} vest${p.qty > 1 ? 's' : ''} · ${p.tier ? p.tier.label : ''}</span>
        <s>${L.formatINR(p.compareTotal)}</s></div>
      <div class="line total"><span>Stack price</span><strong>${L.formatINR(p.total)}</strong></div>
      <div class="line save"><span>You save ${L.formatINR(p.savings)} (${p.percentOff}%)</span>
        <span>${L.formatINR(p.perUnit)} / vest</span></div>`;
  }

  function renderMessages() {
    const check = L.validateStack(C, state.slots);
    const items = [];
    if (state.showErrors) check.errors.filter((e) => e.slot === undefined).forEach((e) => items.push(`<li class="err">${e.message}</li>`));
    check.warnings.forEach((w) => items.push(`<li class="warn">${w.message}</li>`));
    $('messages').innerHTML = items.join('');

    const payload = L.buildCartPayload(C, state.slots, 'preview');
    $('payload').textContent = JSON.stringify(payload, null, 2);
  }

  function renderCart() {
    if (!$('cartLines')) return; // inside a Shopify theme the theme's own cart is used
    const count = state.cart.reduce((n, s) => n + s.slots.length, 0);
    $('cartCount').textContent = count;
    if (!state.cart.length) {
      $('cartLines').innerHTML = '<li class="empty">Your cart is empty.</li>';
      $('cartTotal').textContent = '';
      return;
    }
    $('cartLines').innerHTML = state.cart
      .map(
        (s, i) => `<li>
          <div class="cl-vests">${s.slots.map((x) => vestSVG(x.colour, true)).join('')}</div>
          <div class="cl-info">
            <strong>Keeper stack × ${s.slots.length}</strong>
            <span>${s.slots.map((x) => `${cap(x.colour)}/${x.size}`).join(', ')}</span>
            <span class="muted">via ${s.strategy === 'combo-product' ? 'existing combo product' : 'line items + tiered discount'}</span>
          </div>
          <div class="cl-price">${L.formatINR(s.total)}<button class="link" data-rm="${i}">Remove</button></div>
        </li>`
      )
      .join('');
    const total = state.cart.reduce((n, s) => n + s.total, 0);
    $('cartTotal').innerHTML = `<span>Subtotal</span><strong>${L.formatINR(total)}</strong>`;
    $('cartLines').querySelectorAll('[data-rm]').forEach((b) =>
      b.addEventListener('click', () => {
        state.cart.splice(Number(b.dataset.rm), 1);
        saveCart();
        renderCart();
      })
    );
  }

  function render() {
    renderLadder();
    renderPreview();
    renderSlots();
    renderSummary();
    renderMessages();
    renderCart();
  }

  // ---------- actions ----------
  $('addSlot').addEventListener('click', () => {
    if (state.slots.length >= C.maxStack) return;
    // Suggest a colour not yet in the stack, which is how people build a rotation.
    const used = new Set(state.slots.map((s) => s.colour));
    const next = (C.colours.find((c) => !used.has(c.id)) || C.colours[0]).id;
    state.slots.push({ colour: next, size: null });
    render();
  });

  $('addToCart').addEventListener('click', async () => {
    const stackId = 'stk_' + Date.now().toString(36);
    const payload = L.buildCartPayload(C, state.slots, stackId);
    if (!payload.ok) {
      state.showErrors = true;
      render();
      const first = document.querySelector('.slot.invalid') || $('messages');
      first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    // Inside a Shopify theme, shopify/assets/stack-builder-cart.js sets IRONIX_CART_ADAPTER,
    // which posts to /cart/add.js. Standalone, the demo keeps a mock cart in localStorage.
    if (window.IRONIX_CART_ADAPTER) {
      const btn = $('addToCart');
      btn.disabled = true;
      btn.textContent = 'Adding…';
      try {
        await window.IRONIX_CART_ADAPTER(payload);
      } catch (err) {
        $('messages').innerHTML = `<li class="err">${err.message || 'Could not add to cart. Please try again.'}</li>`;
        return;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Add stack to cart';
      }
    } else {
      state.cart.push({ id: stackId, slots: state.slots.map((s) => ({ ...s })), total: payload.expectedTotal, strategy: payload.strategy });
      saveCart();
    }
    state.slots = [{ colour: 'black', size: null }];
    state.showErrors = false;
    render();
    if (!window.IRONIX_CART_ADAPTER) openCart();
  });

  function openCart() {
    $('cartDrawer').hidden = false;
    $('scrim').hidden = false;
    $('closeCart').focus();
  }
  function closeCart() {
    $('cartDrawer').hidden = true;
    $('scrim').hidden = true;
    $('cartBtn').focus();
  }
  const on = (id, evt, fn) => $(id) && $(id).addEventListener(evt, fn);
  on('cartBtn', 'click', openCart);
  on('closeCart', 'click', closeCart);
  on('scrim', 'click', closeCart);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('cartDrawer') && !$('cartDrawer').hidden) closeCart();
  });
  on('clearCart', 'click', () => {
    state.cart = [];
    saveCart();
    renderCart();
  });

  // ---------- persistence ----------
  function loadCart() {
    try {
      const c = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      return Array.isArray(c) ? c : [];
    } catch {
      return []; // corrupted storage should never break the page
    }
  }
  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
    } catch {
      /* private mode / quota: cart still works for this session */
    }
  }

  function cap(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  render();
})();
