import test from 'node:test';
import assert from 'node:assert/strict';
import {sortedBodies} from '../public/js/catalog-controls.js';
import {translateET} from '../public/js/et-extra.js';
import {openProfileDB} from '../src/routes/profile-db.js';
test('Body categories sorted by count, unknown always last',()=>{
 assert.deepEqual(sortedBodies(['Купе','Не указано','Седан','Не указано','Седан'].map(body=>({body}))),['Седан','Купе','Не указано']);
});
test('Estonian dynamic labels and gearbox translation',()=>{
 assert.equal(translateET('01 / ПОИСК'),'01 / OTSING');
 assert.equal(translateET('Ручная 5-и ступенчатая'),'5-käiguline manuaal');
 assert.equal(translateET('Автомат 8-и ступенчатая'),'8-käiguline automaat');
 assert.equal(translateET('205 объявлений'),'205 kuulutust');
 assert.match(translateET('Загружена часть объявлений · Обновлено 09.12.2026'),/^Osa kuulutusi laaditud · Uuendatud/);
});
test('SQLite separates persistent states per account',()=>{
 const store=openProfileDB(':memory:');
 store.write('a',{'listing-favorites':['ss-1'],history:['ss-2']});
 store.write('a',{'listing-favorites':[]});
 assert.deepEqual(store.read('a'),{'listing-favorites':[],history:['ss-2']});
 assert.deepEqual(store.read('b'),{});
 store.db.close();
});
