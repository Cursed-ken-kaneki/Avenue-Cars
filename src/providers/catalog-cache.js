import { readFile, writeFile, rename } from 'node:fs/promises';

const interval = 30 * 60 * 1000;
const states = new Map();
const cacheURL = source => new URL('../../data/' + (source.key === 'npautod' ? 'np-autod' : source.key) + '-cache.json', import.meta.url);

export function parseCatalog(source, html) {
  const items = new Map();
  for (const item of source.parse(html)) {
    if (!item.brand || !item.model || !URL.canParse(item.url)) continue;
    const url = new URL(item.url);
    if (url.protocol !== 'https:' || url.username || url.password) continue;
    if (url.hostname !== source.domain && !url.hostname.endsWith('.' + source.domain)) continue;
    if (source.listingPath && !source.listingPath.test(url.pathname)) continue;
    url.search = '';
    url.hash = '';
    items.set(url.href, { ...item, url: url.href });
  }
  if (!items.size) throw Error(source.label + ': no valid listing cards');
  return [...items.values()];
}

async function update(source, previous) {
  const response = await fetch(source.homepage, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw Error(source.label + ' HTTP ' + response.status);
  const items = parseCatalog(source, await response.text());
  const updatedAt = new Date().toISOString();
  const priorByUrl = new Map((previous?.items || []).map(item => [item.url, item]));
  for (const item of items) {
    const prior = priorByUrl.get(item.url);
    item.observedAt = updatedAt;
    item.priceHistory = [...(prior?.priceHistory || [])];
    if (!item.priceHistory.length && prior?.price > 0) {
      item.priceHistory.push({ price: prior.price, date: prior.observedAt || previous.updatedAt });
    }
    if (item.price > 0 && (!prior || item.price !== prior.price)) {
      item.priceHistory.push({ price: item.price, date: updatedAt });
    }
    item.priceHistory = item.priceHistory.slice(-60);
  }
  const data = { updatedAt, items };
  const temp = new URL(source.key + '.' + process.pid + '.tmp', cacheURL(source));
  await writeFile(temp, JSON.stringify(data, null, 2));
  await rename(temp, cacheURL(source));
  return data;
}

export async function loadCatalog(source) {
  const state = states.get(source.key) || { lastAttempt: 0 };
  states.set(source.key, state);
  let data;
  try {
    data = JSON.parse(await readFile(cacheURL(source), 'utf8'));
  } catch {}
  const stale = !(Date.now() - Date.parse(data?.updatedAt) < interval);
  if (process.env.DEMO_MODE !== '1' && stale && !state.pending && Date.now() - state.lastAttempt >= interval) {
    state.lastAttempt = Date.now();
    state.pending = update(source, data).catch(error => {
      console.warn(source.label, error.message);
    }).finally(() => { state.pending = undefined; });
  }
  if (!data) {
    data = await state.pending;
    if (!data) throw Error(source.label + ' unavailable');
    return { ...data, state: 'ready' };
  }
  return { ...data, state: stale ? 'stale' : 'ready' };
}
