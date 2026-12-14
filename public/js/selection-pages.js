import {card,imageFallback,saved,favorite} from './listings.js';
import {esc,money,read,write,recommend} from './market-tools.js';
import {equipmentGroups} from './equipment-data.js';
import {bodyIcon} from './catalog-controls.js';

const title = (kicker,heading,description,action='') => `<div class="selection-heading"><div><p class="sr-eyebrow">${kicker}</p><h1>${heading}</h1><p>${description}</p></div>${action}</div>`;
const link = (href,label) => `<a class="selection-link" href="${href}">${label}</a>`;
const empty = (icon,heading,description) => `<div class="selection-empty"><span aria-hidden="true">${icon}</span><h2>${heading}</h2><p>${description}</p>${link('/catalog','Открыть каталог →')}</div>`;
const grid = cars => `<div class="selection-grid">${cars.map(card).join('')}</div>`;
const format = (v,unit='') => v==null||v===''?'Не указано':typeof v==='number'?v.toLocaleString('ru-RU')+unit:esc(v);
export const selectedCars = (items,ids) => ids.map(id=>items.find(c=>c.id===id)).filter(Boolean);
export const different = values => new Set(values.map(v=>v??null)).size>1;
function wireFavorites(root,rerender){
  root.onclick=e=>{
    const b=e.target.closest('[data-save]');
    if(!b)return;
    const active=favorite(b.dataset.save);
    if(rerender)return rerender();
    root.querySelectorAll('[data-save]').forEach(x=>{if(x.dataset.save===b.dataset.save){x.textContent=active?'♥':'♡';x.classList.toggle('is-saved',active);x.setAttribute('aria-pressed',String(active));}});
  };
}
export function favoritesPage(app,items){
  const show=()=>{
    const ids=saved(),cars=selectedCars(items,ids);
    app.innerHTML=`<div class="showroom selection-page">${title('AVENUE / ВАША КОЛЛЕКЦИЯ','Избранное','Сохраняйте понравившиеся автомобили и возвращайтесь к ним в любое время.',link('/catalog','← В каталог'))}
      <div class="selection-section-top"><h2>Сохранённые автомобили <span class="selection-count">${cars.length}</span></h2></div>
      ${cars.length?grid(cars):empty('♡','Здесь будут ваши автомобили','Нажмите на сердечко в каталоге, чтобы добавить автомобиль в избранное.')}
      ${ids.length>cars.length?`<p class="selection-note">Недоступны в текущей выборке: ${ids.length-cars.length}. Сохранённые записи не удалены.</p>`:''}</div>`;
    imageFallback(app);
  };
  show();wireFavorites(app,show);
}
const rows=[['Цена','price',' €'],['Год выпуска','year',''],['Пробег','mileage',' км'],['Топливо','fuel',''],['Коробка передач','transmission',''],['Кузов','body',''],['Мощность','power',''],['Двигатель','engine',''],['Привод','drive',''],['Цвет','color',''],['Техосмотр','inspection','']];
function compareCell(value,key,values){
  const nums=values.filter(Number.isFinite);
  const best=nums.length===values.length&&nums.length>1&&different(nums)&&(['price','mileage'].includes(key)?value===Math.min(...nums):key==='year'&&value===Math.max(...nums));
  return `<td class="${best?'compare-best':''}">${key==='price'?money(value):format(value,key==='mileage'?' км':'')}${best?'<small>Лучшее значение</small>':''}</td>`;
}
function equipmentLabel(car, key) {
  if (car.equipment?.[key] === true) return '✓ Есть';
  if (car.factoryEquipment?.some(ref => ref.keys.includes(key))) return 'По данным производителя';
  return car.equipment?.[key] === false ? 'Не отмечено' : 'Не указано';
}

