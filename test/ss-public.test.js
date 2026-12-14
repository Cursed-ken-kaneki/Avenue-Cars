import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSSList, parseSSDetail, largePhoto } from '../src/providers/ss-public.js';
test('Public SS list parser maps actual HTML shape and numeric units', () => {
  const row = '<tr id="tr_123"><td><a href="/msg/ru/transport/cars/opel/astra/test.html"><img src="https://i.ss.com/gallery/test.jpg"></a></td><td><a id="dm_123">Manual diesel</a></td><td class="msga2-o pp6">Opel<br>Astra</td><td class="msga2-o pp6">2012</td><td class="msga2-o pp6">1.7D</td><td class="msga2-r pp6">185 тыс.</td><td class="msga2-o pp6">3,900 €</td></tr>';
  const items = parseSSList(row);
  assert.equal(items.length, 1);
  assert.equal(items[0].price, 3900);
  assert.equal(items[0].mileage, 185000);
  assert.equal(items[0].fuel, 'Дизель');
  assert.equal(items[0].transmission, 'Механика');
  assert.equal(parseSSList(row.replace('3,900 €', 'куплю')).length, 0);
});
test('Detail parser reads only visible vehicle data, not protected contact fields', () => {
  const raw = '<td id="tdo_15">2.0 дизель</td><td id="tdo_35">Ручная</td><td id="tdo_32">Универсал</td><td id="tdo_16">205 000</td><span id="tdo_8">4 900 €</span>';
  const d = parseSSDetail(raw);
  assert.equal(d.fuel, 'Дизель');
  assert.equal(d.body, 'Универсал');
  assert.equal(d.mileage, 205000);
  assert.equal(d.price, 4900);
  assert.equal(d.transmission, 'Механика');
});
test('Full-resolution photo URL replaces only SS thumbnail suffix', () => {
  assert.equal(largePhoto('https://i.ss.com/gallery/a/123.th2.jpg'), 'https://i.ss.com/gallery/a/123.800.jpg');
  assert.equal(largePhoto('https://example.com/123.th2.jpg'), 'https://example.com/123.th2.jpg');
});
