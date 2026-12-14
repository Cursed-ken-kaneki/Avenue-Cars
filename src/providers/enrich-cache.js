import { readFile, writeFile, rename } from 'node:fs/promises';
import { enrichSS } from './ss-public.js';
const snapshot = new URL('../../data/ss-public-cache.json', import.meta.url);
const data = JSON.parse(await readFile(snapshot, 'utf8'));
const pending = data.items.filter(c => !Object.keys(c.equipment || {}).length || !c.sellerText ||
    !c.images?.length || !c.fuel || !c.transmission).sort((a, b) => Number(!b.fuel) - Number(!a.fuel) ||
    Number(!b.transmission) - Number(!a.transmission));
const limit = Math.min(pending.length, Math.max(1, Math.min(30, Number(process.argv[2]) || 20)));
let successes = 0,
  failures = 0;
for (let i = 0; i < limit; i++) {
  const item = pending[i];
  const extra = await enrichSS(item);
  if (Object.keys(extra.equipment || {}).length || extra.engine || extra.transmission || extra.images?.length) {
    for (const [key, value] of Object.entries(extra)) if (key !== 'equipment' && value !== null &&
        value !== '' && (!Array.isArray(value) || value.length)) item[key] = value;
    if (Object.keys(extra.equipment || {}).length) item.equipment = extra.equipment;
    if (item.images?.length) {
      item.thumbnail ||= item.image;
      item.image = item.images[0];
    }
    successes++;
    failures = 0;
  } else if (++failures >= 3) break;
  await new Promise(resolve => setTimeout(resolve, 900));
}
const temp = new URL('../../data/ss-public-cache.enriched.tmp', import.meta.url);
await writeFile(temp, JSON.stringify(data, null, 2));
await rename(temp, snapshot);
console.log({
  successes,
  total: data.items.length,
  missingFuel: data.items.filter(c => !c.fuel).length,
  missingTransmission: data.items.filter(c => !c.transmission).length,
  highResolution: data.items.filter(c => c.images?.length).length
});
