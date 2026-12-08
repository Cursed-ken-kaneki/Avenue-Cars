import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
test('Демонстрационный сервер: каталог, авторизация и защита оплаты',async()=>{
 const child=spawn(process.execPath,['server.js'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'3197',BASE_URL:'http://localhost:3197',STORAGE:'demo',ADMIN_PASSWORD:'test-only-password',NODE_ENV:'test'},stdio:['ignore','pipe','pipe']});
 try{
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Сервер завершился до запуска');}),new Promise((_,reject)=>{const timer=setTimeout(()=>reject(Error('Тайм-аут запуска')),10000);timer.unref();})]);
 const base='http://localhost:3197';
 let r=await fetch(base+'/api/cars');assert.equal(r.status,200);assert.ok((await r.json()).length>=4);
 r=await fetch(base+'/catalog');assert.equal(r.status,200);assert.match(await r.text(),/Авеню/);
 r=await fetch(base+'/api/admin/purchases');assert.equal(r.status,401);
 r=await fetch(base+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'wrong'})});assert.equal(r.status,401);
 r=await fetch(base+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'test-only-password'})});assert.equal(r.status,200);
 const cookie=r.headers.get('set-cookie').split(';')[0];
 r=await fetch(base+'/api/admin/purchases',{headers:{Cookie:cookie}});assert.equal(r.status,200);assert.ok(Array.isArray(await r.json()));
 r=await fetch(base+'/api/admin/cars',{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:'{}'});assert.equal(r.status,400);
 r=await fetch(base+'/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});assert.equal(r.status,503);
 r=await fetch(base+'/api/missing');assert.equal(r.status,404);assert.match(r.headers.get('content-type'),/json/);
 r=await fetch(base+'/api/admin/cars',{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:'{'});assert.equal(r.status,400);
 r=await fetch(base+'/api/admin/cars',{method:'POST',headers:{Cookie:cookie}});assert.equal(r.status,400);
 const invalidPhoto=new FormData();invalidPhoto.append('photo',new Blob(['not a photo'],{type:'image/png'}),'bad.png');
 r=await fetch(base+'/api/admin/upload',{method:'POST',headers:{Cookie:cookie},body:invalidPhoto});assert.equal(r.status,400);
 r=await fetch(base+'/api/admin/login',{method:'POST',headers:{Origin:'https://untrusted.example','Content-Type':'application/json'},body:'{}'});assert.equal(r.status,403);
 for(const page of ['/','/catalog','/car/1','/services','/reviews','/support','/admin','/success','/style.css','/app.js']){r=await fetch(base+page);assert.equal(r.status,200,page);}
 r=await fetch(base+'/api/admin/logout',{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:'{}'});assert.equal(r.status,200);
 r=await fetch(base+'/api/admin/purchases',{headers:{Cookie:cookie}});assert.equal(r.status,401);
 }finally{child.kill();await once(child,'exit');}
});