export function comparisonPage(app,items){
  let onlyDiff=false;
  const show=()=>{
    const ids=read('compare'),cars=selectedCars(items,ids);
    const cols=cars.length;
    const dataRows=rows.filter(([,k])=>!onlyDiff||different(cars.map(c=>c[k])));
    const equipment=equipmentGroups.map(g=>({...g,options:g.items.map((label,i)=>({label,key:g.id+':'+i})).filter(({key})=>cars.some(c=>equipmentLabel(c,key)!=='Не указано')&&(!onlyDiff||different(cars.map(c=>equipmentLabel(c,key)))))})).filter(g=>g.options.length);
    app.innerHTML=`<div class="showroom selection-page">${title('AVENUE / ИНСТРУМЕНТЫ','Сравнение автомобилей','Посмотрите характеристики рядом и выберите подходящий вариант.',link('/catalog','+ Добавить автомобиль'))}
      ${cols?`<div class="compare-toolbar"><div><strong>${cols} из 4</strong><span> автомобилей выбрано</span></div><div class="compare-actions"><label class="compare-switch"><input type="checkbox" id="compare-diff" ${onlyDiff?'checked':''}> Только различия</label><button class="selection-quiet" id="compare-clear">Очистить</button></div></div>
      <div class="compare-scroll" tabindex="0" aria-label="Таблица сравнения"><table class="compare-table" style="--cars:${cols}"><thead><tr><th><div class="compare-legend"><strong>Ваш выбор</strong><p>Зелёным отмечены меньшая цена и пробег, более новый год.</p></div></th>${cars.map(c=>`<th><article class="compare-car"><button class="compare-remove" data-remove="${esc(c.id)}" aria-label="Убрать ${esc(c.brand+' '+c.model)}">×</button><a href="/listing/${esc(c.id)}">${c.image?`<img src="${esc(c.image)}" data-fallback="${esc(c.thumbnail||'')}" alt="${esc(c.brand+' '+c.model)}">`:'<div class="compare-no-photo">Фото не предоставлено</div>'}</a><div class="compare-car-info"><small>${format(c.year)}</small><h2><a href="/listing/${esc(c.id)}">${esc(c.brand+' '+c.model)}</a></h2><strong>${money(c.price)}</strong><a class="button" href="/listing/${esc(c.id)}">Подробнее ↗</a></div></article></th>`).join('')}</tr></thead><tbody><tr class="compare-group"><th colspan="${cols+1}">Основные характеристики</th></tr>${dataRows.map(([label,key])=>`<tr><th scope="row">${label}</th>${cars.map(c=>compareCell(c[key],key,cars.map(x=>x[key]))).join('')}</tr>`).join('')||`<tr><td colspan="${cols+1}">Различий в известных характеристиках нет.</td></tr>`}
      ${equipment.map(g=>`<tr class="compare-group"><th colspan="${cols+1}">${esc(g.title)}</th></tr>${g.options.map(({label,key})=>`<tr><th scope="row">${esc(label)}</th>${cars.map(c=>{const v=c.equipment?.[key];return `<td class="${v===true?'compare-yes':'compare-muted'}">${equipmentLabel(c,key)}</td>`;}).join('')}</tr>`).join('')}`).join('')}</tbody></table></div>`:empty('⇄','Добавьте автомобили для сравнения','Выберите до четырёх автомобилей с помощью кнопки сравнения в каталоге.')}
      ${ids.length>cols?`<p class="selection-note">Не найдены в текущем каталоге: ${ids.length-cols}. <button id="compare-prune" class="selection-quiet">Убрать недоступные</button></p>`:''}</div>`;
    const sync=()=>{document.querySelector('#compare-count').textContent=read('compare').length;show();};
    app.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{write('compare',read('compare').filter(x=>x!==b.dataset.remove));sync();});
    app.querySelector('#compare-clear')?.addEventListener('click',()=>{write('compare',[]);sync();});
    app.querySelector('#compare-prune')?.addEventListener('click',()=>{write('compare',cars.map(c=>c.id));sync();});
    app.querySelector('#compare-diff')?.addEventListener('change',e=>{onlyDiff=e.target.checked;show();});
    imageFallback(app);
  };show();
}
function choices(items,key,label,icon){
  const values=[...new Set(items.map(c=>c[key]).filter(Boolean))].sort();
  return `<fieldset class="pick-field"><legend>${label}</legend><div class="pick-options">${['',...values].map(v=>`<label class="pick-option"><input type="radio" name="${key}" value="${esc(v)}" ${v?'':'checked'}><span>${v&&icon?bodyIcon(v):''}${esc(v||'Любые')}</span></label>`).join('')}</div></fieldset>`;
}
export function pickerPage(app,items){
  const max=Math.max(50000,Math.ceil(items.reduce((n,c)=>Math.max(n,c.price||0),0)/1000)*1000);
  app.innerHTML=`<div class="showroom selection-page">${title('AVENUE / ПЕРСОНАЛЬНЫЙ ПОИСК','Умный подбор','Задайте пожелания, а мы найдём подходящие объявления из каталога.',link('/catalog','← В каталог'))}
  <div class="pick-layout"><form id="pick" class="pick-panel"><div class="pick-heading"><span>01</span><div><h2>Ваши пожелания</h2><p>Настройте параметры поиска</p></div></div>
  <div class="pick-budget"><label for="pick-budget">Максимальный бюджет</label><div class="pick-budget-input"><input id="pick-budget" name="budget" type="number" min="1" max="${max}" value="15000" required><span>€</span></div><input id="pick-range" type="range" min="0" max="${max}" step="500" value="15000" aria-label="Максимальный бюджет"><div class="pick-range-label"><span>0 €</span><span>${money(max)}</span></div><div class="pick-presets">${[5000,10000,15000,25000].map(n=>`<button type="button" data-budget="${n}">${money(n)}</button>`).join('')}</div></div>
  ${choices(items,'body','Тип кузова',true)}${choices(items,'fuel','Топливо')}${choices(items,'transmission','Коробка передач')}
  <label class="pick-year">Год выпуска от<input name="year" type="number" min="1900" max="2100" placeholder="Любой год"></label>
  <button class="button pick-submit" type="submit">Показать автомобили →</button><button class="selection-quiet" type="reset">Сбросить параметры</button></form>
  <section class="pick-content"><div class="pick-intro"><div class="pick-heading"><span>02</span><div><h2>Подходящие автомобили</h2><p>Результаты по вашему бюджету и параметрам</p></div></div><button id="save-search" class="selection-link" type="button">♡ Сохранить поиск</button></div><div id="pick-results" aria-live="polite"></div></section></div></div>`;
  const f=app.querySelector('#pick'),budget=f.elements.budget,range=app.querySelector('#pick-range');
  const run=()=>{const p=Object.fromEntries(new FormData(f));return {...p,budget:+p.budget,year:+p.year};};
  let active=run();
  const syncBudget=()=>{range.value=budget.value;app.querySelectorAll('[data-budget]').forEach(b=>b.classList.toggle('active',+b.dataset.budget===+budget.value));};
  const show=()=>{active=run();const found=recommend(items,active);app.querySelector('#pick-results').innerHTML=`<div class="pick-results-head"><strong>${found.length} <span>найдено</span></strong><small>Сначала более новые и с меньшим пробегом</small></div>${found.length?grid(found.slice(0,30)):empty('⌕','Ничего не найдено','Попробуйте увеличить бюджет или выбрать другие параметры.')}${found.length>30?`<a class="selection-link" href="/catalog?${new URLSearchParams({priceMax:active.budget,body:active.body,fuel:active.fuel,transmission:active.transmission,year:active.year||'',sort:'year'})}">Все ${found.length} объявлений →</a>`:''}`;imageFallback(app);};
  range.oninput=()=>{budget.value=Math.max(1,+range.value);syncBudget();};
  budget.oninput=syncBudget;
  app.querySelectorAll('[data-budget]').forEach(b=>b.onclick=()=>{budget.value=b.dataset.budget;syncBudget();});
  f.onsubmit=e=>{e.preventDefault();show();app.querySelector('#save-search').textContent='♡ Сохранить поиск';};
  f.onreset=()=>setTimeout(()=>{syncBudget();show();app.querySelector('#save-search').textContent='♡ Сохранить поиск';},0);
  app.querySelector('#save-search').onclick=e=>{const searches=read('searches');const equal=s=>['budget','year','body','fuel','transmission'].every(k=>s[k]===active[k]);if(!searches.some(equal))write('searches',[...searches,{...active,seen:recommend(items,active).map(c=>c.id)}]);e.currentTarget.textContent='✓ Поиск сохранён';};
  syncBudget();show();wireFavorites(app);
}
