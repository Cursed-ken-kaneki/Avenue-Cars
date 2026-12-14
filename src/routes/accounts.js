import {openProfileDB} from './profile-db.js';
import {openMySQLProfile} from './mysql-profile.js';
import express from 'express';
import {randomBytes,scrypt as rawScrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {readFile,writeFile,rename} from 'node:fs/promises';
import {rateLimit} from 'express-rate-limit';
const scrypt=promisify(rawScrypt);
const defaultFile=new URL('../../data/accounts.json',import.meta.url);
export function registerAccounts(app,{file=process.env.ACCOUNTS_FILE||defaultFile}={}){
 const mysqlEnabled=file===defaultFile&&Boolean(process.env.MYSQL_URL);
 const storePromise=mysqlEnabled?openMySQLProfile(process.env.MYSQL_URL):Promise.resolve(openProfileDB(file===defaultFile?undefined:':memory:'));
 // Fail visibly on startup if the configured database is unavailable.
 storePromise.catch(error=>console.error('MySQL connection:',error));
 const sessions=new Map(), lifetime=7*86400000;
 let queue=Promise.resolve();
 const load=async()=>{
  const store=await storePromise;
  if(mysqlEnabled)return store.accounts();
  const sql=store.db;
  if(file===defaultFile){
    const rows=sql.prepare('SELECT data FROM accounts').all().map(r=>JSON.parse(r.data));
    if(rows.length)return rows;
  }
  try{return JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code==='ENOENT')return [];throw e;}
 };
 const save=async rows=>{const store=await storePromise;if(mysqlEnabled){await store.addAccount(rows.at(-1));return;}if(file===defaultFile){const insert=store.db.prepare('INSERT OR IGNORE INTO accounts VALUES(?,?,?)');for(const u of rows)insert.run(u.id,u.email,JSON.stringify(u));return;}const target=file instanceof URL?new URL(file.href+'.tmp'):file+'.tmp';await writeFile(target,JSON.stringify(rows,null,2),{mode:0o600});await rename(target,file);};
 const cookie=req=>String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('avenue_session='))?.slice(15);
 const current=req=>{const token=cookie(req),entry=sessions.get(token);if(!entry||entry.expires<Date.now()){sessions.delete(token);return null;}return entry.user;};
 const sign=(req,res,user)=>{for(const [k,v] of sessions)if(v.expires<Date.now())sessions.delete(k);const token=randomBytes(32).toString('hex');sessions.set(token,{user,expires:Date.now()+lifetime});res.cookie('avenue_session',token,{httpOnly:true,sameSite:'strict',secure:req.secure||process.env.COOKIE_SECURE==='1',maxAge:lifetime,path:'/'});};
 const publicUser=u=>({id:u.id,name:u.name,email:u.email});
 app.locals.accountUser=current;
 app.use('/api/account',express.json({limit:'256kb'}));
 app.use('/api/account',(req,res,next)=>{res.set('Cache-Control','no-store');if(req.method==='POST'&&!req.is('application/json'))return res.status(415).json({error:'Требуется JSON'});next();});
 const limit=rateLimit({windowMs:15*60000,limit:20,standardHeaders:true,legacyHeaders:false,message:{error:'Слишком много попыток. Попробуйте позже.'}});
 app.get('/api/account/me',(req,res)=>res.json({user:current(req)}));
 app.get('/api/account/state',async(req,res)=>{const u=current(req);if(!u)return res.sendStatus(401);res.json({state:await (await storePromise).read(u.id)});});
 app.post('/api/account/state',express.json({limit:'256kb'}),async(req,res)=>{
   const u=current(req);if(!u)return res.sendStatus(401);
   const state=req.body?.state;
   if(!state||typeof state!=='object'||Array.isArray(state))return res.status(400).json({error:'Неверные данные'});
   await (await storePromise).write(u.id,state);res.json({ok:true});
 });
 app.post('/api/account/register',limit,async(req,res)=>{
  const {name,email,password}=req.body||{}, normalized=typeof email==='string'?email.trim().toLowerCase():'';
  if(typeof name!=='string'||name.trim().length<2||name.length>80||!/^\S+@\S+\.\S+$/.test(normalized)||normalized.length>254||typeof password!=='string'||password.length<8||password.length>128)return res.status(400).json({error:'Введите имя, корректную почту и пароль от 8 символов.'});
  const task=queue.then(async()=>{const rows=await load();if(rows.some(u=>u.email===normalized))return null;const salt=randomBytes(16).toString('hex'),hash=(await scrypt(password,salt,64)).toString('hex');const user={id:randomBytes(16).toString('hex'),name:name.trim(),email:normalized,salt,hash};rows.push(user);try{await save(rows);}catch(error){if(mysqlEnabled&&error.code==='ER_DUP_ENTRY')return null;throw error;}return publicUser(user);});queue=task.catch(()=>{});const user=await task;if(!user)return res.status(409).json({error:'Не удалось зарегистрировать этот адрес.'});sign(req,res,user);res.status(201).json({user});
 });
 app.post('/api/account/login',limit,async(req,res)=>{const {email,password}=req.body||{};if(typeof email!=='string'||typeof password!=='string'||password.length>128)return res.status(400).json({error:'Неверные данные'});const rows=await load(),u=rows.find(x=>x.email===email.trim().toLowerCase());const hash=await scrypt(password,u?.salt||'dummy-salt',64);if(!u||!timingSafeEqual(hash,Buffer.from(u.hash,'hex')))return res.status(401).json({error:'Неверная почта или пароль'});const user=publicUser(u);sign(req,res,user);res.json({user});});
 app.post('/api/account/logout',(req,res)=>{sessions.delete(cookie(req));res.clearCookie('avenue_session',{path:'/',httpOnly:true,sameSite:'strict',secure:req.secure||process.env.COOKIE_SECURE==='1'});res.json({ok:true});});
 return storePromise;
}
