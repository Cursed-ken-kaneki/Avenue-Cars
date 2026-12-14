import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {registerAccounts} from '../src/routes/accounts.js';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {once} from 'node:events';
test('Account registration, authenticated session, logout and login',async()=>{
 const dir=await mkdtemp(fileURLToPath(new URL('../data/account-test-',import.meta.url)));
 const file=join(dir,'accounts.json'),app=express();registerAccounts(app,{file});
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port+'/api/account/';
 const post=(route,body,cookie='')=>fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
 try{
  const data={name:'Tester',email:'tester@example.com',password:'long-secure-password'};
  const r=await post('register',data);assert.equal(r.status,201);
  const cookie=r.headers.get('set-cookie').split(';')[0];assert.match(r.headers.get('set-cookie'),/HttpOnly/);
  const user=(await r.json()).user;assert.equal(user.email,data.email);assert.equal(user.hash,undefined);
  assert.equal((await (await fetch(base+'me',{headers:{Cookie:cookie}})).json()).user.id,user.id);
  const stored=await readFile(file,'utf8');assert.ok(!stored.includes(data.password));assert.match(stored,/hash/);
  assert.equal((await post('register',data)).status,409);
  assert.equal((await post('login',{...data,password:'incorrect'})).status,401);
  assert.equal((await post('logout',{},cookie)).status,200);
  assert.equal((await (await fetch(base+'me',{headers:{Cookie:cookie}})).json()).user,null);
  assert.equal((await post('login',data)).status,200);
 }finally{server.close();await rm(dir,{recursive:true,force:true});}
});
