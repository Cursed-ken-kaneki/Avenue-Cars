import {test} from 'node:test';
import assert from 'node:assert/strict';
import {migrateGuest} from '../public/js/profile-migration.js';
import {brandLogo} from '../public/js/brand-logos.js';
import {normalizeListing} from '../src/routes/aggregator.js';
import {listingMatches} from '../public/js/listings.js';
test('Existing favorites, searches and comparison migrate into first account without duplication',()=>{
 const map=new Map([['avenue-listing-favorites','["old","same"]'],['avenue-user-u-listing-favorites','["same","new"]'],['avenue-compare','["a","b"]'],['avenue-searches','[{"params":"brand=BMW","seen":[]}]']]);
 const storage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};
 migrateGuest(storage,'u');migrateGuest(storage,'u');migrateGuest(storage,'other');
 assert.deepEqual(JSON.parse(map.get('avenue-user-u-listing-favorites')),['same','new','old']);
 assert.deepEqual(JSON.parse(map.get('avenue-user-u-compare')),['a','b']);
 assert.equal(map.has('avenue-user-other-listing-favorites'),false);
 assert.equal(JSON.parse(map.get('avenue-user-u-searches')).length,1);
});
test('Every existing catalog brand has bundled image, including spelling aliases',()=>{
 for(const b of ['Audi','Bmw','Fiat','Mercedes','Mini','Opel','Renault','Skoda','Škoda','Toyota','Volkswagen','Volvo'])assert.match(brandLogo(b),/\/assets\/brands\//);
});
test('Incomplete listings are included in explicit unknown category, preserve normalized brand',()=>{
 const source={key:'ss',domain:'ss.com',label:'SS.com',country:'Латвия'};
 const c=normalizeListing({url:'https://www.ss.com/msg/ru/transport/cars/bmw/5/a.html',brand:'Bmw',model:'5',price:10000},source);
 assert.equal(c.brand,'BMW');assert.equal(c.body,'Не указано');assert.equal(c.transmission,'Не указано');
 const f={brands:['Bmw'],fuels:[],body:'Не указано',priceMin:0,priceMax:100000,priceCeiling:100000,kmMin:0,kmMax:1000000,kmCeiling:1000000};
 assert.equal(listingMatches(c,f),true);
 assert.equal(listingMatches(c,{...f,body:'Седан'}),false);
});
