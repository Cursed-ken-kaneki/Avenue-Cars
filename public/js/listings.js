import {brandLogo} from './brand-logos.js';
import {estimate} from './market-tools.js';
import {compareButton,marketHTML,loanHTML,bindLoans,read,write,storageKey as userStorageKey} from './market-tools.js';
import { bodyIcon, availableModels, brandKey, sortedBodies } from './catalog-controls.js';
import { sellerDescriptionHTML } from './seller-description.js';
import { equipmentHTML } from './equipment-view.js';
import { equipmentGroups } from './equipment-data.js';
const fmt = n => n === null || n === undefined ? 'Не указано' : new Intl.NumberFormat('ru-RU').format(n);
const money = n => n === null || n === undefined ? 'По запросу' : fmt(n) + ' €';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);
export function priceHistoryHTML(car) {
  const observations = car.priceHistory || [];
  if (!observations.length) return '<p>История наблюдений пока отсутствует.</p>';
  const rows = observations.map((entry, index) => {
    const date = new Date(entry.date);
    const label = index ? 'Изменение цены' : 'Первое наблюдение';
    return '<p>' + label + ' · ' + (Number.isNaN(date.getTime()) ? 'Не указано' : date.toLocaleDateString('ru-RU')) + ' · ' + money(entry.price) + '</p>';
  }).join('');
  return rows + (observations.length === 1 ? '<p>Изменений цены пока не зафиксировано.</p>' : '');
}
const stateLabels = {
  ready: 'Подключён',
  partial: 'Загружена часть объявлений',
  not_configured: 'Ожидает подключения',
  unavailable: 'Временно недоступен',
  stale: 'Данные могут быть устаревшими'
};
const storageKey = () => userStorageKey('listing-favorites');
export function imageFallback(root) {
  root.querySelectorAll('img').forEach(img => {
    if (img.dataset.wired || !img.getAttribute('src')) return;
    img.dataset.wired = '1';
    const fail = () => {
      const backup = img.dataset.fallback;
      if (backup && img.getAttribute('src') && img.getAttribute('src') !== backup) {
        img.src = backup;
        img.classList.add('low-resolution');
        return;
      }
      img.classList.add('photo-unavailable');
      img.removeAttribute('src');
      img.alt = 'Фото недоступно';
    };
    img.addEventListener('error', fail);
    if (img.complete && !img.naturalWidth) fail();
  });
}
export function saved() {
  try {
    return JSON.parse(localStorage.getItem(storageKey()) || '[]').filter(x => typeof x === 'string');
  } catch {
    return [];
  }
}
export function favorite(id) {
  const list = saved();
  const next = list.includes(id) ? list.filter(x => x !== id) : [...list, id];
  write('listing-favorites', next);
  return next.includes(id);
}
const image = (c, cls = '') => c.image ? `<img class="${cls}" src="${esc(c.image)}" alt="${esc(c.brand + ' ' + c.model)}" loading="lazy" referrerpolicy="no-referrer" data-fallback="${esc(c.thumbnail ||
      '')}">` : '<div class="listing-no-photo">Фото не предоставлено</div>';
