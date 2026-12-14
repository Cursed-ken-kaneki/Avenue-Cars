import express from 'express';
import Stripe from 'stripe';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {rateLimit} from 'express-rate-limit';

const sqlitePath = () => process.env.AVENUE_DB || fileURLToPath(new URL('../../data/avenue.sqlite', import.meta.url));

function paymentStore(mysqlPool) {
  if (process.env.MYSQL_URL) {
    // Accounts initializes the schema before this module is registered.
    const pool = mysqlPool;
    return {
      add: async row => { await pool.execute('INSERT INTO payments (id,user_id,listing_id,kind,status,amount_cents,snapshot) VALUES (?,?,?,?,?,?,?)',
        [row.id, row.userId, row.listingId, row.kind, row.status, row.amount, JSON.stringify(row.snapshot)]); },
      paid: async id => { await pool.execute("UPDATE payments SET status='paid' WHERE id=? AND status='pending'", [id]); },
      get: async (id, userId) => { const [rows] = await pool.execute('SELECT * FROM payments WHERE id=? AND user_id=?', [id,userId]); return rows[0] || null; },
      list: async userId => { const [rows] = await pool.execute('SELECT id,listing_id,kind,status,amount_cents,created_at FROM payments WHERE user_id=? ORDER BY created_at DESC LIMIT 50',[userId]); return rows; },
      close: () => {}
    };
  }
  const db = new DatabaseSync(sqlitePath());
  db.exec(`CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, listing_id TEXT NOT NULL,
    kind TEXT NOT NULL, status TEXT NOT NULL, amount_cents INTEGER NOT NULL,
    snapshot TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  ); CREATE INDEX IF NOT EXISTS payments_owner ON payments(user_id,listing_id);`);
  return {
    add: async row => db.prepare('INSERT INTO payments (id,user_id,listing_id,kind,status,amount_cents,snapshot) VALUES (?,?,?,?,?,?,?)')
      .run(row.id,row.userId,row.listingId,row.kind,row.status,row.amount,JSON.stringify(row.snapshot)),
    paid: async id => db.prepare("UPDATE payments SET status='paid' WHERE id=? AND status='pending'").run(id),
    get: async (id,userId) => db.prepare('SELECT * FROM payments WHERE id=? AND user_id=?').get(id,userId),
    list: async userId => db.prepare('SELECT id,listing_id,kind,status,amount_cents,created_at FROM payments WHERE user_id=? ORDER BY created_at DESC LIMIT 50').all(userId),
    close: () => db.close()
  };
}

export function registerPayments(app, {findListing, stripeClient, mysqlPool} = {}) {
  const store = paymentStore(mysqlPool);
  const stripe = stripeClient || (process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null);
  const account = req => app.locals.accountUser(req);
  const price = Number(process.env.REPORT_PRICE_CENTS || 499);
  // The combined VIN report requested by the project owner needs a licensed data provider.
  // A standalone snapshot can only be sold when deliberately enabled and clearly labelled.
  const enabled = Boolean(process.env.REPORT_STANDALONE === '1' && stripe &&
    process.env.STRIPE_WEBHOOK_SECRET && Number.isSafeInteger(price) && price >= 50);

  // Stripe needs the exact request bytes. Register before any JSON parser for this path.
  app.post('/api/payments/webhook', express.raw({type:'application/json',limit:'256kb'}), async (req,res) => {
    if (!enabled) return res.sendStatus(503);
    let event;
    try { event = stripe.webhooks.constructEvent(req.body, req.get('stripe-signature'), process.env.STRIPE_WEBHOOK_SECRET); }
    catch { return res.sendStatus(400); }
    if (['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type)) {
      const session = event.data.object;
      if (session.payment_status === 'paid' && session.metadata?.kind === 'avenue_report' && session.id) {
        await store.paid(session.id);
      }
    }
    res.json({received:true});
  });

  app.use('/api/payments',express.json({limit:'16kb'}));
  app.get('/api/payments/config',(req,res) => res.json({reportEnabled:enabled,reportPriceCents:price,currency:'EUR',externalVinReport:false,carCheckout:false}));
  const limit=rateLimit({windowMs:15*60000,limit:10,standardHeaders:true,legacyHeaders:false});
  app.post('/api/payments/report',limit,async(req,res) => {
    if (!enabled) return res.status(503).json({error:'Оплата пока не настроена.'});
    const user=account(req);
    if (!user) return res.sendStatus(401);
    const listingId=String(req.body?.listingId||'');
    if (!/^[a-f0-9]{24}$/.test(listingId)) return res.sendStatus(400);
    const listing=await findListing(listingId);
    if (!listing || !listing.price) return res.status(404).json({error:'Объявление недоступно.'});
    const origin=process.env.PUBLIC_ORIGIN;
    if (!origin || !/^https:\/\/[^/]+$/.test(origin)) return res.status(503).json({error:'PUBLIC_ORIGIN не настроен.'});
    const session=await stripe.checkout.sessions.create({
      mode:'payment',customer_email:user.email,client_reference_id:user.id,
      line_items:[{price_data:{currency:'eur',unit_amount:price,product_data:{name:'Avenue Cars — снимок объявления и цен',description:'Данные объявления, наблюдавшаяся история цены и рыночная оценка. Без VIN-истории.'}},quantity:1}],
      metadata:{kind:'avenue_report',listingId,userId:user.id},
      success_url:`${origin}/listing/${listingId}?payment=success`,
      cancel_url:`${origin}/listing/${listingId}?payment=cancelled`
    },{idempotencyKey:`report-${user.id}-${listingId}-${Date.now()}`});
    await store.add({id:session.id,userId:user.id,listingId,kind:'avenue_report',status:'pending',amount:price,
      snapshot:{brand:listing.brand,model:listing.model,year:listing.year,mileage:listing.mileage,price:listing.price,
        source:listing.sourceLabel,url:listing.url,observedAt:listing.observedAt,priceHistory:listing.priceHistory}});
    res.status(201).json({url:session.url});
  });
  app.get('/api/payments/mine',async(req,res) => {
    const user=account(req);if(!user)return res.sendStatus(401);
    res.json({items:await store.list(user.id)});
  });
  app.get('/api/payments/report/:sessionId',async(req,res) => {
    const user=account(req);if(!user)return res.sendStatus(401);
    const row=await store.get(req.params.sessionId,user.id);
    if (!row || row.status!=='paid' || row.kind!=='avenue_report') return res.sendStatus(404);
    const snapshot=typeof row.snapshot==='string'?JSON.parse(row.snapshot):row.snapshot;
    res.set('Cache-Control','private, no-store');
    res.json({report:snapshot,createdAt:row.created_at,amountCents:row.amount_cents});
  });
  return {close:store.close};
}
