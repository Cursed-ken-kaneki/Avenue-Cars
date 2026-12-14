import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const cache = new Map();
const savedTranslations = JSON.parse(
  await readFile(new URL('../../data/description-translations.json', import.meta.url), 'utf8')
);
const estonianTranslations = JSON.parse(
  await readFile(new URL('../../data/description-translations.et.json', import.meta.url), 'utf8')
);
const defaultURL = 'http://127.0.0.1:5000/translate';

function remember(key, result) {
  if (cache.size >= 500) cache.delete(cache.keys().next().value);
  cache.set(key, result);
  return result;
}

export async function translateDescription(
  value,
  {
    url = process.env.TRANSLATE_URL || defaultURL,
    apiKey = process.env.TRANSLATE_API_KEY,
    target = 'ru',
    fetcher = fetch
  } = {}
) {
  const q = String(value || '').trim().slice(0, 4000);
  if (!q) return { text: '', status: 'missing' };

  const hash = createHash('sha256').update(q).digest('hex');
  const translations = target === 'et' ? estonianTranslations : savedTranslations;
  if (translations[hash]) {
    return { text: translations[hash], status: 'cached_translation' };
  }

  if (target === 'ru' && /^[\p{P}\p{N}\s]*[А-Яа-яЁё]/u.test(q) && !/[A-Za-zÀ-ž]{3,}/u.test(q)) {
    return { text: q, status: 'original_ru' };
  }
  if (process.env.DEMO_MODE === '1') return { text: '', status: 'not_configured' };
  if (!url) return { text: '', status: 'not_configured' };

  const key = [url, target, hash].join('\n');
  if (cache.has(key)) return cache.get(key);

  try {
    const response = await fetcher(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        q,
        source: 'auto',
        target,
        format: 'text',
        ...(apiKey ? { api_key: apiKey } : {})
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw Error('Translation unavailable');

    const data = await response.json();
    if (typeof data.translatedText !== 'string' || !data.translatedText.trim()) {
      throw Error('Empty translation');
    }

    return remember(key, {
      text: data.translatedText.trim().slice(0, 6000),
      status: 'translated'
    });
  } catch {
    return { text: '', status: 'unavailable' };
  }
}
