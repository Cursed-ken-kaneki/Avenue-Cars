import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeListing } from '../src/routes/aggregator.js';
import { priceHistoryHTML } from '../public/js/listings.js';
import { estimate } from '../public/js/market-tools.js';

const source = { key: 'sample', domain: 'example.com', label: 'Sample', country: 'Эстония' };
const raw = { url: 'https://example.com/car/1', brand: 'BMW', model: 'X3',
  price: 12000, year: 2016, observedAt: '2026-01-01T10:00:00Z' };

test('The first observed price appears without inventing a past price change', () => {
  const car = normalizeListing(raw, source);
  assert.deepEqual(car.priceHistory, [{ price: 12000, date: raw.observedAt }]);
  assert.match(priceHistoryHTML(car), /Первое наблюдение/);
  assert.match(priceHistoryHTML(car), /Изменений цены пока не зафиксировано/);
  const existing = normalizeListing({ ...raw, priceHistory: [
    { price: 13000, date: raw.observedAt },
    { price: 12000, date: '2026-02-01T10:00:00Z' }
  ] }, source);
  assert.equal(existing.priceHistory.length, 2);
  assert.match(priceHistoryHTML(existing), /Изменение цены/);
});

test('Price analysis compares the same model with spacing differences', () => {
  const car = { ...raw, id: 'one', model: 'XC 90', brand: 'Volvo', mileage: 100000 };
  const peers = [10000, 14000].map((price, i) => ({
    ...car, id: String(i), model: 'XC90', price, year: car.year + 1
  }));
  assert.equal(estimate(car, [car, ...peers]).median, 12000);
  assert.equal(estimate(car, [car, peers[0]]), null);
});
