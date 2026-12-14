import { parseEquipment } from './ss-equipment.js';
import { extractFacts, normalizeFacts } from './vehicle-facts.js';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
const base = 'https://www.ss.com';
export function largePhoto(value) {
  if (typeof value !== 'string') return '';
  return /^https:\/\/i\.ss\.com\/gallery\//i.test(value) ? value.replace(/\.(?:th2|t)\.jpg$/i, '.800.jpg') : value;
}
const text = html => String(html || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g,
    ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&euro;|&#8364;/g, '€').replace(/&amp;/g,
    '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
// Keep seller paragraphs readable instead of collapsing them into one line.
const descriptionText = html => String(html || '')
  .replace(/<br\s*\/?>|<\/p>/gi, '\n')
  .split('\n')
  .map(line => text(line))
  .join('\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim();
const numeric = value => {
  const s = String(value || '').replace(/[^\d]/g, '');
  return s ? Number(s) : null;
};
const mileage = value => {
  const v = text(value);
  if (/тыс\.|tūkst\./i.test(v)) {
    const m = v.match(/\d+(?:[.,]\d+)?/);
    return m ? Math.round(Number(m[0].replace(',', '.')) * 1000) : null;
  }
  return /^\s*[\d\s,]+\s*$/.test(v) ? numeric(v) : null;
};
const price = value => /^\s*[\d\s,.]+\s*€\s*$/.test(text(value)) ? numeric(text(value)) : null;
function fuel(value) {
  const v = value.toLowerCase();
  if (/гибрид|hybrid|hibrīd|hübriid/.test(v)) return 'Гибрид';
  if (/дизель|diesel|dīzel|diisel|\d+d\b/.test(v)) return 'Дизель';
  if (/^e$|электр|electric|elektr/.test(v)) return 'Электричество';
  if (/бензин|petrol|gasoline|benzīn|bensiin/.test(v)) return 'Бензин';
  if (/газ|lpg/.test(v)) return 'Газ';
  return '';
}
function transmission(value) {
  if (/ручн|механ|manual|manuāl|manuaal/i.test(value)) return 'Механика';
  if (/автомат|automatic|automāt|automaat/i.test(value)) return 'Автомат';
  return '';
}
export function parseSSList(html, brandHint = '') {
  const items = [];
  for (const row of html.match(/<tr\s+id=["']tr_\d+["'][\s\S]*?<\/tr>/gi) || []) {
    const href = row.match(/href=["'](\/msg\/ru\/transport\/cars\/[^"'<>]+\.html)["']/i)?.[1];
    const rawCells = [...row.matchAll(/<td\b[^>]*class=["']msga2-[^"']+["'][^>]*>([\s\S]*?)<\/td>/gi)].map(m => m[1]);
    if (!href || rawCells.length < 5) continue;
    const cells = rawCells.map(text);
    const [modelCell, yearCell, engine, km, amount] = cells;
    const parts = rawCells[0].split(/<br\s*\/?>/i);
    const brand = parts.length > 1 ? text(parts[0]) : brandHint || href.split('/')[5];
    const model = parts.length > 1 ? text(parts.slice(1).join(' ')) : modelCell;
    const p = price(amount);
    if (!brand || !model || !p) continue; // excludes wanted, rent, exchange and price-on-request rows
    const year = Number(yearCell.match(/\b(?:19|20)\d{2}\b/)?.[0]) || null;
    const img = row.match(/<img\b[^>]*src=["'](https:\/\/i\.ss\.com\/gallery\/[^"']+)["']/i)?.[1] || '';
    const details = text(row.match(/<a\b[^>]*id=["']dm_\d+["'][^>]*>([\s\S]*?)<\/a>/i)?.[1]);
    items.push(normalizeFacts({
      url: base + href,
      brand,
      model,
      year,
      price: p,
      mileage: mileage(km),
      engine,
      fuel: fuel(engine) || fuel(details),
      transmission: transmission(details),
      image: img,
      description: '',
      sellerPreview: details,
      observedAt: new Date().toISOString(),
      ...extractFacts(model + ' ' + details)
    }));
  }
  return items;
}
export function parseSSDetail(html) {
  const field = id => text(html.match(new RegExp('<(?:td|span)\\b[^>]*id=["\\\']tdo_' + id + '["\\\'][^>]*>([\\s\\S]*?)<\\/(?:td|span)>',
          'i'))?.[1]);
  const engine = field(15),
    gear = field(35),
    body = field(32);
  const photoBlock = html.match(/<div\b[^>]*id=["']tr_foto["'][\s\S]*?(?=<div\b[^>]*id=["']tr_cont["'])/i)?.[0] || '';
  const pictures = [...photoBlock.matchAll(/https:\/\/i\.ss\.com\/gallery\/[^"'<>\s]+\.800\.jpg/gi)].map(m => m[0]);
  const sellerText = descriptionText(html.match(/id=["']msg_div_msg["'][^>]*>([\s\S]*?)(?=<table\b[^>]*class=["']options_list)/i)?.[1]).replace(/(?:\+\d{1,3}[- ]?)?\b\d{8,12}\b/g,
      '[контакт скрыт]').replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[контакт скрыт]').slice(0,
      4000);
  return normalizeFacts({
    ...extractFacts(field(31) + ' ' + sellerText),
    equipment: parseEquipment(html),
    color: field(17),
    inspection: field(223),
    gearDetail: gear,
    sellerText,
    year: Number(field(18).match(/\b(?:19|20)\d{2}\b/)?.[0]) || null,
    engine,
    fuel: fuel(engine) || fuel(sellerText),
    transmission: transmission(gear) || transmission(sellerText),
    body,
    mileage: mileage(field(16)),
    price: price(field(8)),
    images: [...new Set(pictures)].slice(0, 12)
  });
}
async function page(url) {
  if (!url.startsWith(base + '/')) throw Error('Invalid public SS URL');
  const {
    stdout
  } = await run('curl', ['--fail', '--silent', '--show-error', '--max-time', '12', '--max-filesize',
        '4500000', '--user-agent', 'AvenueCarsStudentProject/1.0', url], {
    maxBuffer: 4500000
  });
  return stdout;
}
// Only explicit HTTP 404/410 confirms removal; network errors do not.
export async function confirmedRemoved(url) {
  try { await page(url); return false; }
  catch(e) { return /returned error: (404|410)\b/.test(String(e.stderr || e.message)); }
}
const pause = ms => new Promise(r => setTimeout(r, ms));
export async function collectSS(previous = new Map()) {
  const pages = [['', base + '/ru/transport/cars/'], ['Opel', base + '/ru/transport/cars/opel/'],
      ['Ford', base + '/ru/transport/cars/ford/'], ['Volkswagen', base + '/ru/transport/cars/volkswagen/'],
      ['Toyota', base + '/ru/transport/cars/toyota/'], ['Tesla', base + '/ru/transport/cars/tesla/']];
  const collected = [];
  let failures = 0,
    blocked = false;
  for (const [brand, url] of pages) {
    try {
      const rows = parseSSList(await page(url), brand);
      if (!rows.length) failures++;
      collected.push(...rows.slice(0, 25));
    } catch (e) {
      failures++;
      console.error('SS public list:', e.message);
      if (/403|429/.test(e.message)) {
        blocked = true;
        break;
      }
    }
    await pause(700);
  }
  const unique = [...new Map(collected.map(c => [c.url, c])).values()];
  if (!unique.length) throw Error('SS.com temporarily unavailable or page layout changed');
  // Small bounded sample gets real transmission/body attributes, no guessing.
  const incomplete = item => {const prior=previous.get(item.url);return !((item.body||prior?.body)&&(item.transmission||prior?.transmission)&&(item.fuel||prior?.fuel));};
  const sample = unique.filter(incomplete).sort((a,b)=>(Date.parse(previous.get(a.url)?.detailAttemptAt)||0)-(Date.parse(previous.get(b.url)?.detailAttemptAt)||0)).slice(0,25);
  for (const item of blocked ? [] : sample) {
    await pause(700);
    item.detailAttemptAt=new Date().toISOString();
    try {
      const d = parseSSDetail(await page(item.url));
      for (const [k, v] of Object.entries(d)) if (v !== null && v !== '' && (!Array.isArray(v) || v.length)) item[k] = v;
    } catch (e) {
      if (/403|429/.test(e.message)) break;
    }
  }
  return {
    items: unique,
    partial: failures > 0
  };
}
const detailCache = new Map();
let detailBlockedUntil = 0,
  detailInFlight = 0;
export async function enrichSS(item) {
  if (detailCache.has(item.url)) return detailCache.get(item.url);
  if (Date.now() < detailBlockedUntil || detailInFlight >= 2) return {};
  detailInFlight++;
  // One request per uncached detail, bounded cache; no protected endpoints.
  const result = page(item.url).then(parseSSDetail).catch(e => {
    detailCache.delete(item.url);
    if (/403|429/.test(e.message)) detailBlockedUntil = Date.now() + 30 * 60000;
    return {};
  }).finally(() => detailInFlight--);
  if (detailCache.size >= 500) detailCache.delete(detailCache.keys().next().value);
  detailCache.set(item.url, result);
  return result;
}
