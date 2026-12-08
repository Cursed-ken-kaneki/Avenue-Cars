const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number = value => Number(String(value).replace(/[^0-9]/g,'')) || null;
const km = value => { const m = String(value).replace(/\s/g,'').match(/([\d,.]+)(тыс\.|tūkst\.|thous\.)?/i); if (!m) return null; return m[2] ? Math.round(parseFloat(m[1].replace(',','.')) * 1000) : number(m[1]); };
const fmt = n => n.toLocaleString('ru-RU');
export async function marketplace(app, api) {
  app.innerHTML = `<div class="wrap"><div class="market-intro"><small>SS.com · Латвия</small><h1>Автомобили с пробегом</h1><p>Предложения сторонних продавцов. Наличие и тип продавца уточняйте на SS.com.</p></div><div id="market">Загружаем объявления…</div></div>`;
  const container = document.querySelector('#market');
  try {
    const data = await api('/api/marketplace');
    const items = data.items.map(c => ({...c, numericPrice:number(c.price), numericYear:number(c.year), numericKm:km(c.mileage)}));
    const ceiling = (values, step, fallback) => Math.max(step, Math.ceil(Math.max(0,...values.filter(Number.isFinite),fallback)/step)*step);
    const maxPrice=ceiling(items.map(c=>c.numericPrice),1000,1000), maxKm=ceiling(items.map(c=>c.numericKm),10000,10000);
    const years=items.map(c=>c.numericYear).filter(y=>y>=1900&&y<=2100);
    const minYear=years.length?Math.min(...years):1980, maxYear=years.length?Math.max(...years):new Date().getFullYear();
    container.innerHTML=`<section class="market-filters" aria-label="Фильтры объявлений"><div class="filter-top"><h2>Найдите свой автомобиль</h2><button type="button" id="market-reset">Сбросить</button></div><label class="market-query">Марка или модель<input id="market-query" type="search" placeholder="Например, Volvo XC60"></label><div class="range-grid"><label>Цена до <output id="price-value"></output><input id="price-range" type="range" min="0" max="${maxPrice}" step="1000" value="${maxPrice}"></label><label>Год от <output id="year-value"></output><input id="year-range" type="range" min="${minYear}" max="${maxYear}" step="1" value="${minYear}"></label><label>Пробег до <output id="km-value"></output><input id="km-range" type="range" min="0" max="${maxKm}" step="10000" value="${maxKm}"></label></div><p class="filter-note">При изменении ползунка объявления без указанного значения исключаются.</p></section><p id="market-count" role="status"></p><div id="market-results" class="market-list"></div>`;
    const query=document.querySelector('#market-query'), price=document.querySelector('#price-range'), year=document.querySelector('#year-range'), mileage=document.querySelector('#km-range');
    function update(){
      document.querySelector('#price-value').textContent=+price.value===maxPrice?'Любая':fmt(+price.value)+' €';
      document.querySelector('#year-value').textContent=+year.value===minYear?'Любой':year.value;
      document.querySelector('#km-value').textContent=+mileage.value===maxKm?'Любой':fmt(+mileage.value)+' км';
      const q=query.value.trim().toLocaleLowerCase();
      const found=items.filter(c=>(c.brand+' '+c.model).toLocaleLowerCase().includes(q) && (+price.value===maxPrice || (c.numericPrice!==null && c.numericPrice<=+price.value)) && (+year.value===minYear || (c.numericYear!==null && c.numericYear>=+year.value)) && (+mileage.value===maxKm || (c.numericKm!==null && c.numericKm<=+mileage.value)));
      document.querySelector('#market-count').textContent='Найдено объявлений: '+found.length;
      document.querySelector('#market-results').innerHTML=found.length?found.map(c=>`<a class="market-card" href="${escapeHTML(c.url)}" target="_blank" rel="noopener noreferrer"><div class="market-photo">${c.image?`<img src="${escapeHTML(c.image.replace(/.th2.jpg$/,'.800.jpg'))}" data-thumbnail="${escapeHTML(c.image)}" alt="${escapeHTML(c.brand+' '+c.model)}" loading="lazy" referrerpolicy="no-referrer" onerror="if(this.dataset.thumbnail && this.src!==this.dataset.thumbnail){this.src=this.dataset.thumbnail}else{this.hidden=true;this.nextElementSibling.hidden=false}">`:''}<span ${c.image?'hidden':''}>Фото недоступно</span></div><div class="market-info"><small>SS.com · Латвия</small><h2>${escapeHTML(c.brand)} ${escapeHTML(c.model)}</h2><p>${escapeHTML(c.description || 'Подробности в оригинальном объявлении.')}</p><div class="market-spec"><span>Год <b>${escapeHTML(c.year || '—')}</b></span><span>Двигатель <b>${escapeHTML(c.engine || '—')}</b></span><span>Пробег <b>${escapeHTML(c.mileage || '—')}${c.numericKm===null?'':' км'}</b></span></div></div><div class="market-action"><div class="price">${escapeHTML(c.price || 'Цена не указана')}</div><span>Смотреть на SS.com ↗</span></div></a>`).join(''):'<p class="empty">По выбранным условиям ничего не найдено. Измените фильтры.</p>';
    }
    [query,price,year,mileage].forEach(input=>input.addEventListener('input',update));
    document.querySelector('#market-reset').onclick=()=>{query.value='';price.value=maxPrice;year.value=minYear;mileage.value=maxKm;update();};
    update();
  } catch(e){container.textContent=e.message;}
}
