import 'dotenv/config';
import express from 'express';
import session from 'express-session';
import {rateLimit} from 'express-rate-limit';
import multer from 'multer';
import mysql from 'mysql2/promise';
import Stripe from 'stripe';
import nodemailer from 'nodemailer';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const runFile=promisify(execFile);
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url)),app=express(),port=Number(process.env.PORT||3000);
const demo=process.env.STORAGE!=='mysql',production=process.env.NODE_ENV==='production',base=process.env.BASE_URL||'http://localhost:'+port;
if(production&&(!process.env.SESSION_SECRET||!process.env.ADMIN_PASSWORD))throw Error('Set SESSION_SECRET and ADMIN_PASSWORD');
await fs.mkdir(path.join(root,'data'),{recursive:true});await fs.mkdir(path.join(root,'uploads'),{recursive:true});
if(process.env.TRUST_PROXY==='1')app.set('trust proxy',1);
const seed=JSON.parse(await fs.readFile(path.join(root,'demo-catalog.json'),'utf8'));
const adminPassword=process.env.ADMIN_PASSWORD||(demo&&!production?'Avenue-Demo-2026':'');
let db,state;
if(!demo){db=await mysql.createPool({host:process.env.MYSQL_HOST,port:Number(process.env.MYSQL_PORT||3306),user:process.env.MYSQL_USER,password:process.env.MYSQL_PASSWORD,database:process.env.MYSQL_DATABASE,connectionLimit:10});
await db.query('CREATE TABLE IF NOT EXISTS support_chats (id VARCHAR(64) PRIMARY KEY, payload JSON NOT NULL)');
await db.query('CREATE TABLE IF NOT EXISTS cars(id INT AUTO_INCREMENT PRIMARY KEY,payload JSON NOT NULL)');
await db.query("CREATE TABLE IF NOT EXISTS purchases(id VARCHAR(64) PRIMARY KEY,car_id INT NOT NULL,amount BIGINT NOT NULL,email VARCHAR(254) NOT NULL,customer VARCHAR(120) NOT NULL,status VARCHAR(24) DEFAULT 'pending',session_id VARCHAR(255),created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,paid_at TIMESTAMP NULL,mail_status VARCHAR(24) DEFAULT 'pending', INDEX(car_id))");
}else{try{state=JSON.parse(await fs.readFile(path.join(root,'data/demo.json'),'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;state={cars:seed,purchases:[]};}}
let saving=Promise.resolve();const save=()=>{const snapshot=JSON.stringify(state);saving=saving.catch(()=>{}).then(async()=>{const f=path.join(root,'data/demo.json');await fs.writeFile(f+'.tmp',snapshot);await fs.rename(f+'.tmp',f);});return saving;};
const parse=p=>typeof p==='string'?JSON.parse(p):p;
const cars=async()=>demo?state.cars:(await db.query('SELECT id,payload FROM cars'))[0].map(r=>({...parse(r.payload),id:r.id}));
const stripe=process.env.STRIPE_SECRET_KEY?new Stripe(process.env.STRIPE_SECRET_KEY):null;
const smtp=process.env.SMTP_HOST?nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),secure:Number(process.env.SMTP_PORT)===465,auth:process.env.SMTP_USER?{user:process.env.SMTP_USER,pass:process.env.SMTP_PASSWORD}:undefined}):null;
async function notify(id){const [rows]=await db.query('SELECT * FROM purchases WHERE id=?',[id]);const p=rows[0];if(!smtp){await db.query("UPDATE purchases SET mail_status='not_configured' WHERE id=?",[id]);return;}try{const c=(await cars()).find(c=>c.id===p.car_id);const text='Заказ '+id+'\nАвтомобиль: '+c?.brand+' '+c?.model+'\nСумма: '+p.amount+' €\nПокупатель: '+p.customer+'\nEmail: '+p.email+'\nДата оплаты: '+p.paid_at;await smtp.sendMail({from:process.env.MAIL_FROM,to:p.email,subject:'Покупка автомобиля подтверждена',text});if(process.env.SALES_EMAIL)await smtp.sendMail({from:process.env.MAIL_FROM,to:process.env.SALES_EMAIL,subject:'Новая покупка '+id,text});await db.query("UPDATE purchases SET mail_status='sent' WHERE id=?",[id]);}catch(e){console.error('Mail:',e.message);await db.query("UPDATE purchases SET mail_status='failed' WHERE id=?",[id]);}}
app.post('/api/webhook',express.raw({type:'application/json'}),async(req,res)=>{if(!stripe||!db||!process.env.STRIPE_WEBHOOK_SECRET)return res.sendStatus(503);let event;try{event=stripe.webhooks.constructEvent(req.body,req.headers['stripe-signature'],process.env.STRIPE_WEBHOOK_SECRET);}catch{return res.sendStatus(400);}const s=event.data.object;if(!s.metadata?.purchaseId&&event.type!=='checkout.session.expired')return res.json({received:true});
if(['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type)&&s.payment_status==='paid'){const conn=await db.getConnection();let changed=false;try{await conn.beginTransaction();const [rows]=await conn.query('SELECT * FROM purchases WHERE id=? FOR UPDATE',[s.metadata?.purchaseId]);const p=rows[0];if(p&&p.status==='pending'&&Number(p.amount)*100===s.amount_total&&s.currency==='eur'&&(!p.session_id||p.session_id===s.id)){await conn.query("UPDATE purchases SET status='paid',paid_at=NOW() WHERE id=?",[p.id]);const [cr]=await conn.query('SELECT payload FROM cars WHERE id=? FOR UPDATE',[p.car_id]);const c=parse(cr[0].payload);c.status='sold';await conn.query('UPDATE cars SET payload=? WHERE id=?',[JSON.stringify(c),p.car_id]);changed=true;}await conn.commit();}catch(e){await conn.rollback();return res.sendStatus(500);}finally{conn.release();}if(changed)await notify(s.metadata.purchaseId);}
if(event.type==='checkout.session.expired')await db.query("UPDATE purchases SET status='expired' WHERE (session_id=? OR id=?) AND status='pending'",[s.id,s.metadata?.purchaseId||'']);
res.json({received:true});});
app.use(express.json({limit:'100kb'}));
app.use((req,res,next)=>{if(['POST','PUT','DELETE'].includes(req.method)&&req.body===undefined)req.body={};next();});
app.use(session({secret:process.env.SESSION_SECRET||randomBytes(32).toString('hex'),resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:'strict',secure:production,maxAge:28800000}}));
app.use((req,res,next)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');if(['POST','PUT','DELETE'].includes(req.method)&&req.headers.origin&&req.headers.origin!==new URL(base).origin)return res.sendStatus(403);next();});
const auth=(req,res,next)=>req.session.admin?next():res.status(401).json({error:'Войдите в админ-панель'});
app.post('/api/requests',rateLimit({windowMs:60000,limit:20}),async(req,res)=>{
 const {carId,customer,email,method,months=36,down=30}=req.body;
 const c=(await cars()).find(c=>c.id===carId&&c.status==='available');
 if(!c||typeof customer!=='string'||!customer.trim()||customer.length>120||typeof email!=='string'||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['full','installments','leasing'].includes(method)||![12,24,36,48,60].includes(months)||![20,30,50].includes(down))return res.status(400).json({error:'Проверьте автомобиль, имя, email и способ оплаты'});
 const p={id:randomBytes(16).toString('hex'),car_id:carId,amount:c.price,customer:customer.trim(),email,status:'request',method,months,down,created_at:new Date().toISOString(),mail_status:'not_configured'};
 if(demo){state.purchases.unshift(p);await save();}else{await db.query('INSERT INTO purchases(id,car_id,amount,email,customer,status,session_id) VALUES(?,?,?,?,?,?,?)',[p.id,carId,c.price,email,p.customer,'request',JSON.stringify({method,months,down})]);}
 res.status(201).json({id:p.id,demo,message:'Заявка принята. Сотрудник согласует оплату и подготовит документы. В деморежиме деньги не списываются.'});
});

// Support conversations are identified by a random bearer token held by the visitor.
const chatLimit=rateLimit({windowMs:60000,limit:60});
async function getChat(id){if(demo)return (state.chats||[]).find(c=>c.id===id);const [rows]=await db.query('SELECT payload FROM support_chats WHERE id=?',[id]);return rows[0]&&parse(rows[0].payload);}
async function putChat(c){if(demo){state.chats ||= [];const i=state.chats.findIndex(x=>x.id===c.id);if(i<0)state.chats.push(c);else state.chats[i]=c;await save();}else await db.query('INSERT INTO support_chats (id,payload) VALUES (?,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload)',[c.id,JSON.stringify(c)]);}
const chatText=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=2000;
app.post('/api/support',chatLimit,async(req,res)=>{if(!chatText(req.body.message))return res.status(400).json({error:'Введите сообщение до 2000 символов.'});const c={id:randomBytes(32).toString('hex'),createdAt:new Date().toISOString(),messages:[{author:'client',text:req.body.message.trim(),at:new Date().toISOString()}]};await putChat(c);res.status(201).json(c);});
app.get('/api/support/:id',chatLimit,async(req,res)=>{if(!/^[a-f0-9]{64}$/.test(req.params.id))return res.sendStatus(404);const c=await getChat(req.params.id);if(!c)return res.sendStatus(404);res.set('Cache-Control','no-store').json(c);});
app.post('/api/support/:id/messages',chatLimit,async(req,res)=>{if(!/^[a-f0-9]{64}$/.test(req.params.id))return res.sendStatus(404);if(!chatText(req.body.message))return res.status(400).json({error:'Введите сообщение до 2000 символов.'});const c=await getChat(req.params.id);if(!c)return res.sendStatus(404);c.messages.push({author:'client',text:req.body.message.trim(),at:new Date().toISOString()});await putChat(c);res.json({ok:true});});
app.get('/api/admin/chats',auth,async(req,res)=>{const chats=demo?(state.chats||[]):(await db.query('SELECT payload FROM support_chats'))[0].map(x=>parse(x.payload));res.set('Cache-Control','no-store').json(chats.sort((a,b)=>b.messages.at(-1).at.localeCompare(a.messages.at(-1).at)));});
app.post('/api/admin/chats/:id/messages',auth,async(req,res)=>{if(!chatText(req.body.message))return res.status(400).json({error:'Введите сообщение до 2000 символов.'});const c=await getChat(req.params.id);if(!c)return res.sendStatus(404);c.messages.push({author:'staff',text:req.body.message.trim(),at:new Date().toISOString()});await putChat(c);res.json({ok:true});});
app.get('/api/config',(req,res)=>res.json({demo,currency:'EUR',country:'EE',payments:!!stripe&&!demo&&!!process.env.STRIPE_WEBHOOK_SECRET,email:!!smtp}));
let ssCache={at:0,items:[]};
app.get('/api/marketplace',async(req,res)=>{try{
 if(Date.now()-ssCache.at>600000){
  const brands=['bmw','audi','volkswagen','volvo','toyota'];
  const responses=await Promise.allSettled(brands.map(brand=>runFile('curl',['-fsSL','--max-time','15',`https://www.ss.com/ru/transport/cars/${brand}/`],{maxBuffer:4000000})));
  const stdout=responses.filter(r=>r.status==='fulfilled').map(r=>r.value.stdout).join('\n');
  const seen=new Set(),items=[];
  for(const row of stdout.match(/<tr id="tr_\d+"[\s\S]*?<\/tr>/g)||[]){
   const href=row.match(/href="(\/msg\/ru\/transport\/cars\/[^"<>]+\.html)"/i)?.[1];
   const description=row.match(/<a[^>]+id="dm_\d+"[^>]*>([\s\S]*?)<\/a>/i)?.[1];
   const cells=[...row.matchAll(/<td class="msga2-[^"]+"[^>]*>([\s\S]*?)<\/td>/gi)].map(m=>m[1].replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;/g,' ').replace(/&euro;|&#8364;/g,'€').trim());
   if(!href||cells.length<5||seen.has(href))continue;
   seen.add(href);
   const segments=href.split('/');
   const imageCandidate=row.match(/<img[^>]+src="([^"]+)"/i)?.[1]||'';
   const image=imageCandidate.startsWith('https://i.ss.com/gallery/')?imageCandidate:'';
   items.push({url:'https://www.ss.com'+href,image,brand:segments[5]?.toUpperCase()||'',model:cells[0],year:cells[1],engine:cells[2],mileage:cells[3],price:cells[4],description:(description||'').replace(/<[^>]*>/g,'').trim()});
  }
  if(!items.length)throw Error('Формат страницы SS.com изменился');ssCache={at:Date.now(),items};
 }
 res.json({source:'SS.com',updatedAt:new Date(ssCache.at).toISOString(),items:ssCache.items});
 }catch(e){console.error('SS.com:',e.message);res.status(502).json({error:'Не удалось загрузить объявления SS.com. Попробуйте позже.'});}});
app.get('/api/cars',async(req,res)=>res.json(await cars()));
app.post('/api/admin/login',rateLimit({windowMs:900000,limit:10}),(req,res)=>{const a=Buffer.from(String(req.body.password||'')),b=Buffer.from(adminPassword);if(!b.length||a.length!==b.length||!timingSafeEqual(a,b))return res.status(401).json({error:'Неверный пароль или ADMIN_PASSWORD не задан'});req.session.regenerate(e=>{if(e)return res.sendStatus(500);req.session.admin=true;res.json({ok:true});});});
app.get('/api/admin/session',auth,(req,res)=>res.json({ok:true}));
app.post('/api/admin/logout',auth,(req,res)=>req.session.destroy(()=>res.json({ok:true})));
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:8*1024*1024,files:1}});
app.post('/api/admin/upload',auth,upload.single('photo'),async(req,res)=>{const b=req.file?.buffer;let ext;if(b?.subarray(0,3).equals(Buffer.from([255,216,255])))ext='jpg';else if(b?.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))ext='png';else return res.status(400).json({error:'Выберите JPG или PNG до 8 МБ'});const name=randomBytes(16).toString('hex')+'.'+ext;await fs.writeFile(path.join(root,'uploads',name),b);res.json({url:'/uploads/'+name});});
app.post('/api/admin/cars',auth,async(req,res)=>{const p=req.body;for(const k of ['brand','model','fuel','transmission','power','description'])if(typeof p[k]!=='string'||p[k].length>2000)return res.status(400).json({error:'Заполните текстовые поля'});if(!p.brand.trim()||!p.model.trim()||!Number.isSafeInteger(p.price)||p.price<=0||p.price>1e9||!Number.isInteger(p.year)||p.year<1900||p.year>2100||!Number.isInteger(p.mileage)||p.mileage<0||!(typeof p.image==='string'&&(/^\/uploads\/[a-f0-9]{32}\.(jpg|png)$/.test(p.image)||/^https:\/\//.test(p.image))))return res.status(400).json({error:'Проверьте цену, год, пробег и фотографию'});const c={...Object.fromEntries(['brand','model','fuel','transmission','power','description','image','price','year','mileage'].map(k=>[k,p[k]])),images:Array.isArray(p.images)?p.images.filter(u=>typeof u==='string'&&(u.startsWith('/uploads/')||u.startsWith('https://'))).slice(0,12):[p.image],featured:!!p.featured,status:'available'};if(demo){c.id=Math.max(0,...state.cars.map(c=>c.id))+1;state.cars.push(c);await save();}else{const [r]=await db.query('INSERT INTO cars(payload) VALUES(?)',[JSON.stringify(c)]);c.id=r.insertId;}res.json(c);});
app.post('/api/admin/purchases/:id/confirm',auth,async(req,res)=>{
 if(!demo)return res.status(503).json({error:'Реальная оплата пока не настроена.'});
 const p=state.purchases.find(x=>x.id===req.params.id);
 if(!p)return res.status(404).json({error:'Заявка не найдена.'});
 if(p.method!=='full')return res.status(400).json({error:'Лизинг и рассрочку необходимо согласовать отдельно.'});
 const car=state.cars.find(x=>x.id===p.car_id);
 if(!car||car.status!=='available')return res.status(409).json({error:'Автомобиль недоступен.'});
 if(!['request','awaiting_payment'].includes(p.status))return res.status(409).json({error:'Заявка уже обработана.'});
 if(state.purchases.some(x=>x.id!==p.id&&x.car_id===p.car_id&&x.status==='awaiting_payment'))return res.status(409).json({error:'По автомобилю уже ожидается оплата.'});
 p.payment_token ||= randomBytes(32).toString('hex');p.status='awaiting_payment';p.mail_status='not_configured';await save();
 const url=base+'/demo-payment#'+p.payment_token;
 if(smtp&&process.env.MAIL_FROM){try{await smtp.sendMail({from:process.env.MAIL_FROM,to:p.email,subject:'Демонстрационная оплата автомобиля',text:'Заявка на '+car.brand+' '+car.model+' подтверждена. Деньги не списываются. Ссылка для демонстрационной оплаты: '+url});p.mail_status='sent';}catch(e){console.error('Mail:',e.message);p.mail_status='failed';}await save();}
 res.json({mail_status:p.mail_status,url});
});
app.post('/api/demo-payment',rateLimit({windowMs:60000,limit:20}),async(req,res)=>{
 if(!demo)return res.sendStatus(404);
 const token=req.body.token;if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return res.status(404).json({error:'Ссылка недействительна.'});
 const p=state.purchases.find(x=>x.payment_token===token);if(!p)return res.status(404).json({error:'Ссылка недействительна.'});
 if(p.status==='paid')return res.json({ok:true});
 const car=state.cars.find(x=>x.id===p.car_id);if(p.status!=='awaiting_payment'||!car||car.status!=='available')return res.status(409).json({error:'Заявка больше недоступна.'});
 p.status='paid';p.paid_at=new Date().toISOString();car.status='sold';await save();res.json({ok:true});
});
app.get('/api/admin/purchases',auth,async(req,res)=>res.json(demo?state.purchases.map(({payment_token,...p})=>p):(await db.query('SELECT * FROM purchases ORDER BY created_at DESC'))[0].map(p=>({...p,...(p.status==='request'&&p.session_id?JSON.parse(p.session_id):{})}))));
app.post('/api/admin/purchases/:id/retry-email',auth,async(req,res)=>{if(!db)return res.sendStatus(503);const [rows]=await db.query("SELECT id FROM purchases WHERE id=? AND status='paid'",[req.params.id]);if(!rows.length)return res.sendStatus(404);await notify(req.params.id);res.json({ok:true});});
app.post('/api/checkout',rateLimit({windowMs:60000,limit:10}),async(req,res)=>{if(demo||!stripe||!process.env.STRIPE_WEBHOOK_SECRET)return res.status(503).json({error:'Онлайн-оплата ещё не настроена. Свяжитесь с автосалоном.'});const {carId,email,customer}=req.body;if(!Number.isSafeInteger(carId)||carId<=0)return res.status(400).json({error:'Некорректный автомобиль'});if(typeof email!=='string'||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof customer!=='string'||!customer.trim()||customer.length>120)return res.status(400).json({error:'Укажите имя и корректный email'});const id=randomBytes(16).toString('hex'),conn=await db.getConnection();let c;try{await conn.beginTransaction();const [rows]=await conn.query('SELECT payload FROM cars WHERE id=? FOR UPDATE',[Number(carId)]);c=rows[0]&&parse(rows[0].payload);const [active]=await conn.query("SELECT id FROM purchases WHERE car_id=? AND status IN ('pending','paid')",[Number(carId)]);if(!c||c.status!=='available'||active.length){await conn.rollback();return res.status(409).json({error:'Автомобиль уже зарезервирован или продан'});}await conn.query('INSERT INTO purchases(id,car_id,amount,email,customer) VALUES(?,?,?,?,?)',[id,Number(carId),c.price,email,customer]);await conn.commit();}catch(e){await conn.rollback();throw e;}finally{conn.release();}
try{const s=await stripe.checkout.sessions.create({mode:'payment',customer_email:email,metadata:{purchaseId:id},line_items:[{price_data:{currency:'eur',unit_amount:c.price*100,product_data:{name:c.brand+' '+c.model}},quantity:1}],success_url:base+'/success',cancel_url:base+'/catalog'},{idempotencyKey:id});await db.query('UPDATE purchases SET session_id=? WHERE id=?',[s.id,id]);res.json({url:s.url});}catch(e){if(e.type==='StripeInvalidRequestError'||e.type==='StripeAuthenticationError'){await db.query("UPDATE purchases SET status='failed' WHERE id=? AND status='pending'",[id]);}console.error('Checkout:',e.message);res.status(502).json({error:'Не удалось завершить оформление. Обратитесь в автосалон с номером '+id});}});
app.get('/staff',(req,res)=>res.sendFile(path.join(root,'staff/index.html')));
app.use('/staff-assets',express.static(path.join(root,'staff')));
app.use('/uploads',express.static(path.join(root,'uploads')));app.use(express.static(path.join(root,'public')));
app.use('/api',(req,res)=>res.status(404).json({error:'API маршрут не найден'}));
app.get('/{*path}',(req,res)=>res.sendFile(path.join(root,'public/index.html')));
app.use((err,req,res,next)=>{if(err.type==='entity.parse.failed')return res.status(400).json({error:'Некорректный JSON'});if(err instanceof multer.MulterError)return res.status(400).json({error:'Выберите один файл JPG или PNG до 8 МБ'});console.error(err.message);res.status(500).json({error:'Не удалось выполнить запрос. Попробуйте позже.'});});
app.listen(port,()=>console.log('CarShop '+base+' | storage='+(demo?'demo':'mysql')));
