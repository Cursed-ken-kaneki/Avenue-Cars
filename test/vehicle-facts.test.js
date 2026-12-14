import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeFacts,extractFacts} from '../src/providers/vehicle-facts.js';
import {parseSSDetail} from '../src/providers/ss-public.js';
import {translateDescription} from '../src/providers/translation.js';
test('Electric listings and placeholders are normalized',()=>{
 const r=normalizeFacts({engine:'E',fuel:'-',drive:'—',power:'–'});
 assert.equal(r.fuel,'Электричество');
 assert.equal(r.engine,'Электродвигатель');
 assert.equal(r.power,'');
 assert.equal(r.drive,'');
});
test('Explicit vehicle features are extracted',()=>{
 assert.deepEqual(extractFacts('BMW xDrive 225 kW'),{power:'225 кВт',drive:'Полный'});
 assert.deepEqual(extractFacts('ordinary vehicle'),{power:'',drive:''});
 const r=parseSSDetail('<div id="msg_div_msg">225 kW xDrive<table class="options_list"><td id="tdo_17">Чёрный</td><td id="tdo_223">06.2027</td>');
 assert.equal(r.power,'225 кВт');
 assert.equal(r.color,'Чёрный');
 assert.equal(r.inspection,'06.2027');
});
test('Translation auto-detects source and handles unavailable service',async()=>{
 const result=await translateDescription('Auto labā stāvoklī',{url:'http://localhost:5000/translate',
          fetcher:async(url,options)=>{
 const request=JSON.parse(options.body); assert.equal(request.source,'auto'); assert.equal(request.target,'ru');
 return {ok:true,json:async()=>({translatedText:'Автомобиль в хорошем состоянии'})};
 }});
 assert.equal(result.status,'translated');
 assert.equal(await translateDescription('x',{url:''}).then(x=>x.status),'not_configured');
 assert.equal(await translateDescription('x',{url:'http://localhost:5000/translate',fetcher:async()=>{throw Error('offline')}}).then(x=>x.status),
        'unavailable');
});
