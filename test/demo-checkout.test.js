import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('Demo checkout writes one receipt, hides the listing and remains sold after restart',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'avenue-demo-sale-'));
  const feed=join(dir,'feed.json'),database=join(dir,'profile.sqlite'),receipts=join(dir,'receipts');
  const url='https://www.ss.com/msg/ru/transport/cars/audi/a4/real-listing.html';
  await writeFile(feed,JSON.stringify({items:[{url,brand:'Audi',model:'A4',price:12000,year:2018}]}));
  const env={...process.env,PORT:'31987',DEMO_MODE:'1',MYSQL_URL:'',AVENUE_DB:database,DEMO_RECEIPTS_DIR:receipts,
    SS_FEED_FILE:feed,NPAUTOD_PUBLIC:'0',AUTOPORTAAL_PUBLIC:'0',AUTOPLIUS_PUBLIC:'0',AUTOKE_PUBLIC:'0'};
  const base='http://127.0.0.1:31987';
  async function start(){
    const child=spawn(process.execPath,['server.js'],{cwd:new URL('../',import.meta.url),env,stdio:['ignore','pipe','pipe']});
    await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('server exited');})]);
    return child;
  }
  async function stop(child){child.kill();await once(child,'exit');}
  let child;
  try{
    child=await start();
    const catalog=await (await fetch(base+'/api/listings')).json();
    assert.equal(catalog.items.length,1);
    const id=catalog.items[0].id;
    const request=()=>fetch(base+'/api/demo/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({listingId:id})});
    assert.equal((await request()).status,401);
    const registration=await fetch(base+'/api/account/register',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name:'Teacher',email:'teacher@example.test',password:'long-secure-password'})});
    assert.equal(registration.status,201);
    const cookie=registration.headers.get('set-cookie').split(';')[0];
    const buy=()=>fetch(base+'/api/demo/checkout',{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},
      body:JSON.stringify({listingId:id})});
    const paid=await buy();assert.equal(paid.status,201);
    const confirmation=await paid.json();assert.equal(confirmation.amountEur,12000);
    const duplicate=await buy();
    assert.equal(duplicate.status,409);
    assert.equal((await duplicate.json()).code,'already_sold');
    assert.equal((await (await fetch(base+'/api/listings')).json()).items.length,0);
    assert.equal((await fetch(base+'/api/listings/'+id)).status,404);
    const files=await readdir(receipts);assert.deepEqual(files,[`${id}.txt`]);
    const text=await readFile(join(receipts,files[0]),'utf8');
    assert.match(text,/Audi A4/);assert.match(text,/12000 EUR/);
    assert.match(text,/Деньги не списывались/);
    assert.match(text,/Raha ei liikunud/);
    await stop(child);child=null;
    child=await start();
    assert.equal((await (await fetch(base+'/api/listings')).json()).items.length,0);
    assert.equal((await readdir(receipts)).length,1);
    await stop(child);child=null;
    env.DEMO_MODE='0';
    child=await start();
    assert.equal((await (await fetch(base+'/api/listings')).json()).items.length,0);
    assert.equal((await buy()).status,404);
  }finally{
    if(child)await stop(child);
    await rm(dir,{recursive:true,force:true});
  }
});
