import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import express from 'express';
import { rateLimit } from 'express-rate-limit';

const defaultDatabase = fileURLToPath(new URL('../../data/avenue.sqlite', import.meta.url));
const defaultReceipts = fileURLToPath(new URL('../../data/demo-payments/', import.meta.url));

function receiptValue(value) {
  return String(value ?? 'Не указано').replace(/[\x00-\x1f\x7f]+/g, ' ').slice(0, 500);
}

function receiptText(car, user, id, purchasedAt) {
  return [
    'AVENUE CARS — ТЕСТОВАЯ ОПЛАТА / TESTMAKSE',
    'Деньги не списывались. Автомобиль не куплен на исходной площадке.',
    'Raha ei liikunud. Algses müügikeskkonnas autot ei ostetud.',
    `ID объявления / Kuulutuse ID: ${id}`,
    `Автомобиль / Sõiduk: ${receiptValue(`${car.brand} ${car.model}`)}`,
    `Год / Aasta: ${car.year ?? 'Не указано'}`,
    `Цена объявления / Kuulutuse hind: ${car.price} EUR`,
    `Источник / Allikas: ${receiptValue(car.sourceLabel)}`,
    `Оригинал / Algne kuulutus: ${receiptValue(car.url)}`,
    `Пользователь / Kasutaja: ${receiptValue(user.name)} <${receiptValue(user.email)}>`,
    `Время UTC / Kinnitamise aeg UTC: ${purchasedAt}`,
    'Статус / Staatus: ТЕСТОВОЕ ПОДТВЕРЖДЕНИЕ / TESTKINNITUS',
    ''
  ].join('\n');
}

export function registerDemoCheckout(app, { findListing } = {}) {
  const database = new DatabaseSync(process.env.AVENUE_DB || defaultDatabase);
  const receiptsDirectory = process.env.DEMO_RECEIPTS_DIR || defaultReceipts;

  database.exec(`CREATE TABLE IF NOT EXISTS demo_sales (
    listing_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    purchased_at TEXT NOT NULL,
    receipt_name TEXT NOT NULL,
    vehicle TEXT NOT NULL,
    amount_eur INTEGER NOT NULL
  )`);

  const findSale = database.prepare('SELECT listing_id FROM demo_sales WHERE listing_id = ?');
  const addSale = database.prepare(`INSERT INTO demo_sales
    (listing_id, user_id, purchased_at, receipt_name, vehicle, amount_eur)
    VALUES (?, ?, ?, ?, ?, ?)`);
  const removeSale = database.prepare('DELETE FROM demo_sales WHERE listing_id = ? AND user_id = ?');
  const isSold = id => Boolean(findSale.get(id));

  if (process.env.DEMO_MODE !== '1') return { isSold };

  const limit = rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: true, legacyHeaders: false });
  app.post('/api/demo/checkout', limit, express.json({ limit: '2kb' }), async (req, res) => {
    const user = app.locals.accountUser(req);
    if (!user) return res.status(401).json({ code: 'login_required' });

    const id = req.body?.listingId;
    if (typeof id !== 'string' || !/^[a-f0-9]{24}$/.test(id)) {
      return res.status(400).json({ code: 'invalid_listing' });
    }
    if (isSold(id)) return res.status(409).json({ code: 'already_sold' });

    const car = await findListing(id);
    if (!car || !Number.isSafeInteger(car.price) || car.price <= 0) {
      return res.status(404).json({ code: 'listing_unavailable' });
    }

    const purchasedAt = new Date().toISOString();
    const vehicle = receiptValue(`${car.brand} ${car.model}`);
    const receiptName = `${id}.txt`;
    const destination = join(receiptsDirectory, receiptName);
    const temporary = join(receiptsDirectory, `${id}.${randomUUID()}.tmp`);

    try {
      await mkdir(receiptsDirectory, { recursive: true });
      // The primary key also blocks two simultaneous confirmations of the same listing.
      addSale.run(id, user.id, purchasedAt, receiptName, vehicle, car.price);

      try {
        await writeFile(temporary, receiptText(car, user, id, purchasedAt), {
          flag: 'wx',
          mode: 0o600
        });
        await rename(temporary, destination);
      } catch (error) {
        removeSale.run(id, user.id);
        await rm(temporary, { force: true }).catch(() => {});
        throw error;
      }
    } catch (error) {
      if (['ERR_SQLITE_CONSTRAINT_PRIMARYKEY', 'SQLITE_CONSTRAINT_PRIMARYKEY'].includes(error.code)) {
        return res.status(409).json({ code: 'already_sold' });
      }
      throw error;
    }

    res.status(201).json({
      ok: true,
      vehicle,
      amountEur: car.price,
      purchasedAt,
      receipt: `data/demo-payments/${receiptName}`
    });
  });

  return { isSold };
}
