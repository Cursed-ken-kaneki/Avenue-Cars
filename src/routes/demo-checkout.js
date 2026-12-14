import {DatabaseSync} from 'node:sqlite';
import {mkdir,rename,writeFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import express from 'express';
import {rateLimit} from 'express-rate-limit';

const databasePath=()=>process.env.AVENUE_DB||fileURLToPath(new URL('../../data/avenue.sqlite',import.meta.url));
const receiptsPath=()=>process.env.DEMO_RECEIPTS_DIR||fileURLToPath(new URL('../../data/demo-payments/',import.meta.url));
const line=value=>String(value??'Не указано').replace(/[\x00-\x1f\x7f]+/g,' ').slice(0,500);

export function registerDemoCheckout(app,{findListing}={}){
  const db=new DatabaseSync(databasePath());
  db.exec(`CREATE TABLE IF NOT EXISTS demo_sales (
    listing_id TEXT PRIMARY KEY, user_id TEXT NOT NULL, purchased_at TEXT NOT NULL,
    receipt_name TEXT NOT NULL, vehicle TEXT NOT NULL, amount_eur INTEGER NOT NULL
  )`);
  const get=db.prepare('SELECT listing_id,user_id,purchased_at,receipt_name,vehicle,amount_eur FROM demo_sales WHERE listing_id=?');
  const insert=db.prepare('INSERT INTO demo_sales (listing_id,user_id,purchased_at,receipt_name,vehicle,amount_eur) VALUES (?,?,?,?,?,?)');
  const remove=db.prepare('DELETE FROM demo_sales WHERE listing_id=? AND user_id=?');
  const isSold=id=>Boolean(get.get(id));
  if(process.env.DEMO_MODE!=='1')return {isSold};
  const limit=rateLimit({windowMs:15*60000,limit:10,standardHeaders:true,legacyHeaders:false});

  app.post('/api/demo/checkout',limit,express.json({limit:'2kb'}),async(req,res)=>{
    const user=app.locals.accountUser(req);
    if(!user)return res.status(401).json({error:'Для проверки войдите в аккаунт.'});
    const id=req.body?.listingId;
    if(typeof id!=='string'||!/^[a-f0-9]{24}$/.test(id))return res.status(400).json({error:'Неверный ID объявления.'});
    if(isSold(id))return res.status(409).json({error:'Автомобиль уже отмечен как проданный.'});
    const car=await findListing(id);
    if(!car||!Number.isSafeInteger(car.price)||car.price<=0)return res.status(404).json({error:'Объявление недоступно.'});

    const purchasedAt=new Date().toISOString();
    const vehicle=line(`${car.brand} ${car.model}`);
    const receiptName=`${id}.txt`;
    const target=join(receiptsPath(),receiptName);
    const temp=join(receiptsPath(),`${id}.${randomUUID()}.tmp`);
    const lines=[
      'AVENUE CARS — УЧЕБНАЯ СИМУЛЯЦИЯ ОПЛАТЫ',
      'Деньги не списывались. Автомобиль не куплен на исходной площадке.',
      `ID объявления: ${id}`,
      `Автомобиль: ${vehicle}`,
      `Год: ${car.year??'Не указано'}`,
      `Стоимость по объявлению: ${car.price} EUR`,
      `Источник: ${line(car.sourceLabel)}`,
      `Ссылка на оригинал: ${line(car.url)}`,
      `Пользователь: ${line(user.name)} <${line(user.email)}>`,
      `Время подтверждения (UTC): ${purchasedAt}`,
      'Статус: ТЕСТОВОЕ ПОДТВЕРЖДЕНИЕ',
      ''
    ];
    try{
      await mkdir(receiptsPath(),{recursive:true});
      // The UNIQUE listing_id constraint is the last line of defense for concurrent requests.
      insert.run(id,user.id,purchasedAt,receiptName,vehicle,car.price);
      try{
        await writeFile(temp,lines.join('\n'),{flag:'wx',mode:0o600});
        await rename(temp,target);
      }catch(error){
        remove.run(id,user.id);
        await rm(temp,{force:true}).catch(()=>{});
        throw error;
      }
    }catch(error){
      if(error.code==='ERR_SQLITE_CONSTRAINT_PRIMARYKEY'||error.code==='SQLITE_CONSTRAINT_PRIMARYKEY')return res.status(409).json({error:'Автомобиль уже отмечен как проданный.'});
      throw error;
    }
    res.status(201).json({ok:true,vehicle,amountEur:car.price,purchasedAt,receipt:`data/demo-payments/${receiptName}`});
  });
  return {isSold};
}
