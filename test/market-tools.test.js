import {test} from 'node:test';
import assert from 'node:assert/strict';
import {estimate,payment,recommend} from '../public/js/market-tools.js';
const car={id:'a',price:8000,brand:'BMW',model:'320',year:2015,fuel:'Дизель',mileage:150000};
test('Market estimate needs two comparable cars and ignores unrelated listings',()=>{
 const peers=[9000,10000,12000].map((price,i)=>({...car,id:String(i),price}));
 assert.equal(estimate(car,peers.slice(0,1)),null);
 assert.deepEqual(estimate(car,[...peers,{...car,id:'x',brand:'Audi',price:999}]),{median:10000,count:3,difference:2000,percent:20});
});
test('Loan math handles zero percent and validates down payment',()=>{
 assert.equal(payment(12000,0,0,12).monthly,1000);
 assert.equal(payment(100,101,5,12),null);
 assert.ok(Math.abs(payment(10000,0,6,12).monthly-860.66)<0.02);
});
test('Recommendations respect budget and preferences',()=>{
 assert.deepEqual(recommend([car,{...car,id:'b',price:9000},{...car,id:'c',fuel:'Бензин'}],{budget:8500,fuel:'Дизель'}).map(x=>x.id),['a']);
});
