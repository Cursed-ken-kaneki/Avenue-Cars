import { equipmentFor, refreshListingEquipment, scheduleEquipmentRefresh } from '../providers/listing-equipment.js';
import { factoryEquipment } from '../providers/factory-equipment.js';
import { npAutod } from '../providers/np-autod.js';
import { normalizeEquipment } from '../../public/js/equipment-data.js';
import { normalizeFacts, extractFacts } from '../providers/vehicle-facts.js';
import { translateDescription } from '../providers/translation.js';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { collectSS, enrichSS, largePhoto, confirmedRemoved } from '../providers/ss-public.js';
const snapshotURL = new URL('../../data/ss-public-cache.json', import.meta.url);
import { createHash, timingSafeEqual } from 'node:crypto';
import { catalogs } from '../providers/baltic-catalogs.js';
import { loadCatalog } from '../providers/catalog-cache.js';
const sources = [{
  key: 'ss',
  label: 'SS.com',
  domain: 'ss.com',
  country: 'Латвия',
  homepage: 'https://www.ss.com/ru/transport/cars/'
}, npAutod, ...catalogs];
const clean = (value, max = 120) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const integer = (value, max) => Number.isSafeInteger(value) && value >= 0 && value <= max ? value : null;
function https(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password ? u : null;
  } catch {
    return null;
  }
}
const fuelMap = {
  'plug-in hybrid (petrol / electricity)': 'Гибрид',
  'petrol / electricity': 'Гибрид',
  'diesel / electricity': 'Гибрид',
  'petrol / lpg': 'Бензин / газ',
  'electricity': 'Электричество',
  'hybrid_diesel': 'Гибрид',
  'hybrid_electer': 'Гибрид',
  'petrol_gas_lpg': 'Бензин / газ',
  diesel: 'Дизель',
  diisel: 'Дизель',
  dīzelis: 'Дизель',
  бензин: 'Бензин',
  petrol: 'Бензин',
  gasoline: 'Бензин',
  bensiin: 'Бензин',
  benzīns: 'Бензин',
  electric: 'Электричество',
  elekter: 'Электричество',
  hybrid: 'Гибрид',
  hübriid: 'Гибрид',
  hibrīds: 'Гибрид',
  дизель: 'Дизель',
  гибрид: 'Гибрид',
  электро: 'Электричество'
};
const transmissionMap = {
  manual: 'Механика',
  manuaal: 'Механика',
  manuāla: 'Механика',
  механика: 'Механика',
  automatic: 'Автомат',
  automaat: 'Автомат',
  automātiskā: 'Автомат',
  автомат: 'Автомат'
};
const bodyMap = {
  'station wagon': 'Универсал',
  minivan: 'Минивэн',
  'mpv / minivan': 'Минивэн',
  'saloon / sedan': 'Седан',
  'off-road / crossover': 'Кроссовер',
  'minivan / minibus': 'Минивэн',
  'convertible': 'Кабриолет',
  sedan: 'Седан',
  sedaan: 'Седан',
  sedans: 'Седан',
  suv: 'Кроссовер',
  crossover: 'Кроссовер',
  hatchback: 'Хэтчбек',
  kupee: 'Купе',
  coupe: 'Купе',
  wagon: 'Универсал',
  universaal: 'Универсал',
  'седан':'Седан','универсал':'Универсал','хэтчбек':'Хэтчбек','хетчбек':'Хэтчбек','джип':'Кроссовер','внедорожник':'Кроссовер','кроссовер':'Кроссовер','купе':'Купе','кабриолет':'Кабриолет','минивэн':'Минивэн','минивен':'Минивэн','пикап':'Пикап','микроавтобус':'Микроавтобус','фургон':'Фургон','лифтбек':'Лифтбек','hečbeks':'Хэтчбек','universāls':'Универсал','minivens':'Минивэн'
};
function mapped(value, dictionary) {
  const text = clean(value);
  return Object.hasOwn(dictionary, text.toLowerCase()) ? dictionary[text.toLowerCase()] : text;
}
export function normalizeListing(raw, source) {
  if (!raw || typeof raw !== 'object') return null;
  raw = normalizeFacts(raw);
  const url = https(raw.url);
  if (!url || !(url.hostname === source.domain || url.hostname.endsWith('.' + source.domain))) return null;
  if (source.listingPath && !source.listingPath.test(url.pathname)) return null;
  // Accept listing links, not the platform's home page.
  if (source.key === 'ss' && !/^\/msg\//.test(url.pathname)) return null;
  url.hash = '';
  url.search = '';
  const brandRaw=clean(raw.brand),
    brand = ({bmw:'BMW',vw:'Volkswagen',volkswagen:'Volkswagen',mercedes:'Mercedes-Benz','mercedes-benz':'Mercedes-Benz',mercedesbenz:'Mercedes-Benz',mini:'MINI',skoda:'Škoda','škoda':'Škoda',audi:'Audi',fiat:'Fiat',opel:'Opel',ford:'Ford',toyota:'Toyota',volvo:'Volvo',renault:'Renault',tesla:'Tesla'})[brandRaw.toLowerCase()]||brandRaw,
    model = clean(raw.model);
  if (!brand || !model) return null;
  const price = integer(raw.price, 1000000000);
  const year = integer(raw.year, 2100);
  const allPhotos = [...(Array.isArray(raw.images) ? raw.images : []), raw.image].map(u => https(u)?.href).filter(Boolean).map(largePhoto);
  const photoKey = url => url.match(/(\d+)\.800\.jpg$/i)?.[1] || url;
  const photoSeen = new Set();
  const images = allPhotos.filter(url => {
    const key = photoKey(url);
    if (photoSeen.has(key)) return false;
    photoSeen.add(key);
    return true;
  }).slice(0, 20);
  return {
    id: createHash('sha256').update(source.key + ':' + url.href).digest('hex').slice(0, 24),
    source: source.key,
    sourceLabel: source.label,
    country: source.country,
    url: url.href,
    brand,
    model,
    price: price > 0 ? price : null,
    year: year >= 1900 ? year : null,
    mileage: integer(raw.mileage, 10000000),
    fuel: mapped(raw.fuel, fuelMap)||'Не указано',
    transmission: mapped(raw.transmission, transmissionMap)||'Не указано',
    body: mapped(raw.body, bodyMap)||'Не указано',
    power: clean(raw.power),
    engine: clean(raw.engine),
    drive: clean(raw.drive),
    description: clean(raw.description, 4000),
    equipment: normalizeEquipment(raw.equipment),
    sellerText: clean(raw.sellerText || raw.description, 4000),
    sellerPreview: clean(raw.sellerPreview, 4000),
    color: clean(raw.color),
    inspection: clean(raw.inspection),
    gearDetail: clean(raw.gearDetail),
    image: images[0] || '',
    thumbnail: https(raw.thumbnail || raw.image)?.href || '',
    images,
    status: 'available',
    featured: false,
    observedAt: clean(raw.observedAt, 40),
    priceHistory: Array.isArray(raw.priceHistory) && raw.priceHistory.length
      ? raw.priceHistory.filter(x => x && Number.isFinite(x.price) && typeof x.date === 'string').slice(-60)
      : price > 0 && !Number.isNaN(Date.parse(raw.observedAt))
        ? [{ price, date: raw.observedAt }]
        : []
  };
}
let ssRefresh = null,
  lastAttempt = 0;
function startSSRefresh() {
  if (ssRefresh || Date.now() - lastAttempt < 30 * 60000) return;
  lastAttempt = Date.now();
  ssRefresh = (async () => {
    const temp = new URL('../../data/ss-public-cache.tmp', import.meta.url);
    let previous = [];
    try {
      previous = JSON.parse(await readFile(snapshotURL, 'utf8')).items || [];
    } catch {}
    const old = new Map(previous.map(item => [item.url, item]));
    const result = await collectSS(old);
    result.items = result.items.map(item => {
      const prior = old.get(item.url);
      if (!prior || String(prior.brand).toLowerCase() !== String(item.brand).toLowerCase() || String(prior.model).toLowerCase() !== String(item.model).toLowerCase() || prior.year !== item.year) return item;
      for (const field of ['fuel', 'transmission', 'body', 'power', 'drive', 'images',
                'engine', 'sellerText', 'sellerPreview', 'color', 'inspection', 'gearDetail']) if ((!item[field] || !item[field].length) &&
              prior[field]) item[field] = prior[field];
      item.detailAttemptAt ||= prior.detailAttemptAt;
      item.equipment = {...normalizeEquipment(prior.equipment), ...normalizeEquipment(item.equipment)};
      item.priceHistory=[...(Array.isArray(prior.priceHistory)?prior.priceHistory:[])];
      if (!item.priceHistory.length && prior.price > 0 && prior.observedAt) {
        item.priceHistory.push({ price: prior.price, date: prior.observedAt });
      }
      if (item.price > 0 && item.price !== prior.price) {
        item.priceHistory.push({ price: item.price, date: item.observedAt || new Date().toISOString() });
      }
      item.priceHistory=item.priceHistory.slice(-60);
      return item;
    });
    // A sampled or incomplete crawl cannot prove a listing disappeared.
    const incoming = new Set(result.items.map(item => item.url));
    const absent=previous.filter(item=>!incoming.has(item.url));
    // Bounded rotation of older candidates; only confirmed missing pages are dropped.
    const candidates=[...absent].sort((a,b)=>(Date.parse(a.availabilityCheckedAt)||0)-(Date.parse(b.availabilityCheckedAt)||0)).slice(0,5);
    const removed=new Set();
    if(!result.partial)for(const item of candidates){
      if(await confirmedRemoved(item.url))removed.add(item.url);
      else item.availabilityCheckedAt=new Date().toISOString();
    }
    result.items.push(...absent.filter(item=>!removed.has(item.url)));

    await writeFile(temp, JSON.stringify({
      updatedAt: new Date().toISOString(),
      items: result.items,
      partial: result.partial
    }, null, 2));
    await rename(temp, snapshotURL);
  })().catch(e => console.error('SS background:', e.message)).finally(() => ssRefresh = null);
}
async function loadFeed(source) {
  const prefix = source.key.toUpperCase();
  const file = process.env[prefix + '_FEED_FILE'],
    url = process.env[prefix + '_FEED_URL'];
  if (!file && !url && source.key !== 'ss') {
    if (process.env[prefix + '_PUBLIC'] === '0') {
      return { state: 'not_configured', items: [], updatedAt: null };
    }
    const result = await loadCatalog(source);
    return { ...result, items: result.items.map(row => normalizeListing(row, source)).filter(Boolean) };
  }
  if (!file && !url) {
    if (process.env.SS_PUBLIC === '0') return {
      state: 'not_configured',
      items: [],
      updatedAt: null
    };
    let snapshot;
    try {
      snapshot = JSON.parse(await readFile(snapshotURL, 'utf8'));
    } catch {}
    const fromSnapshot = () => ({
      state: 'stale',
      items: (snapshot?.items || []).map(r => normalizeListing(r, source)).filter(Boolean),
      updatedAt: snapshot?.updatedAt || null
    });
    // A real downloaded snapshot is returned immediately while a refresh runs in the background.
    if (snapshot?.items?.length) {
      if (process.env.DEMO_MODE !== '1' && Date.now() - Date.parse(snapshot.updatedAt) > 30 * 60000) startSSRefresh();
      return {
        ...fromSnapshot(),
        state: Date.now() - Date.parse(snapshot.updatedAt) > 30 * 60000 ? 'stale' : snapshot.partial ? 'partial' : 'ready'
      };
    }
    if (process.env.DEMO_MODE === '1') return fromSnapshot();
    const result = await collectSS();
    return {
      state: result.partial ? 'partial' : 'ready',
      items: result.items.map(r => normalizeListing(r, source)).filter(Boolean),
      updatedAt: new Date().toISOString()
    };
  }
  let text;
  if (file) text = await readFile(file, 'utf8');else {
    if (!https(url)) throw Error('Feed URL must use HTTPS');
    const headers = {
      Accept: 'application/json'
    };
    const token = process.env[prefix + '_FEED_TOKEN'];
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(15000),
      redirect: 'error'
    });
    if (!response.ok) throw Error('Feed HTTP ' + response.status);
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const {
          done,
          value
        } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > 10000000) throw Error('Feed too large');
        chunks.push(Buffer.from(value));
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
    text = Buffer.concat(chunks).toString('utf8');
  }
  if (Buffer.byteLength(text) > 10000000) throw Error('Feed too large');
  const data = JSON.parse(text),
    rows = Array.isArray(data) ? data : data.items;
  if (!Array.isArray(rows)) throw Error('Expected array or {items:[]}');
  const items = [...new Map(rows.slice(0, 10000).map(r => normalizeListing(r, source)).filter(Boolean).map(r => [r.id,
            r])).values()];
  if (rows.length && !items.length) throw Error('Feed has no valid records');
  return {
    state: 'ready',
    items,
    updatedAt: new Date().toISOString()
  };
}
export function registerAggregator(app,{isSold=()=>false}={}) {
  let cache = null,
    expires = 0,
    inflight = null;
  const ttl = 60 * 1000;
  async function refresh() {
    if (cache && Date.now() < expires) return cache;
    if (inflight) return inflight;
    inflight = (async () => {
      const results = await Promise.all(sources.map(async source => {
        try {
          return {
            key: source.key, label: source.label, country: source.country, homepage: source.homepage, domain: source.domain,
            ...(await loadFeed(source))
          };
        } catch (e) {
          console.error('Feed', source.key, e.message);
          const old = cache?.sources.find(s => s.key === source.key);
          return {
            key: source.key, label: source.label, country: source.country, homepage: source.homepage, domain: source.domain,
            state: old?.items.length ? 'stale' : 'unavailable',
            items: old?.items || [],
            updatedAt: old?.updatedAt || null
          };
        }
      }));
      cache = {
        sources: results,
        items: results.flatMap(s => s.items.map(item => ({
          ...item,
          stale: s.state === 'stale'
        })))
      };
      expires = Date.now() + ttl;
      if (process.env.DEMO_MODE !== '1') scheduleEquipmentRefresh(cache.items.filter(item => {
        const prefix = item.source.toUpperCase();
        return process.env[prefix + '_PUBLIC'] !== '0' &&
          !process.env[prefix + '_FEED_FILE'] && !process.env[prefix + '_FEED_URL'];
      }));
      return cache;
    })().finally(() => inflight = null);
    return inflight;
  }
  // Start collecting on server startup and keep the catalog current without visits.
  setImmediate(() => refresh().catch(error => console.error('Catalog refresh:', error)));
  const timer = setInterval(() => refresh().catch(error => console.error('Catalog refresh:', error)), 60 * 1000);
  timer.unref();
  app.post('/api/admin/refresh',async(req,res)=>{
    const expected=process.env.ADMIN_KEY;
    if(!expected)return res.status(503).json({error:'ADMIN_KEY не настроен'});
    const actual=req.get('Authorization')||'';
    const a=Buffer.from(actual),b=Buffer.from('Bearer '+expected);
    if(a.length!==b.length||!timingSafeEqual(a,b))return res.status(401).json({error:'Неверный ключ'});
    expires=0;
    const data=await refresh();
    res.json({count:data.items.length,sources:data.sources.map(({items,...s})=>s)});
  });
  app.get('/api/listings', async (req, res) => {
    const data = await refresh();
    res.json({
      items: data.items.filter(item=>!isSold(item.id)).map(({sellerText, sellerPreview, ...item}) => ({
        ...item, equipment: equipmentFor(item), factoryEquipment: factoryEquipment(item)
      })),
      sources: data.sources.map(({
        items,
        ...s
      }) => ({
        ...s,
        count: items.filter(item=>!isSold(item.id)).length
      }))
    });
  });
  app.get('/api/listings/:id', async (req, res) => {
    const data = await refresh(),
      item = data.items.find(c => c.id === req.params.id && !isSold(c.id));
    if (!item) return res.status(404).json({
      error: 'Объявление больше недоступно.'
    });
    if (process.env.DEMO_MODE !== '1' && item.source === 'ss' && process.env.SS_PUBLIC !== '0' && !process.env.SS_FEED_URL && !process.env.SS_FEED_FILE) {
      const extra = await enrichSS(item);
      const merged = {
        ...item
      };
      for (const [k, v] of Object.entries(extra)) if (v !== null && v !== '' && (!Array.isArray(v) ||
              v.length)) merged[k] = v;
      merged.equipment = {...normalizeEquipment(item.equipment), ...normalizeEquipment(extra.equipment)};
      if (extra.images?.length) merged.image = extra.images[0];
      merged.body=mapped(merged.body,bodyMap)||'Не указано';
      merged.fuel=mapped(merged.fuel,fuelMap)||'Не указано';
      merged.transmission=mapped(merged.transmission,transmissionMap)||'Не указано';
      Object.assign(item, merged);
      item.images = [...new Set([merged.image, ...merged.images].filter(Boolean))];
    }
    const {sellerText, sellerPreview, ...publicItem} = item;
    const prefix = item.source.toUpperCase();
    if (process.env.DEMO_MODE !== '1' && process.env[prefix + '_PUBLIC'] !== '0' && !process.env[prefix + '_FEED_FILE'] && !process.env[prefix + '_FEED_URL']) {
      await refreshListingEquipment(item);
    }
    publicItem.equipment = equipmentFor(item);
    publicItem.factoryEquipment = factoryEquipment(item);
    const originalDescription = sellerText || sellerPreview;
    const target = req.query.lang === 'et' ? 'et' : 'ru';
    const translation = await translateDescription(originalDescription, { target });
    const facts = extractFacts(originalDescription + '\n' + translation.text);
    for (const field of ['power','drive']) if (!publicItem[field] && facts[field]) publicItem[field] = facts[field];
    res.json({...publicItem, originalDescription, descriptionIsPreview: !sellerText && Boolean(sellerPreview), translatedDescription: translation.text,
            translationLanguage: target, translationStatus: translation.status});
  });
  return { findListing: async id => (await refresh()).items.find(item => item.id === id && !isSold(item.id)) || null };
}
