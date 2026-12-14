import { load } from 'cheerio';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { enrichSS } from './ss-public.js';

const selectors = {
  autoportaal: '.equipmentElement li',
  autoplius: '.feature-item',
  autoke: 'app-display-equipment li',
  npautod: '#car-packaging li'
};

// Only affirmative equipment labels. Ambiguous options such as generic parking
// sensors or power steering do not identify their position or type.
const labels = {
  'comfort:2': ['air conditioning', 'konditsioneer'],
  'comfort:3': ['air conditioning: automatic climate control', 'automatic climate control', 'kliimaseade: kliimaautomaatik'],
  'comfort:6': ['on-board computer', 'autokompuuter', 'pardaarvuti'],
  'comfort:7': ['rehvirõhu kontrollsüsteem', 'tire pressure monitoring system'],
  'comfort:8': ['parking sensors: front', 'parkimisandurid: ees', 'parkimisandurid: ees, taga'],
  'comfort:9': ['parking sensors: rear', 'parkimisandurid: taga', 'parkimisandurid: ees, taga'],
  'comfort:10': ['rear view camera', 'parkimiskaamera: taga', 'tagurduskaamera'],
  'comfort:14': ['vihmaandur', 'rainfall sensor', 'rain sensor'],
  'comfort:15': ['cruise control', 'püsikiiruse hoidja', 'püsikiirushoidja', 'püsikiirusehoidja'],
  'comfort:16': ['adaptive cruise control', 'adaptiivne püsikiirusehoidja', 'püsikiiruse hoidja: adaptiivne'],
  'comfort:19': ['blind spot detection', 'pimenurga hoiatus'],
  'comfort:20': ['sõiduraja hoidmise abisüsteem'],
  'comfort:21': ['road sign recognition', 'liiklusmärkide tuvastus ja kuvamine'],
  'comfort:22': ['kokkupõrget ennetav pidurisüsteem'],
  'comfort:24': ['start-stop system', 'start-stopp süsteem'],
  'exterior:1': ['tow bar', 'tow hook', 'veokonks', 'veokonks: elektriline'],
  'exterior:2': ['sunroof'],
  'exterior:5': ['air suspension', 'õhkvedrustus'],
  'exterior:10': ['light alloy rims', 'alloy wheels', 'valuveljed'],
  'interior:1': ['eesmine käetugi', 'tagumine käetugi', 'front armrest', 'rear armrest'],
  'interior:6': ['eesmised ja tagumised elektriaknad', 'elektrilised akende tõstukid: ees, taga'],
  'interior:2': ['tinted windows', 'toonitud klaasid'],
  'interior:4': ['isofix mounts', 'isofix child seat mount', 'isofix lasteistme kinnitus: taga'],
  'steering:0': ['reguleeritav rool', 'reguleeritav roolisammas: kõrgus, sügavus'],
  'steering:2': ['multifunctional steering wheel', 'multifunction steering wheel', 'rool: multifunktsionaalne, nahkkattega, soojendusega'],
  'steering:4': ['heated steering wheel', 'rool: multifunktsionaalne, nahkkattega, soojendusega'],
  'seats:0': ['electric seats', 'electric seats with memory', 'elektriliselt reguleeritavad istmed: ees'],
  'seats:1': ['heated seats', 'istmesoojendused ees', 'istmesoojendused: ees'],
  'seats:2': ['sport seats'],
  'seats:6': ['electric seats with memory'],
  'lights:2': ['led headlights'],
  'lights:4': ['lisapidurituli'],
  'lights:5': ['fog lights', 'udutuled'],
  'lights:6': ['headlight washers', 'esitulede pesurid'],
  'mirrors:0': ['electric mirrors', 'electric exterior mirrors'],
  'mirrors:1': ['heated mirrors', 'electric exterior mirrors: heated'],
  'mirrors:4': ['automatic folding mirrors'],
  'safety:0': ['abs', 'abs pidurid', 'abs brakes', 'blokeerumatu pidurisüsteem (abs)'],
  'safety:1': ['central locking', 'central locking: remote control', 'kesklukustus puldiga', 'kesklukustus: puldiga'],
  'safety:2': ['alarm', 'signalisatsioon'],
  'safety:3': ['immobilizer', 'immobilisaator'],
  'safety:4': ['airbag', 'airbags', 'turvapadjad', 'turvapadjad: juhi ja kõrvalistuja vaheline turvapadi'],
  'safety:5': ['esp', 'sõiduki stabiilsuskontroll', 'sõiduki stabiilsuskontroll (esp)'],
  'safety:6': ['traction control system', 'veojõukontroll'],
  'media:1': ['cd player', 'cd mängija'],
  'media:6': ['usb', 'usb input'],
  'media:11': ['navigation/gps', 'navigation device', 'navigatsioon'],
  'media:13': ['bluetooth'],
  'media:14': ['handsfree kit', 'hands-free system', 'käed vabad süsteem'],
  'media:15': ['subwoofer'],
  'media:16': ['apple carplay', 'apple carplay: wireless', 'apple carplay: juhtmevaba'],
  'media:17': ['android auto', 'android auto: wireless', 'android auto: juhtmevaba'],
  'media:18': ['digital driver display', 'digitaalne näidikuteplokk']
};

