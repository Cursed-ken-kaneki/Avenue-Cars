import test from 'node:test';
import assert from 'node:assert/strict';
import {profilePage} from '../public/js/profile-page.js';
test('Profile renders favorite car photo and tab navigation',()=>{
 const original=globalThis.localStorage;
 globalThis.localStorage={getItem:k=>k.endsWith('listing-favorites')?'["ss-1"]':null,setItem(){}};
 try{
  const app={innerHTML:'',querySelectorAll:()=>[]};
  profilePage(app,[{id:'ss-1',brand:'BMW',model:'X5',image:'/car.jpg',price:10000}],{name:'Tester',email:'test@example.com'});
  assert.match(app.innerHTML,/src="\/car.jpg"/);
  assert.match(app.innerHTML,/data-profile-tab="history"/);
  assert.match(app.innerHTML,/data-profile-tab="searches"/);
  assert.match(app.innerHTML,/data-profile-tab="alerts"/);
 }finally{globalThis.localStorage=original;}
});
