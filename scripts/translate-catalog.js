import 'dotenv/config';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { translateDescription } from '../src/providers/translation.js';

const source = new URL('../data/ss-public-cache.json', import.meta.url);
const target = new URL('../data/description-translations.json', import.meta.url);
const snapshot = JSON.parse(await readFile(source, 'utf8'));
const translations = JSON.parse(await readFile(target, 'utf8'));
let added = 0;
let missing = 0;
let failures = 0;

for (const car of snapshot.items) {
  const text = (car.sellerText || car.sellerPreview || car.description || '').trim().slice(0, 4000);
  if (!text) {
    missing++;
    continue;
  }
  const key = createHash('sha256').update(text).digest('hex');
  if (translations[key]) continue;
  const result = await translateDescription(text);
  if (result.text) {
    translations[key] = result.text;
    added++;
    failures = 0;
    const temp = new URL('../data/description-translations.tmp', import.meta.url);
    await writeFile(temp, JSON.stringify(translations, null, 2));
    await rename(temp, target);
  } else if (++failures >= 3) {
    console.warn('Translation service unavailable. Existing translations preserved.');
    break;
  }
}
console.log({ added, missing, saved: Object.keys(translations).length, failures });
