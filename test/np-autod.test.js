import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNpAutod } from '../src/providers/np-autod.js';

test('NP Autod reads the sale price, deduplicates cards and preserves missing mileage', () => {
  const card = `<section class="similar-car">
    <a class="similar-car__title-car-link" href="https://npautod.ee/en/auto/land-rover-discovery/">Land Rover Discovery</a>
    <div class="similar-car__cost">19&nbsp;999 €</div>
    <div class="similar-car__payment-month">250 € / mo.</div>
  </section>`;
  const items = parseNpAutod(card + card);
  assert.equal(items.length, 1);
  assert.equal(items[0].brand, 'Land Rover');
  assert.equal(items[0].model, 'Discovery');
  assert.equal(items[0].price, 19999);
  assert.equal(items[0].mileage, null);
  assert.throws(() => parseNpAutod('<main></main>'), /no listing cards/);
});
