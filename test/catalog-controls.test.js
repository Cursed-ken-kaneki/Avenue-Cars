import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodyIcon, availableModels } from '../public/js/catalog-controls.js';
import { listingMatches } from '../public/js/listings.js';

test('Body icons differ by vehicle type', () => {
  const values = ['Седан', 'Джип', 'Хэтчбек', 'Купе', 'Кабриолет', 'Универсал', 'Пикап', 'Минивэн'];
  assert.equal(new Set(values.map(bodyIcon)).size, values.length);
  assert.match(bodyIcon(''), /<svg/);
});
test('Model selector is limited to selected brands and filter matches exact model', () => {
  const cars = [{ brand:'BMW', model:'X5' }, { brand:'BMW', model:'320' }, { brand:'Audi', model:'A4' }];
  assert.deepEqual(availableModels(cars,['BMW']), ['320','X5']);
  const filters = { brands:['BMW'], fuels:[], model:'X5', priceMin:0, priceMax:100, priceCeiling:100, kmMin:0, kmMax:100, kmCeiling:100 };
  assert.deepEqual(cars.filter(car => listingMatches(car, filters)), [cars[0]]);
});
