import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { sellerDescriptionHTML } from '../public/js/seller-description.js';
import { translateDescription } from '../src/providers/translation.js';

test('Original seller description remains readable and has no translation button', () => {
  const html = sellerDescriptionHTML({
    originalDescription: 'Labs auto <script>',
    translationStatus: 'not_configured'
  });
  assert.match(html, /Labs auto &lt;script&gt;/);
  assert.doesNotMatch(html, /<button|Перевести на русский/);
});

test('Translated text is automatically displayed as separate paragraphs', () => {
  const html = sellerDescriptionHTML({
    originalDescription: 'Labs auto',
    translatedDescription: 'Хороший автомобиль.\n\nЕсть сервисная книжка.'
  });
  assert.match(html, /Хороший автомобиль/);
  assert.match(html, /Есть сервисная книжка/);
  assert.match(html, /Показать оригинал/);
  assert.doesNotMatch(html, /<button/);
});

test('Server translation defaults to local translator and cached text works offline', async () => {
  let called = false;
  const result = await translateDescription('Labs auto', {
    fetcher: async (url, options) => {
      called = true;
      assert.equal(url, process.env.TRANSLATE_URL || 'http://127.0.0.1:5000/translate');
      assert.equal(JSON.parse(options.body).target, 'ru');
      return { ok: true, json: async () => ({ translatedText: 'Хороший автомобиль' }) };
    }
  });
  assert.equal(called, true);
  assert.equal(result.text, 'Хороший автомобиль');
  const snapshot = JSON.parse(await readFile(new URL('../data/ss-public-cache.json', import.meta.url), 'utf8'));
  const car = snapshot.items.find(item => item.url.includes('/bmw/535/ccliml.html'));
  const offline = await translateDescription(car.sellerText, { url: '' });
  assert.equal(offline.status, 'cached_translation');
  assert.match(offline.text, /карданный вал/);
});

test('Saved translations cover non-BMW listings and preview is marked', async () => {
  const snapshot = JSON.parse(await readFile(new URL('../data/ss-public-cache.json', import.meta.url), 'utf8'));
  const cars = snapshot.items.filter(car => car.sellerPreview && car.brand !== 'Bmw');
  assert.ok(cars.length > 10);
  for (const car of cars) {
    const result = await translateDescription(car.sellerPreview, { url: '' });
    assert.ok(result.text);
    assert.match(result.text, /[А-Яа-яЁё]/);
    assert.match(sellerDescriptionHTML({
      translatedDescription: result.text,
      descriptionIsPreview: true
    }), /Фрагмент объявления/);
  }
});

test('Translation cache separates Russian and Estonian for the same seller text', async () => {
  const calls = [];
  const fetcher = async (_url, options) => {
    const { target } = JSON.parse(options.body);
    calls.push(target);
    return { ok: true, json: async () => ({ translatedText: target }) };
  };

  for (const target of ['ru', 'et', 'et', 'ru']) {
    const result = await translateDescription('Viena automašīna', { fetcher, target });
    assert.equal(result.text, target);
  }
  assert.deepEqual(calls, ['ru', 'et']);
});

test('Estonian detail uses a saved translation offline and preserves the original', async () => {
  const snapshot = JSON.parse(await readFile(new URL('../data/ss-public-cache.json', import.meta.url)));
  const car = snapshot.items.find(item => item.url.includes('/bmw/535/ccliml.html'));
  const result = await translateDescription(car.sellerText, { target: 'et', url: '' });
  assert.equal(result.status, 'cached_translation');
  assert.match(result.text, /Kardaan on taastatud/);
  const html = sellerDescriptionHTML({
    originalDescription: car.sellerText,
    translatedDescription: result.text,
    translationLanguage: 'et'
  });
  assert.match(html, /Tõlge eesti keelde/);
  assert.match(html, /Atrestaurēts kardāns/);
});
