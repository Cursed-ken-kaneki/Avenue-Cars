import {test} from 'node:test';
import assert from 'node:assert/strict';
import {selectedCars,different,favoritesPage,comparisonPage} from '../public/js/selection-pages.js';
const items=[{id:'one',brand:'Audi',model:'A6',price:10000,year:2013},{id:'two',brand:'BMW',model:'320',price:9000,year:2014}];
const stub=()=>({innerHTML:'',querySelectorAll:()=>[],querySelector:()=>null});
test('Selected cars preserve user order and skip missing records',()=>{
 assert.deepEqual(selectedCars(items,['two','missing','one']).map(c=>c.id),['two','one']);
 assert.equal(different([null,null]),false);
 assert.equal(different([true,false]),true);
});
test('Favorites page contains no catalog filters and only selected cards',()=>{
 globalThis.localStorage={getItem:k=>k==='avenue-listing-favorites'?'["one"]':null};
 const app=stub();favoritesPage(app,items);
 assert.match(app.innerHTML,/Audi/);assert.doesNotMatch(app.innerHTML,/BMW|sr-sidebar|<form/);
 delete globalThis.localStorage;
});
test('Comparison renders selected models and differences control',()=>{
 globalThis.localStorage={getItem:k=>k==='avenue-compare'?'["one","two"]':null};
 const app=stub();comparisonPage(app,items);
 assert.match(app.innerHTML,/Audi/);assert.match(app.innerHTML,/BMW/);assert.match(app.innerHTML,/compare-diff/);assert.match(app.innerHTML,/compare-best/);
 delete globalThis.localStorage;
});
