const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/data.js');
const L = require('../src/stack.js');

test('single vest matches the live single price (Rs. 1,249)', () => {
  const p = L.priceStack(C, 1);
  assert.equal(p.total, 124900);
  assert.equal(p.tier.label, 'Take one');
  assert.equal(p.toNextTier, 1);
});

test('two vests match the live combo price (Rs. 1,799 vs Rs. 2,622)', () => {
  const p = L.priceStack(C, 2);
  assert.equal(p.total, 179900);
  assert.equal(p.compareTotal, 262200);
  assert.equal(p.percentOff, 31);
});

test('three or more vests get 35% off the whole stack', () => {
  assert.equal(L.priceStack(C, 3).total, 255600); // 3 x 1311 x 0.65 = 2556.45 -> Rs. 2,556
  assert.equal(L.priceStack(C, 4).percentOff, 35);
  assert.equal(L.priceStack(C, 4).nextTier, null);
});

test('empty stack is rejected', () => {
  const r = L.validateStack(C, []);
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].code, 'EMPTY');
});

test('missing size is reported per slot', () => {
  const r = L.validateStack(C, [{ colour: 'black', size: 'M' }, { colour: 'green', size: null }]);
  assert.deepEqual(r.errors.map((e) => [e.code, e.slot]), [['NO_SIZE', 1]]);
});

test('sold-out variant is rejected (White / L)', () => {
  const r = L.validateStack(C, [{ colour: 'white', size: 'L' }]);
  assert.equal(r.errors[0].code, 'SOLD_OUT');
});

test('same variant in several slots cannot exceed stock (Green / M has 2)', () => {
  const slots = [1, 2, 3].map(() => ({ colour: 'green', size: 'M' }));
  const r = L.validateStack(C, slots);
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].code, 'OVER_STOCK');
  const ok = L.validateStack(C, slots.slice(0, 2));
  assert.equal(ok.ok, true);
  assert.equal(ok.warnings[0].code, 'LOW_STOCK');
});

test('stack larger than the max is rejected', () => {
  const slots = Array.from({ length: C.maxStack + 1 }, () => ({ colour: 'black', size: 'M' }));
  assert.ok(L.validateStack(C, slots).errors.some((e) => e.code === 'MAX'));
});

test('a 2-vest stack maps to the existing combo product, in either order', () => {
  const a = L.buildCartPayload(C, [{ colour: 'white', size: 'M' }, { colour: 'black', size: 'L' }], 's1');
  const b = L.buildCartPayload(C, [{ colour: 'black', size: 'L' }, { colour: 'white', size: 'M' }], 's1');
  assert.equal(a.strategy, 'combo-product');
  assert.equal(a.comboHandle, 'ribbed-vests-combo-black-white');
  assert.deepEqual(a, b);
  assert.deepEqual(a.selectedOptions, [
    { name: 'Ribbed Vest - Black (Size)', value: 'L' },
    { name: 'Ribbed Vest - White (Size)', value: 'M' },
  ]);
});

test('every unordered colour pair has a combo product', () => {
  const ids = C.colours.map((c) => c.id);
  for (const a of ids) for (const b of ids) assert.ok(C.combos[L.comboKey(a, b)], `${a}+${b}`);
});

test('3-vest stack becomes grouped line items tagged with the stack id', () => {
  const r = L.buildCartPayload(C, [
    { colour: 'black', size: 'M' }, { colour: 'black', size: 'M' }, { colour: 'maroon', size: 'L' },
  ], 'stk_x');
  assert.equal(r.strategy, 'line-items');
  assert.equal(r.body.items.length, 2);
  assert.equal(r.body.items[0].quantity, 2);
  assert.equal(r.body.items[0].properties._stack, 'stk_x');
  assert.equal(r.expectedTotal, 255600);
});

test('invalid stack produces no payload', () => {
  const r = L.buildCartPayload(C, [{ colour: 'maroon', size: 'S' }], 's');
  assert.equal(r.ok, false);
});
