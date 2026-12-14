import { test } from 'node:test';
import assert from 'node:assert/strict';
import { factoryEquipment } from '../src/providers/factory-equipment.js';
import { parseListingEquipment } from '../src/providers/listing-equipment.js';
import { equipmentHTML } from '../public/js/equipment-view.js';

test('Equipment is taken from labelled listing fields, not ads or language dictionaries', () => {
  const html = '<p>ABS</p><div class="feature-item">Heated seats</div><div class="feature-item">Parking sensors</div>';
  assert.deepEqual(parseListingEquipment('autoplius', html), { 'seats:1': true });
  assert.equal(parseListingEquipment('autoke', html), null);
  const fields = '<ul class="equipmentElement"><li>Parkimisandurid: ees, taga</li></ul>';
  assert.deepEqual(parseListingEquipment('autoportaal', fields), { 'comfort:8': true, 'comfort:9': true });
});

test('Manufacturer references apply to matching variants and stay separate from seller evidence', () => {
  const refs = factoryEquipment({ brand: 'BMW', model: 'X1 xDrive18d', year: 2013 });
  assert.deepEqual(refs.flatMap(r => r.keys), ['exterior:4']);
  assert.deepEqual(factoryEquipment({ brand: 'BMW', model: 'X1 sDrive18d', year: 2013 }), []);
  assert.deepEqual(factoryEquipment({ brand: 'Volvo', model: 'XC60', year: 2020 }), []);
  assert.match(equipmentHTML({}, refs), /<li class="eq-factory">/);
  assert.match(equipmentHTML({}, refs), /0 \/ 102/);
  assert.doesNotMatch(equipmentHTML({ 'exterior:4': true }, refs), /<li class="eq-factory">/);
});
