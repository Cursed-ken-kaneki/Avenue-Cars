import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { catalogs } from '../src/providers/baltic-catalogs.js';
import { loadCatalog, parseCatalog } from '../src/providers/catalog-cache.js';

const [autoportaal, autoplius, autoke] = catalogs;
const script = (value, type) => `<script type="${type}">${JSON.stringify(value)}</script>`;

test('Autoportaal checks the sale currency and odometer units', () => {
  const product = {
    '@type': 'Product', brand: { name: 'Audi' }, model: 'A4',
    offers: [{ priceCurrency: 'EUR', price: 5000, url: 'https://autoportaal.ee/et/kasutatud-autod/123' }],
    mileageFromOdometer: { value: 10000, unitCode: 'SMI' }
  };
  const [car] = parseCatalog(autoportaal, script([product], 'application/ld+json'));
  assert.equal(car.price, 5000);
  assert.equal(car.mileage, null);
  product.offers[0].priceCurrency = 'USD';
  assert.throws(() => parseCatalog(autoportaal, script([product], 'application/ld+json')));
});

test('Autoplius separates full price from monthly and export prices', () => {
  const card = `<a class="announcement-item" href="https://en.autoplius.lt/ads/bmw-x3-321.html">
    <div class="announcement-title">BMW X3</div>
    <div class="announcement-pricing-info"><strong>18 250 €</strong><span>15 083 €</span></div>
    <div class="monthly-payment">299 €</div></a>`;
  const cars = parseCatalog(autoplius, card + card);
  assert.equal(cars.length, 1);
  assert.equal(cars[0].price, 18250);
  assert.equal(cars[0].mileage, null);
});

test('Autoke matches published car links and reads discounted prices', () => {
  const car = { uuid: 'abc-def', brand: 'Volkswagen', model: 'Polo', price: 799, discountedPrice: 499, vehicleType: 'CAR' };
  const html = '<h3 class="listing-title"><a href="/et/auto/vw-polo/abc-def"></a></h3>'
    + script({ response: { b: { content: [car, { ...car, uuid: 'unknown' }, { ...car, vehicleType: 'TRAILER', model: 'Trailer' }] } } }, 'application/json');
  const cars = parseCatalog(autoke, html);
  assert.equal(cars.length, 1);
  assert.equal(cars[0].model, 'Polo');
  assert.equal(cars[0].price, 499);
});

test('A failed catalog refresh preserves the last snapshot', async t => {
  const key = 'refresh-test-' + process.pid;
  const path = new URL('../data/' + key + '-cache.json', import.meta.url);
  const old = { updatedAt: '2020-01-01T00:00:00Z', items: [{ model: 'Polo' }] };
  await writeFile(path, JSON.stringify(old));
  t.after(() => rm(path, { force: true }));
  t.mock.method(globalThis, 'fetch', async () => { throw Error('offline'); });
  const result = await loadCatalog({ ...autoke, key });
  assert.equal(result.state, 'stale');
  assert.deepEqual(result.items, old.items);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(JSON.parse(await readFile(path)), old);
});
