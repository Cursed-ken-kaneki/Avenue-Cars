import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import Stripe from 'stripe';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {registerPayments} from '../src/routes/payments.js';

test('Checkout grants the report only after a signed paid webhook and only to its buyer',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'avenue-payments-'));
  const previous={...process.env};
  process.env.AVENUE_DB=join(dir,'payments.sqlite');
  process.env.PUBLIC_ORIGIN='https://avenue.example';
  process.env.STRIPE_WEBHOOK_SECRET='whsec_testing_secret';
  process.env.REPORT_STANDALONE='1';
  delete process.env.MYSQL_URL;
  const app=express();
  app.locals.accountUser=req=>req.get('x-user')==='other'?{id:'other',email:'other@example.com'}:
    req.get('x-user')==='buyer'?{id:'buyer',email:'buyer@example.com'}:null;
  const sessionId='cs_test_report_123';
  const stripe=new Stripe('sk_test_unused');
  stripe.checkout.sessions.create=async()=>({id:sessionId,url:'https://checkout.stripe.com/test'});
  const listingId='a'.repeat(24);
  const paymentRoutes=registerPayments(app,{stripeClient:stripe,findListing:async id=>id===listingId?{
    id,brand:'Audi',model:'A4',price:12000,year:2020,priceHistory:[{date:'2026-01-01',price:12000}]
  }:null});
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  const base=`http://127.0.0.1:${server.address().port}/api/payments`;
  try{
    const checkout=await fetch(base+'/report',{method:'POST',headers:{'Content-Type':'application/json','x-user':'buyer'},body:JSON.stringify({listingId})});
    assert.equal(checkout.status,201);
    assert.equal((await checkout.json()).url,'https://checkout.stripe.com/test');
    assert.equal((await fetch(base+'/report/'+sessionId,{headers:{'x-user':'buyer'}})).status,404);
    assert.equal((await fetch(base+'/report/'+sessionId,{headers:{'x-user':'other'}})).status,404);
    const event=JSON.stringify({id:'evt_123',type:'checkout.session.completed',data:{object:{id:sessionId,payment_status:'paid',metadata:{kind:'avenue_report'}}}});
    assert.equal((await fetch(base+'/webhook',{method:'POST',headers:{'Content-Type':'application/json','stripe-signature':'wrong'},body:event})).status,400);
    const signature=stripe.webhooks.generateTestHeaderString({payload:event,secret:process.env.STRIPE_WEBHOOK_SECRET});
    assert.equal((await fetch(base+'/webhook',{method:'POST',headers:{'Content-Type':'application/json','stripe-signature':signature},body:event})).status,200);
    const report=await fetch(base+'/report/'+sessionId,{headers:{'x-user':'buyer'}});
    assert.equal(report.status,200);
    assert.equal((await report.json()).report.brand,'Audi');
    assert.equal((await fetch(base+'/report/'+sessionId,{headers:{'x-user':'other'}})).status,404);
  }finally{
    await new Promise(resolve=>server.close(resolve));
    paymentRoutes.close();
    await rm(dir,{recursive:true,force:true});
    for(const key of Object.keys(process.env))if(!(key in previous))delete process.env[key];
    Object.assign(process.env,previous);
  }
});
