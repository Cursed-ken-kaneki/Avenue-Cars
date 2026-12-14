import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { listingMatches, normalizeRange } from '../public/js/listings.js';
const sample = {
  url: 'https://www.ss.com/msg/ru/transport/cars/opel/astra/sample.html',
  brand: 'Test',
  model: 'Fixture',
  price: 4500,
  year: 2013,
  mileage: 140000,
  fuel: 'diesel',
  transmission: 'manual',
  body: 'wagon',
  description: 'Auto labā stāvoklī.'
};
test('Aggregator imports authorized files, deduplicates the single source', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'avenue-feed-'));
  const ss = join(dir, 'ss.json');
  await writeFile(ss, JSON.stringify({
    items: [sample, sample, {
      ...sample,
      url: 'https://evil.example/msg/test.html'
    }, {
      ...sample,
      url: 'https://www.ss.com/msg/ru/transport/cars/opel/astra/unknown.html',
      price: null,
      mileage: null
    }, {
      ...sample,
      url: 'https://www.ss.com/msg/ru/transport/cars/opel/astra/automatic.html',
      fuel: 'petrol',
      transmission: 'automatic',
      price: 8500
    }]
  }));
  let translationRequests = 0;
  const translator = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const data = JSON.parse(body);
    assert.equal(data.target, 'ru');
    translationRequests++;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ translatedText: 'Автомобиль в хорошем состоянии.' }));
  });
  translator.listen(0, '127.0.0.1');
  await once(translator, 'listening');
  const child = spawn(process.execPath, ['server.js'], {
    cwd: new URL('../', import.meta.url),
    env: {
      ...process.env,
      AUTOPORTAAL_PUBLIC: '0',
      AUTOPLIUS_PUBLIC: '0',
      AUTOKE_PUBLIC: '0',
      NPAUTOD_PUBLIC: '0',
      PORT: '3196',
      TRANSLATE_URL: 'http://127.0.0.1:' + translator.address().port + '/translate',
      SS_FEED_FILE: ss,
      SS_FEED_URL: ''
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    await Promise.race([once(child.stdout, 'data'), once(child, 'exit').then(() => {
      throw Error('server exited');
    }), new Promise((_, reject) => {
      const t = setTimeout(() => reject(Error('timeout')), 10000);
      t.unref();
    })]);
    const base = 'http://localhost:3196';
    const data = await (await fetch(base + '/api/listings')).json();
    assert.equal(data.items.length, 3);
    assert.deepEqual(data.sources.map(s => s.state), ['ready', ...Array(4).fill('not_configured')]);
    const first = data.items.find(c => c.price === 4500);
    assert.equal(first.fuel, 'Дизель');
    assert.equal(first.transmission, 'Механика');
    assert.equal(first.body, 'Универсал');
    const detail = await (await fetch(base + '/api/listings/' + first.id)).json();
    assert.equal(detail.url, sample.url);
    assert.equal(detail.translatedDescription, 'Автомобиль в хорошем состоянии.');
    assert.equal(translationRequests, 1);
    assert.equal((await fetch(base + '/api/listings/nonexistent')).status, 404);
    assert.equal((await fetch(base + '/api/cars')).status, 404);
    assert.equal((await fetch(base + '/api/checkout', {
      method: 'POST'
    })).status, 404);
    for (const url of ['/', '/catalog', '/favorites', '/listing/' + first.id, '/js/listings.js',
            '/css/showroom.css','/compare','/pick','/market','/account','/loan','/admin','/js/market-tools.js']) assert.equal((await fetch(base + url)).status, 200, url);
    assert.equal((await fetch(base+'/api/admin/refresh',{method:'POST'})).status,503);
    const filters = {
      query: 'test',
      brands: [],
      fuels: ['Дизель'],
      transmission: 'Механика',
      body: '',
      savedOnly: false,
      savedIds: [],
      year: 2010,
      priceMin: 0,
      priceMax: 5000,
      priceCeiling: 10000,
      kmMin: 0,
      kmMax: 200000,
      kmCeiling: 200000
    };
    assert.deepEqual(data.items.filter(c => listingMatches(c, filters)).map(c => c.id), [first.id]);
    assert.deepEqual(normalizeRange(9000, 5000, 10000, 'min'), [5000, 5000]);
    assert.deepEqual(normalizeRange(-5, 15000, 10000, 'max'), [0, 10000]);
  } finally {
    translator.close();
    child.kill();
    await once(child, 'exit');
    await rm(dir, {
      recursive: true,
      force: true
    });
  }
});
test('No provider configuration returns no invented stock', async () => {
  const child = spawn(process.execPath, ['server.js'], {
    cwd: new URL('../', import.meta.url),
    env: {
      ...process.env,
      AUTOPORTAAL_PUBLIC: '0',
      AUTOPLIUS_PUBLIC: '0',
      AUTOKE_PUBLIC: '0',
      NPAUTOD_PUBLIC: '0',
      PORT: '3195',
      SS_PUBLIC: '0',
      SS_FEED_FILE: '',
      SS_FEED_URL: ''
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    await Promise.race([once(child.stdout, 'data'), once(child, 'exit').then(() => {
      throw Error('server exited');
    }), new Promise((_, reject) => {
      const t = setTimeout(() => reject(Error('timeout')), 10000);
      t.unref();
    })]);
    const data = await (await fetch('http://localhost:3195/api/listings')).json();
    assert.deepEqual(data.items, []);
    assert.ok(data.sources.every(s => s.state === 'not_configured'));
  } finally {
    child.kill();
    await once(child, 'exit');
  }
});