export function parseListingEquipment(source, html, expectedUrl) {
  const $ = load(html);
  const canonical = $('link[rel="canonical"]').attr('href');
  if (expectedUrl && canonical && new URL(canonical, expectedUrl).href !== expectedUrl) return null;
  const fields = $(selectors[source]).toArray();
  if (!fields.length) return null;
  const reported = new Set(fields.map(el => $(el).text().trim().toLowerCase().replace(/\s+/gu, ' ')));
  return Object.fromEntries(Object.entries(labels)
    .filter(([, aliases]) => aliases.some(alias => reported.has(alias)))
    .map(([key]) => [key, true]));
}

const cacheURL = new URL('../../data/listing-equipment.json', import.meta.url);
let saved;
try { saved = JSON.parse(await readFile(cacheURL, 'utf8')); } catch { saved = {}; }
let saving = Promise.resolve();
function persist() {
  const snapshot = JSON.stringify(saved, null, 2);
  saving = saving.catch(() => {}).then(async () => {
    const temp = new URL('../../data/listing-equipment.' + process.pid + '.tmp', import.meta.url);
    await writeFile(temp, snapshot);
    await rename(temp, cacheURL);
  }).catch(error => console.warn('Equipment cache:', error.message));
  return saving;
}

const recent = new Map();
const pending = new Map();
const lifetime = 24 * 3600000;
const identity = car => [car.brand, car.model, car.year].join('|');

export function equipmentFor(car) {
  const entry = recent.get(car.url) || saved[car.url];
  const options = entry?.identity === identity(car) ? entry.options : {};
  return { ...options, ...car.equipment };
}

export async function refreshListingEquipment(car) {
  if (car.source !== 'ss' && !Object.hasOwn(selectors, car.source)) return;
  const key = car.url;
  const record = recent.get(key) || saved[key];
  if (record?.identity === identity(car) && Date.now() - record.checked < lifetime) return;
  if (pending.has(key)) return pending.get(key);
  const request = (async () => {
    let options = record?.identity === identity(car) ? record.options : {};
    try {
      if (car.source === 'ss') {
        const detail = await enrichSS(car);
        if (Object.keys(detail.equipment || {}).length) options = detail.equipment;
      } else {
        const response = await fetch(key, { redirect: 'error', signal: AbortSignal.timeout(4500) });
        if (response.ok) options = parseListingEquipment(car.source, await response.text(), key) ?? options;
      }
    } catch { /* Keep the last known options while the original is unavailable. */ }
    if (recent.size >= 1000) recent.delete(recent.keys().next().value);
    const entry = { identity: identity(car), checked: Date.now(), options };
    recent.set(key, entry);
    saved[key] = entry;
    await persist();
  })().finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}

// Scan each fresh catalog in the background. The detail endpoint can still request
// an individual car immediately while this queue works through the other cars.
const queue = [];
const queued = new Set();
let working = false;
export function scheduleEquipmentRefresh(items) {
  for (const car of items) {
    const entry = recent.get(car.url) || saved[car.url];
    if (entry?.identity === identity(car) && Date.now() - entry.checked < lifetime) continue;
    if (queued.has(car.url)) continue;
    queued.add(car.url);
    queue.push(car);
  }
  if (working) return;
  working = true;
  setImmediate(async () => {
    while (queue.length) {
      const car = queue.shift();
      try { await refreshListingEquipment(car); }
      catch (error) { console.warn('Equipment refresh:', error.message); }
      queued.delete(car.url);
      if (queue.length) await new Promise(resolve => setTimeout(resolve, 750));
    }
    working = false;
  });
}
