import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catalogLink, homeCollections } from '../public/js/home.js';

test('Home links encode selected catalog filters', () => {
  const url = new URL(catalogLink({brand:'Bmw',model:'535',priceMax:5000,fuel:'Электричество'}),'http://localhost');
  assert.equal(url.pathname,'/catalog');
  assert.equal(url.searchParams.get('fuel'),'Электричество');
  assert.equal(url.searchParams.get('priceMax'),'5000');
  assert.equal(url.searchParams.get('model'),'535');
});
test('Home collections use real records and sort newest first', () => {
  const rows = [
    {id:'a',price:4000,fuel:'Дизель',observedAt:'2026-01-01'},
    {id:'b',price:15000,fuel:'Электричество',observedAt:'2026-02-01'},
    {id:'c',price:null,fuel:'Бензин'}
  ];
  const result=homeCollections(rows);
  assert.deepEqual(result.newest.map(x=>x.id),['b','a','c']);
  assert.deepEqual(result.affordable.map(x=>x.id),['a']);
  assert.deepEqual(result.electric.map(x=>x.id),['b']);
});
