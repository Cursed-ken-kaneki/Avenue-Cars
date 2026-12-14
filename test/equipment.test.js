import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseEquipment} from '../src/providers/ss-equipment.js';
import {equipmentGroups,normalizeEquipment} from '../public/js/equipment-data.js';
import {equipmentHTML} from '../public/js/equipment-view.js';
import {listingMatches} from '../public/js/listings.js';
test('Selected, unselected and missing options are distinct',()=>{
 const html='<div id="msg_div_spec"><table><td><div class="auto_c_head">Руль</div><b class="auto_c">Регулируемый</b><br>Эл. регулируемый<br></td><td><div class="auto_c_head">Сидения</div>Эл. регулируемые<br></td></table></div>';
 const result=parseEquipment(html);
 assert.equal(result['steering:0'],true);
 assert.equal(result['steering:1'],false);
 assert.equal(result['seats:0'],false);
 assert.equal(result['steering:2'],undefined);
 assert.deepEqual(parseEquipment(''),{});
 assert.equal(equipmentGroups.flatMap(g=>g.items).length,102);
 const rendered=equipmentHTML(result);
 assert.match(rendered,/eq-yes/); assert.match(rendered,/eq-no/); assert.match(rendered,/eq-unknown/);
 assert.deepEqual(normalizeEquipment({'steering:0':true,evil:true}),{'steering:0':true});
});
test('Equipment filters require all selected options to be confirmed',()=>{
 const c={brand:'BMW',model:'5',equipment:{'steering:0':true,'steering:1':false}};
 const f={brands:[],fuels:[],priceMin:0,priceMax:100,priceCeiling:100,kmMin:0,kmMax:100,
        kmCeiling:100,equipment:['steering:0']};
 assert.equal(listingMatches(c,f),true);
 assert.equal(listingMatches(c,{...f,equipment:['steering:1']}),false);
 assert.equal(listingMatches(c,{...f,equipment:['steering:2']}),false);
});

test('All nine equipment categories are initially collapsed and retain all option rows', () => {
  const html = equipmentHTML({'comfort:0': true});
  assert.equal((html.match(/<details class="equipment-group equipment-accordion"/g) || []).length, 9);
  assert.equal((html.match(/<summary>/g) || []).length, 9);
  assert.equal((html.match(/<li class="eq-/g) || []).length, 102);
  assert.doesNotMatch(html, /<details[^>]*\sopen(?:[\s=>])/);
});
