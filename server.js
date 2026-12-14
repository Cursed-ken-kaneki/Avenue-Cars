import {registerAccounts} from './src/routes/accounts.js';
import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerAggregator } from './src/routes/aggregator.js';
import { registerPayments } from './src/routes/payments.js';
import { registerDemoCheckout } from './src/routes/demo-checkout.js';

const root=path.dirname(fileURLToPath(import.meta.url));
const app=express();
const port=Number(process.env.PORT||3000);
app.disable('x-powered-by');
app.use((req,res,next)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  next();
});
const profileStore=await registerAccounts(app);
let isSold=()=>false;
const aggregator=registerAggregator(app,{isSold:id=>isSold(id)});
isSold=registerDemoCheckout(app,aggregator).isSold;
registerPayments(app,{...aggregator,mysqlPool:profileStore.pool});
app.get('/api/config',(req,res)=>res.json({mode:'aggregator',currency:'EUR',demoMode:process.env.DEMO_MODE==='1'}));
app.use('/api',(req,res)=>res.status(404).json({error:'Маршрут не найден'}));
app.use(express.static(path.join(root,'public')));
app.get('/pick',(req,res)=>res.redirect('/catalog'));
app.get(['/', '/catalog','/marketplace','/favorites','/listing/:id','/compare','/market','/account','/loan','/admin'],(req,res)=>res.sendFile(path.join(root,
        'public/index.html')));
app.get('/{*path}',(req,res)=>res.status(404).sendFile(path.join(root,'public/index.html')));
app.use((err,req,res,next)=>{console.error(err.message);res.status(500).json({error:'Ошибка сервера'});});
app.listen(port,()=>console.log('Avenue aggregator: http://localhost:'+port));