const shown = value => value == null || !String(value).trim() || /^[-–—]+$/.test(String(value).trim()) ? 'Не указано продавцом' : value;
const spec = (icon, value, label) => `<div><span class="listing-spec-icon">${icon}</span><span>${esc(shown(value))}</span><small>${label}</small></div>`;
export function listingMatches(c, f) {
  return (
    (!f.equipment?.length || f.equipment.every(key => c.equipment?.[key] === true)) &&
    (!f.query || (c.brand + ' ' + c.model).toLowerCase().includes(f.query.toLowerCase())) &&
    (!f.brands.length || f.brands.some(b=>brandKey(b)===brandKey(c.brand))) &&
    (!f.model || c.model === f.model) &&
    (!f.fuels.length || f.fuels.includes(c.fuel)) &&
    (!f.transmission || c.transmission === f.transmission) &&
    (!f.body || c.body === f.body) &&
    (!f.savedOnly || f.savedIds.includes(c.id)) &&
    (!f.year || (c.year !== null && c.year >= f.year)) &&
    ((f.priceMin === 0 && f.priceMax === f.priceCeiling) ||
      (c.price !== null && c.price >= f.priceMin && c.price <= f.priceMax)) &&
    ((f.kmMin === 0 && f.kmMax === f.kmCeiling) ||
      (c.mileage !== null && c.mileage >= f.kmMin && c.mileage <= f.kmMax))
  );
}
export function matchesSavedSearch(c,params){
 const p=new URLSearchParams(params);
 const priceMin=Number(p.get('priceMin')||0),priceMax=Number(p.get('priceMax')||Infinity);
 const kmMin=Number(p.get('kmMin')||0),kmMax=Number(p.get('kmMax')||Infinity);
 return listingMatches(c,{query:p.get('query')||'',brands:p.getAll('brand'),model:p.get('model'),fuels:p.getAll('fuel'),transmission:p.get('transmission'),body:p.get('body'),year:Number(p.get('year')||0),equipment:p.getAll('equipment'),savedOnly:false,savedIds:[],priceMin,priceMax,priceCeiling:Infinity,kmMin,kmMax,kmCeiling:Infinity});
}
export function normalizeRange(low, high, max, edge) {
  low = Math.max(0, Math.min(max, Number(low) || 0));
  high = Math.max(0, Math.min(max, Number(high) || 0));
  if (low > high) {
    if (edge === 'min') low = high;else high = low;
  }
  return [low, high];
}
function rangeHTML(key, title, max, unit, items) {
  const values = items.map(c => key === 'price' ? c.price : c.mileage).filter(Number.isFinite);
  const bins = Array(24).fill(0);
  values.forEach(n => bins[Math.min(23, Math.floor(n / max * 24))]++);
  const peak = Math.max(1, ...bins);
  return `<section class="sr-filter">
    <div class="sr-filter-title">
    <h3>${title}</h3>
    <button type="button" class="sr-reset" data-reset="${key}">Сбросить</button>
    </div>
    <div class="sr-histogram" data-histogram="${key}" aria-label="Распределение объявлений">${bins.map(n => `<i style="height:${Math.max(3,
            43 * n / peak)}px">
    </i>`).join('')}</div>
  <div class="dual-range" data-range="${key}" style="--lo:0%;--hi:100%">
    <div class="dual-track">
    </div>
    <input type="range" min="0" max="${max}" step="1" value="0" data-edge="min" aria-label="${title} от">
    <input type="range" min="0" max="${max}" step="1" value="${max}" data-edge="max" aria-label="${title} до">
    </div>
  <div class="sr-values">
    <label>От <span>
    <input type="number" min="0" max="${max}" name="${key}Min" value="0">
    <b>${unit}</b>
    </span>
    </label>
    <label>До <span>
    <input type="number" min="0" max="${max}" name="${key}Max" value="${max}">
    <b>${unit}</b>
    </span>
    </label>
    </div>
    </section>`;
}
export function card(c) {
  const isSaved = saved().includes(c.id);
  return `<article class="sr-card">
    <a class="sr-photo" href="/listing/${c.id}">${image(c)}<span class="sr-photo-badge">${esc(c.sourceLabel)}</span>
    <span class="sr-photo-year">${esc(c.year || 'Год не указан')}</span>
    </a>
    <div class="sr-card-content">
    <div class="sr-car-title">
    <h2>
    <a href="/listing/${c.id}">${esc(c.brand)} ${esc(c.model)}</a>
    </h2>
    <strong>${money(c.price)}</strong>
    </div>
    <div class="sr-specs">${spec('◴', c.mileage == null ? 'Не указано продавцом' : fmt(c.mileage) + ' км',
        'Пробег')}${spec('◈', c.fuel, 'Топливо')}${spec('⚡', c.power || c.engine, 'Двигатель')}${spec('⇅',
        c.transmission, 'Коробка')}</div>
    <p class="listing-country">${esc(c.country)} · ${c.stale ? 'Устаревшие данные' : 'Стороннее объявление'}</p>
    <div class="sr-card-actions">
    <a class="button" href="/listing/${c.id}">Подробнее <span>↗</span>
    </a>
    ${compareButton(c.id)}<button type="button" class="sr-favorite ${isSaved ? 'is-saved' : ''}" data-save="${c.id}" aria-pressed="${isSaved}" aria-label="Избранное">${isSaved ? '♥' : '♡'}</button>
    </div>
    </div>
    </article>`;
}
export async function listings(app, api, {
  favoritesOnly = false
} = {}) {
  app.innerHTML = '<div class="showroom"><h1>Загрузка объявлений…</h1></div>';
  let data;
  try {
    data = await api('/api/listings');
  } catch (e) {
    app.innerHTML = `<div class="showroom"><h1>Каталог временно недоступен</h1><p>${esc(e.message)}</p><a class="button" href="/catalog">Повторить</a></div>`;
    return;
  }
  const items = data.items;
  const ceiling = (key, step) => Math.max(step, Math.ceil(Math.max(0, ...items.map(c => c[key] || 0)) / step) * step);
  const priceCeiling = ceiling('price', 1000),
    kmCeiling = ceiling('mileage', 10000);
  const unique = key => key === 'body' ? sortedBodies(items) : [...new Set(items.map(c => c[key]).filter(Boolean))].sort();
  const opts = key => unique(key).map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
  app.innerHTML = `<div class="showroom">
    <div class="sr-kicker">AVENUE / БАЛТИЙСКИЙ АВТОМАРКЕТ</div>
    <div class="sr-top">
    <div>
    <p class="sr-eyebrow">BALTICS · AVENUE</p>
    <h1>${favoritesOnly ? 'Избранные автомобили' : 'Найдите свой автомобиль.'}</h1>
    <p class="sr-intro">Объявления из стран Балтии.</p>
    </div>
    <span class="sr-total">
    <b id="sr-count">0</b> объявлений</span>
    </div>
    <div class="catalog-meta">
    <span class="live-dot">
    </span>
    ${data.sources.map(source => `
      <a href="${esc(source.homepage)}" target="_blank" rel="noopener noreferrer">${esc(source.label)} ↗</a>
      <span>${esc(stateLabels[source.state])}${source.updatedAt ? ' · ' + new Date(source.updatedAt).toLocaleString(document.documentElement.lang) : ''}</span>
    `).join('')}
    </div>
  <div class="listing-body-tabs body-picker" aria-label="Тип кузова">
    ${['', ...unique('body')].map(b => `
      <button type="button" class="sr-outline body-choice" data-body="${esc(b)}" aria-pressed="${!b}">
        ${bodyIcon(b)}
        <span>${esc(b || 'Все кузова')}</span>
        <small>${b ? items.filter(c => c.body === b).length : items.length}</small>
      </button>`).join('')}
  </div>
  <div class="sr-layout">
    <aside class="sr-sidebar">
    <div class="sr-sidebar-head">
    <h2>Фильтры</h2>
    <button class="sr-reset" id="reset-all" type="button">Сбросить все</button>
    </div>
    <form id="listing-filter">
  <section class="sr-filter">
    <h3>Марка и модель</h3>
    <input name="query" type="search" placeholder="Например, Audi A4" aria-label="Поиск марки или модели">
    <div class="brand-picker-head"><span>Марка</span><button type="button" class="sr-reset" id="clear-brands">Сбросить</button></div>
    <div class="sr-brands brand-picker">
      ${unique('brand').map(b => `
        <label class="brand-choice">
          <input type="checkbox" name="brand" value="${esc(b)}">
          ${brandLogo(b)}
          <span class="brand-name">${esc(b)}</span>
          <small>${items.filter(c => c.brand === b).length}</small>
        </label>`).join('') || '<small>Нет данных</small>'}
    </div>
    <label class="model-picker">Модель
      <select name="model" aria-label="Выберите модель">
        <option value="">Все модели</option>
      </select>
    </label>
    </section>
  ${rangeHTML('price', 'Стоимость', priceCeiling, '€', items)}${rangeHTML('km', 'Пробег', kmCeiling, 'км', items)}
  <section class="sr-filter">
    <h3>Топливо</h3>
    <div class="sr-chips">${[...new Set([...unique('fuel'), 'Электричество'])].map(f => `<label>
    <input type="checkbox" name="fuel" value="${esc(f)}">
    <span>${esc(f)}</span>
    </label>`).join('') || '<small>Нет данных</small>'}</div>
    </section>
  <section class="sr-filter">
    <div class="sr-filter-title">
    <h3>Коробка передач</h3>
    </div>
    <div class="sr-chips sr-gear">
    <label>
    <input type="radio" name="transmission" value="" checked>
    <span>Любая</span>
    </label>${unique('transmission').map(v => `<label>
    <input type="radio" name="transmission" value="${esc(v)}">
    <span>${esc(v)}</span>
    </label>`).join('')}</div>
    <label>Кузов<select name="body">
    <option value="">Любой</option>${opts('body')}</select>
    </label>
    <label>Год от<input name="year" type="number" min="1900" max="2100">
    </label>
    <label class="favorite-switch"><input type="checkbox" name="savedOnly" ${favoritesOnly ? 'checked' : ''}><span class="favorite-switch-heart" aria-hidden="true">♡</span><strong>Только избранные</strong><span class="switch-track" aria-hidden="true"></span></label>
    </section>
    <section class="sr-filter">
    <details class="equipment-filter">
    <summary>Комплектация</summary>
    <p class="muted">Только подтверждённые опции</p>${equipmentGroups.map(g=>`<details>
    <summary>${g.title}</summary>
    <div class="equipment-options">${g.items.map((label,i)=>`<label class="equipment-option">
    <input type="checkbox" name="equipment" value="${g.id}:${i}"><span class="option-check" aria-hidden="true"></span>
    <span>${esc(label)}</span>
    <small>${items.filter(c=>c.equipment?.[g.id+':'+i]===true).length}</small>
    </label>`).join('')}</div>
    </details>`).join('')}</details>
    </section>
    </form>
    </aside>
  <div class="sr-main">
    <div class="sr-toolbar">
    <div>
    <button id="sr-mobile-filter" class="sr-outline" type="button">☰ Фильтры</button>
    <span id="sr-result-label">
    </span>
    </div>
    <div class="sr-tools">
    <select id="sort">
    <option value="new">Новые объявления</option><option value="source" selected>По умолчанию</option>
    <option value="asc">Цена ↑</option>
    <option value="desc">Цена ↓</option>
    <option value="km">Пробег ↑</option>
    <option value="year">Новые по году</option><option value="deal">Выгодные предложения</option>
    </select>
    <button id="save-catalog" type="button" class="sr-outline">♡ Сохранить поиск</button><button id="view" type="button" class="sr-outline" aria-label="Вид списка" aria-pressed="false">☷</button>
    </div>
    </div>
    <div id="sr-results" class="sr-grid">
    </div>
    <p class="muted">Avenue не является продавцом. Проверяйте цену и наличие на сайте-источнике.</p>
    </div>
    </div>
    </div>`;
  const form = app.querySelector('form'),
    results = app.querySelector('#sr-results');
  function setRange(key, low, high, edge) {
    const wrapper = form.querySelector(`[data-range="${key}"]`),
      max = key === 'price' ? priceCeiling : kmCeiling;
    [low, high] = normalizeRange(low, high, max, edge);
    form.elements[key + 'Min'].value = low;
    form.elements[key + 'Max'].value = high;
    wrapper.querySelector('[data-edge=min]').value = low;
    wrapper.querySelector('[data-edge=max]').value = high;
    wrapper.style.setProperty('--lo', 100 * low / max + '%');
    wrapper.style.setProperty('--hi', 100 * high / max + '%');
    const bars = form.querySelectorAll(`[data-histogram="${key}"] i`);
    bars.forEach((b, i) => b.classList.toggle('active', (i + 1) * max / 24 >= low && i * max / 24 <= high));
  }
  function syncModels() {
    const select = form.elements.model;
    const previous = select.value;
    const brands = new FormData(form).getAll('brand');
    const signature = JSON.stringify(brands);
    if (select.dataset.brands === signature) return;
    select.dataset.brands = signature;
    select.innerHTML = '<option value="">Все модели</option>' + availableModels(items, brands).map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
    if ([...select.options].some(o => o.value === previous)) select.value = previous;
  }
  const estimates=new Map();
  function update() {
    syncModels();
    app.querySelector('#save-catalog').textContent='♡ Сохранить поиск';
    const f = new FormData(form),
      savedIds = saved();
    const criteria = {
      query: f.get('query').trim(),
      brands: f.getAll('brand'),
      model: f.get('model'),
      fuels: f.getAll('fuel'),
      transmission: f.get('transmission'),
      body: f.get('body'),
      year: +f.get('year'),
      savedOnly: !!f.get('savedOnly'),
      savedIds,
      equipment: f.getAll('equipment'),
      priceMin: +f.get('priceMin'),
      priceMax: +f.get('priceMax'),
      kmMin: +f.get('kmMin'),
      kmMax: +f.get('kmMax'),
      priceCeiling,
      kmCeiling
    };
    app.querySelectorAll('[data-body]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.body === criteria.body)));
    const found = items.filter(c => listingMatches(c, criteria));
    const sort = app.querySelector('#sort').value;
    if (sort !== 'source') found.sort((a, b) => {
      if(sort==='deal'){for(const c of [a,b])if(!estimates.has(c.id))estimates.set(c.id,estimate(c,items)?.percent??-Infinity);return (estimates.get(b.id)||0)-(estimates.get(a.id)||0)||0;}
      if (sort === 'new') return (Date.parse(b.observedAt) || 0) - (Date.parse(a.observedAt) || 0);
      const key = sort === 'km' ? 'mileage' : sort === 'year' ? 'year' : 'price';
      if (a[key] === null) return b[key] === null ? 0 : 1;
      if (b[key] === null) return -1;
      return sort === 'desc' || sort === 'year' ? b[key] - a[key] : a[key] - b[key];
    });
    app.querySelector('#sr-count').textContent = found.length;
    app.querySelector('#sr-result-label').textContent = 'Найдено: ' + found.length + ' из ' + items.length;
    results.innerHTML = found.length ? found.map(card).join('') : `<div class="sr-empty">
      <h2>${items.length ? 'Ничего не найдено' : 'Пока нет доступных объявлений'}</h2>
      <p>${items.length ? 'Измените параметры поиска.' : 'Каталог временно недоступен'}</p>${items.length ? '<button type="button" data-clear>Сбросить фильтры</button>' : ''}</div>`;
    imageFallback(results);
    if(!favoritesOnly){const filterParams=new URLSearchParams();for(const [k,v] of f.entries())if(v && !['savedOnly'].includes(k))filterParams.append(k,v);filterParams.set('sort',sort);write('catalog-filters',filterParams.toString());}
  }
  function reset() {
    form.reset();
    app.querySelector('#sort').value='source';
    form.elements.savedOnly.checked = favoritesOnly;
    setRange('price', 0, priceCeiling, 'max');
    setRange('km', 0, kmCeiling, 'max');
    update();
  }
  form.oninput = e => {
    const t = e.target,
      wrapper = t.closest('[data-range]');
    if (wrapper) {
      const k = wrapper.dataset.range;
      setRange(k, +wrapper.querySelector('[data-edge=min]').value, +wrapper.querySelector('[data-edge=max]').value,
          t.dataset.edge);
    } else if (/^(price|km)(Min|Max)$/.test(t.name)) {
      const [_, k, edge] = t.name.match(/^(price|km)(Min|Max)$/);
      if (t.value === '') return;
      setRange(k, +form.elements[k + 'Min'].value, +form.elements[k + 'Max'].value, edge.toLowerCase());
    }
    update();
  };
  form.onsubmit = e => e.preventDefault();
  form.addEventListener('change', e => {
    if (/^(price|km)(Min|Max)$/.test(e.target.name) && e.target.value === '') {
      const k = e.target.name.startsWith('price') ? 'price' : 'km';
      setRange(k, +form.elements[k + 'Min'].value, +form.elements[k + 'Max'].value, 'max');
      update();
    }
  });
  app.querySelectorAll('[data-reset]').forEach(b => b.onclick = () => {
    const k = b.dataset.reset;
    setRange(k, 0, k === 'price' ? priceCeiling : kmCeiling, 'max');
    update();
  });
  app.querySelectorAll('[data-body]').forEach(b => b.onclick = () => {
    form.elements.body.value = b.dataset.body;
    update();
  });
  app.querySelector('#clear-brands').onclick = () => {
    form.querySelectorAll('[name=brand]').forEach(input => input.checked = false);
    form.elements.model.value = '';
    update();
  };
  app.querySelector('#reset-all').onclick = reset;
  app.querySelector('#sort').onchange = update;
  app.querySelector('#save-catalog').onclick=e=>{
    const p=new URLSearchParams(read('catalog-filters',''));if(Number(p.get('priceMax'))===priceCeiling)p.delete('priceMax');if(Number(p.get('kmMax'))===kmCeiling)p.delete('kmMax');const params=p.toString(),searches=read('searches');
    const seen=Array.from(results.querySelectorAll('.sr-card [data-save]'),b=>b.dataset.save);
    if(!searches.some(s=>s.params===params))write('searches',[...searches,{params,seen}]);
    e.currentTarget.textContent='✓ Поиск сохранён';
  };
  app.querySelector('#view').onclick = e => {
    const on = results.classList.toggle('sr-list');
    e.target.setAttribute('aria-pressed', String(on));
  };
  app.querySelector('#sr-mobile-filter').onclick = () => app.querySelector('.sr-sidebar').classList.toggle('sr-open');
  results.onclick = e => {
    if (e.target.closest('[data-clear]')) reset();
    const b = e.target.closest('[data-save]');
    if (b) {
      favorite(b.dataset.save);
      update();
    }
  };
  const params = new URLSearchParams(location.search || (favoritesOnly?'':read('catalog-filters','')));
  form.querySelectorAll('[name=brand],[name=fuel]').forEach(input => {
    input.checked = params.getAll(input.name).some(v=>input.name==='brand'?brandKey(v)===brandKey(input.value):v===input.value);
  });
  syncModels();
  for(const key of ['transmission','year','query'])if(params.has(key)&&form.elements[key])form.elements[key].value=params.get(key);
  if(params.get('year')==='0')form.elements.year.value='';
  if (params.get('model')) if ([...form.elements.model.options].some(o=>o.value===params.get('model'))) form.elements.model.value = params.get('model');
  if (params.get('body')) if ([...form.elements.body.options].some(o=>o.value===params.get('body'))) form.elements.body.value = params.get('body');
  const sort = app.querySelector('#sort');
  if ([...sort.options].some(o => o.value === params.get('sort'))) sort.value = params.get('sort');
  const low = params.get('priceMin');
  const high = params.get('priceMax');
  setRange('price', low ? Number(low) : 0, high ? Number(high) : priceCeiling, 'max');
  setRange('km', Number(params.get('kmMin')||0), Number(params.get('kmMax')||kmCeiling), 'max');
  form.querySelectorAll('[name=equipment]').forEach(x=>x.checked=params.getAll('equipment').includes(x.value));
  update();
}
export async function listingDetail(app, api, id) {
  app.innerHTML = '<div class="showroom"><p class="sr-eyebrow">AVENUE / АВТОМОБИЛЬ</p><h1>Загружаем характеристики…</h1></div>';
  let c;
  try {
    c = await api('/api/listings/' + encodeURIComponent(id) + '?lang=' + document.documentElement.lang);
  } catch (e) {
    app.innerHTML = '<div class="showroom"><h1>Объявление недоступно</h1><a class="button" href="/catalog">Вернуться в каталог</a></div>';
    return;
  }
  write('history',[id,...read('history').filter(x=>x!==id)].slice(0,50));
  let all=[];try{all=(await api('/api/listings')).items;}catch{}
  const demoMode=await fetch('/api/config').then(response=>response.json()).then(config=>config.demoMode).catch(()=>false);
  const demoET=document.documentElement.lang==='et';
  const similar=all.filter(x=>x.id!==id&&x.brand===c.brand).sort((a,b)=>Number(b.model===c.model)-Number(a.model===c.model)).slice(0,3);
  const val = (n, unit = '') => n === null || n === undefined ? 'Не указано' : fmt(n) + unit;
  const fields = [
    ['◷', 'Год выпуска', c.year ?? 'Не указан'],
    ['◴', 'Пробег', val(c.mileage, ' км')],
    ['◈', 'Топливо', c.fuel],
    ['⇅', 'Коробка передач', c.transmission],
    ['⚡', 'Мощность', c.power],
    ['◉', 'Двигатель', c.engine],
    ['▱', 'Кузов', c.body],
    ['⊞', 'Привод', c.drive],
    ['◉', 'Цвет', c.color],
    ['◷', 'Техосмотр', c.inspection],
    ['⇅', 'Тип коробки', c.gearDetail]
  ];
  const photos = [...new Set([c.image, ...(c.images || [])].filter(Boolean))];
  const known = fields.filter(([_, __, v]) => v && !/^Не указан|^[-–—]+$/.test(String(v)));

  app.innerHTML = `
    <div class="showroom listing-detail detail-v24 detail-v29">
      <div class="sr-kicker"><a class="back-link" href="/catalog">← Все автомобили</a> <span> / </span> ${esc(c.brand)} ${esc(c.model)}</div>
      <div class="detail-title">
        <div><p class="sr-eyebrow">AVENUE · ${esc(c.sourceLabel)}</p><h1>${esc(c.brand)} <span>${esc(c.model)}</span></h1>
          <div class="detail-tags">
            <span>● ${esc(c.country)}</span>${c.stale ? '<span>Сохранённые данные</span>' : ''}</div>
        </div>
        ${compareButton(c.id)}<button class="detail-heart" id="detail-save" aria-label="Избранное" aria-pressed="${saved().includes(c.id)}">${saved().includes(c.id) ? '♥' : '♡'}</button>
      </div>
      <div class="listing-detail-grid">
          <section class="listing-panel gallery-panel">
            <div class="listing-hero-photo">
              ${photos.length ? `<img id="detail-image" src="${esc(photos[0])}" data-fallback="${esc(c.thumbnail ||
          '')}" alt="${esc(c.brand + ' ' + c.model)}" referrerpolicy="no-referrer">` : '<div class="listing-no-photo">Фото не предоставлено</div>'}
              ${photos.length > 1 ? `<button class="photo-nav prev" id="photo-prev" aria-label="Предыдущее фото">‹</button>
                <button class="photo-nav next" id="photo-next" aria-label="Следующее фото">›</button>` : ''}
              ${photos.length ? `<div class="gallery-counter" id="photo-counter">1 / ${photos.length}</div>
                <button id="photo-expand" class="photo-expand" aria-label="Увеличить фотографию">⤢</button>` : ''}
            </div>
            <div class="listing-thumbs">${photos.map((u, i) => `<button data-photo="${i}" aria-label="Фото ${i + 1}" aria-pressed="${i === 0}">
              <img src="${esc(u)}" alt="Фото ${i + 1}" loading="lazy" referrerpolicy="no-referrer">
              </button>`).join('')}</div>
          </section>
        <aside class="detail-price-area">
          <section class="listing-panel listing-purchase detail-price-panel">
            <p class="sr-eyebrow">СТОИМОСТЬ АВТОМОБИЛЯ</p>
    <div class="listing-price">${money(c.price)}</div>
            <p class="detail-source">${esc(c.sourceLabel)} · ${esc(c.country)}</p>
            <div class="detail-price-separator">
    </div>
            <p class="detail-price-label">Заинтересовал автомобиль?</p>
            <p class="muted">Перейдите на оригинал, чтобы связаться с продавцом и уточнить наличие.</p>
            <a class="button primary-contact" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">Связаться с продавцом <span>↗</span>
    </a>
            ${demoMode&&c.price>0?`<button type="button" class="button detail-secondary" id="demo-checkout">${demoET?'Kinnita testmakse':'Подтвердить тестовую оплату'}</button>
            <p class="detail-disclaimer">${demoET?'Õppesimulatsioon: raha ei liigu ja algne kuulutus jääb müüja lehele.':'Учебная симуляция: деньги не списываются, исходное объявление остаётся у продавца.'}</p>`:''}
            <a class="button detail-secondary" href="/catalog">Вернуться к каталогу</a>
            <p class="detail-disclaimer">Оплата автомобиля продавцу появится после подключения продавца и проверки объявления. Связь с продавцом доступна по ссылке выше.</p>
          </section>
          <section class="listing-panel tool-panel" id="paid-report">
            <h2>Снимок объявления</h2>
            <p>Сохранённые данные объявления и наблюдавшаяся история цены. Отчёт не включает VIN-историю и не подтверждает техническое состояние.</p>
            <p id="report-status">Проверяем доступность услуги…</p>
            <button type="button" class="button" id="buy-report" hidden>Купить снимок</button>
            <div id="my-reports"></div>
          </section>
        </aside>
        <section class="detail-finance">
          ${loanHTML(c.price)}
          ${marketHTML(c,all)}
          <section class="listing-panel tool-panel"><h2>История цены</h2><p>Последнее наблюдение: ${esc(c.observedAt ? new Date(c.observedAt).toLocaleDateString('ru-RU') : 'Не указано')}</p>${priceHistoryHTML(c)}</section>
        </section>
        ${equipmentHTML(c.equipment, c.factoryEquipment)}
          <section class="listing-panel detail-spec-panel">
            <div class="section-top">
    <div>
    <p class="sr-eyebrow">03 / СПЕЦИФИКАЦИЯ</p>
    <h2>О машине</h2>
    </div>
    <span class="section-count">${known.length} из ${fields.length}</span></div>
            <div class="listing-facts">${fields.map(([icon, label, value]) => `<div class="${!value ? 'unknown' : ''}">
              <span class="detail-fact-icon">${icon}</span>
              <div>
              <small>${label}</small>
              <strong>${esc(shown(value))}</strong>
              </div>
              </div>`).join('')}</div>
          </section>
          <section class="listing-panel seller-description-panel">
            <p class="sr-eyebrow">04 / ОБЗОР</p>
            <h2>Описание автомобиля</h2>
            ${sellerDescriptionHTML(c)}
            <a class="back-link"
               href="${esc(c.url)}"
               target="_blank"
               rel="noopener noreferrer">
              Читать оригинальное объявление ↗
            </a>
          </section>

      </div>
      <section class="home-section"><h2>Похожие автомобили</h2><div class="home-cards">${similar.map(card).join('')}</div></section>
      <dialog id="photo-dialog" class="photo-dialog">
    <button class="close-gallery" aria-label="Закрыть">×</button>
    <img alt="Увеличенная фотография автомобиля">
    </dialog>
    </div>`;
  bindLoans(app);
  const demoErrors = demoET ? {
    already_sold: 'Auto on juba märgitud müüduks.',
    invalid_listing: 'Kuulutuse ID on vigane.',
    listing_unavailable: 'Kuulutus pole enam saadaval.'
  } : {
    already_sold: 'Автомобиль уже отмечен как проданный.',
    invalid_listing: 'Неверный ID объявления.',
    listing_unavailable: 'Объявление недоступно.'
  };
  app.querySelector('#demo-checkout')?.addEventListener('click',async event=>{
    const confirmed=confirm(demoET?
      'Kinnitada testmakse? Kuulutus eemaldatakse Avenue Carsi kataloogist ja projekti kausta kirjutatakse tekstikviitung. Päris makset ei toimu.':
      'Подтвердить учебную оплату? Объявление исчезнет из каталога Avenue Cars, а в папке проекта появится текстовая запись. Деньги не списываются.');
    if(!confirmed)return;
    const button=event.currentTarget;
    button.disabled=true;
    try{
      const response=await fetch('/api/demo/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({listingId:c.id})});
      if(response.status===401){location.href='/account';return;}
      const data=await response.json();
      if(!response.ok)throw Error(demoErrors[data.code] || (demoET ? 'Kinnitamine ebaõnnestus.' : 'Ошибка подтверждения.'));
      window.avenueDemoCheckoutDone=c.id;
      app.innerHTML=`<section class="showroom listing-panel"><p class="sr-eyebrow">AVENUE / DEMO</p><h1>${demoET?'Testmakse kinnitatud':'Тестовая оплата подтверждена'}</h1>
        <p>${esc(data.vehicle)} · ${esc(money(data.amountEur))}</p>
        <p>${demoET?'Raha ei liikunud. Kuulutus eemaldati Avenue Carsi kataloogist. Tekstikviitung':'Деньги не списывались. Объявление скрыто в каталоге Avenue Cars. Текстовая запись'}: <code>${esc(data.receipt)}</code></p>
        <a class="button" href="/catalog">${demoET?'Tagasi kataloogi':'Вернуться в каталог'}</a></section>`;
    }catch(error){alert(error.message);button.disabled=false;}
  });
  const reportStatus=app.querySelector('#report-status');
  const reportButton=app.querySelector('#buy-report');
  const reportList=app.querySelector('#my-reports');
  const et=document.documentElement.lang==='et';
  const loadReports=async()=>{
    const response=await fetch('/api/payments/mine',{cache:'no-store'});
    const orders=response.ok?await response.json():{items:[]};
    const paid=orders.items.filter(row=>row.listing_id===id&&row.status==='paid');
    reportList.innerHTML=paid.map(row=>`<button type="button" class="button detail-secondary" data-report="${esc(row.id)}">${et?'Ava ostetud hetktõmmis':'Открыть оплаченный снимок'}</button>`).join('');
    return paid.length;
  };
  Promise.all([fetch('/api/payments/config').then(r=>r.json()),loadReports()])
    .then(([config])=>{
      reportStatus.textContent=config.reportEnabled?`${et?'Hind':'Стоимость'}: ${(config.reportPriceCents/100).toFixed(2)} €.`:(et?'Teenuse eest tasumine pole veel seadistatud.':'Оплата услуги пока не настроена.');
      reportButton.hidden=!config.reportEnabled;
      if(new URLSearchParams(location.search).get('payment')==='success'){
        reportStatus.textContent=et?'Ootame makse kinnitust…':'Ожидаем подтверждения оплаты…';
        let attempts=0;
        const timer=setInterval(async()=>{
          if(!app.isConnected||++attempts>24){clearInterval(timer);return;}
          try{if(await loadReports()){clearInterval(timer);reportStatus.textContent=et?'Makse kinnitatud.':'Оплата подтверждена.';}}catch{}
        },5000);
      }
    }).catch(()=>{reportStatus.textContent=et?'Teenus pole praegu saadaval.':'Услуга сейчас недоступна.';});
  reportButton.onclick=async()=>{
    reportButton.disabled=true;
    try{
      const response=await fetch('/api/payments/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({listingId:id})});
      if(response.status===401){location.href='/account';return;}
      const body=await response.json();if(!response.ok)throw Error(body.error||'Ошибка оплаты');
      location.href=body.url;
    }catch(error){reportStatus.textContent=error.message;reportButton.disabled=false;}
  };
  reportList.onclick=async event=>{
    const id=event.target.dataset.report;if(!id)return;
    const response=await fetch('/api/payments/report/'+encodeURIComponent(id));
    if(!response.ok)return;
    const {report}=await response.json();
    reportList.innerHTML=`<h3>${esc(report.brand)} ${esc(report.model)}</h3><p>${esc(report.year||'Не указано')} · ${esc(money(report.price))} · ${esc(report.source)}</p>
      <p>${et?'Täheldatud hind':'Цена наблюдалась'}: ${esc((report.priceHistory||[]).map(item=>`${item.date}: ${money(item.price)}`).join('; ')||(et?'Pole märgitud':'Не указано'))}</p>
      <p>${et?'VIN-ajalugu ei kuulu sellesse hetktõmmisesse.':'VIN-история в этот снимок не входит.'} <a href="${esc(report.url)}" target="_blank" rel="noopener noreferrer">${et?'Algne kuulutus':'Исходное объявление'} ↗</a></p>`;
  };
  app.addEventListener('click',e=>{const b=e.target.closest('[data-save]');if(b){const active=favorite(b.dataset.save);b.textContent=active?'♥':'♡';b.setAttribute('aria-pressed',active);}});
  let current = 0;
  function showPhoto(index) {
    if (!photos.length) return;
    current = (index + photos.length) % photos.length;
    const img = app.querySelector('#detail-image');
    img.classList.remove('photo-unavailable', 'low-resolution');
    img.dataset.fallback = current === 0 ? c.thumbnail || '' : '';
    img.src = photos[current];
    app.querySelector('#photo-counter').textContent = current + 1 + ' / ' + photos.length;
    app.querySelectorAll('[data-photo]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.photo === current)));
  }
  app.querySelectorAll('[data-photo]').forEach(b => b.onclick = () => showPhoto(+b.dataset.photo));
  app.querySelector('#photo-prev')?.addEventListener('click', () => showPhoto(current - 1));
  app.querySelector('#photo-next')?.addEventListener('click', () => showPhoto(current + 1));
  const dialog = app.querySelector('#photo-dialog');
  app.querySelector('#photo-expand')?.addEventListener('click', () => {
    const img = dialog.querySelector('img');
    img.classList.remove('photo-unavailable');
    img.src = photos[current];
    imageFallback(dialog);
    dialog.showModal();
  });
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
  });
  imageFallback(app);
  app.querySelector('#detail-save').onclick = e => {
    const yes = favorite(c.id);
    e.currentTarget.textContent = yes ? '♥' : '♡';
    e.currentTarget.setAttribute('aria-pressed', String(yes));
  };
}
