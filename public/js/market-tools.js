export const money = n => Number.isFinite(n) ? new Intl.NumberFormat('ru-RU').format(Math.round(n))+' €' : 'Не указано';
export const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const same = (a,b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const sameModel = (a,b) => String(a || '').replace(/\s+/g,'').toLowerCase() === String(b || '').replace(/\s+/g,'').toLowerCase();
export function estimate(car, items) {
  if (!car.price || !car.year || !car.model) return null;
  const peers = items.filter(x=>x.id!==car.id && x.price>0 && x.year && same(x.brand,car.brand) && sameModel(x.model,car.model) && Math.abs(x.year-car.year)<=3 && (!car.fuel || car.fuel==='Не указано' || same(x.fuel,car.fuel)) && (car.mileage==null || x.mileage!=null && Math.abs(x.mileage-car.mileage)<=80000));
  if(peers.length<2) return null;
  const prices=peers.map(x=>x.price).sort((a,b)=>a-b), mid=Math.floor(prices.length/2);
  const median=prices.length%2?prices[mid]:(prices[mid-1]+prices[mid])/2;
  return {median,count:prices.length,difference:median-car.price,percent:(median-car.price)/median*100};
}
export function payment(price, down, annual, months) {
  if (![price,down,annual,months].every(Number.isFinite)||price<=0||down<0||down>price||annual<0||!Number.isInteger(months)||months<1) return null;
  const principal=price-down,r=annual/1200;
  const monthly=r?principal*r/(-Math.expm1(-months*Math.log1p(r))):principal/months;
  return {monthly,total:monthly*months+down,interest:monthly*months-principal};
}
export function recommend(items,{budget,fuel='',body='',transmission='',year=0}={}) {
  return items.filter(c=>c.price>0 && c.price<=budget && (!fuel||c.fuel===fuel)&&(!body||c.body===body)&&(!transmission||c.transmission===transmission)&&(!year||c.year>=year)).sort((a,b)=>(b.year||0)-(a.year||0)||(a.mileage??Infinity)-(b.mileage??Infinity)||a.price-b.price);
}
export function storageKey(key){return 'avenue-'+(globalThis.avenueUser?.id?'user-'+globalThis.avenueUser.id+'-':'')+key;}
export function read(key,fallback=[]) {try{return JSON.parse(localStorage.getItem(storageKey(key)))??fallback;}catch{return fallback;}}
export function write(key,value){
 localStorage.setItem(storageKey(key),JSON.stringify(value));
 if(globalThis.avenueUser?.id) fetch('/api/account/state',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({state:{[key]:value}}),keepalive:true}).catch(()=>{});
}
export async function syncProfile(){
 const keys=['listing-favorites','compare','history','searches','price-alerts','seen-prices','catalog-filters'];
 const response=await fetch('/api/account/state',{cache:'no-store'});
 if(!response.ok)return;
 const {state}=await response.json();
 const initial={};
 for(const key of keys){
   if(Object.hasOwn(state,key))localStorage.setItem(storageKey(key),JSON.stringify(state[key]));
   else {const raw=localStorage.getItem(storageKey(key));if(raw!==null)try{initial[key]=JSON.parse(raw);}catch{}}
 }
 if(Object.keys(initial).length)await fetch('/api/account/state',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({state:initial})});
}
export function toggleCompare(id){const ids=read('compare');if(ids.includes(id)){write('compare',ids.filter(x=>x!==id));return false;}if(ids.length>=4)return null;write('compare',[...ids,id]);return true;}
export function compareButton(id){const active=read('compare').includes(id);return '<button type="button" class="tool-compare" data-compare="'+esc(id)+'" aria-pressed="'+active+'" title="Сравнить автомобиль">'+(active?'✓':'⇄')+'</button>';}
export function marketHTML(c,items){
 const e=estimate(c,items), peers=items.filter(x=>x.id!==c.id&&same(x.brand,c.brand)&&same(x.model,c.model)&&x.price>0);
 const prices=peers.map(x=>x.price);
 const range=prices.length?'<div class="market-mini-stats"><div><small>Похожих по модели</small><strong>'+prices.length+'</strong></div><div><small>Диапазон предложений</small><strong>'+money(Math.min(...prices))+' – '+money(Math.max(...prices))+'</strong></div></div>':'<p class="muted">Других объявлений этой модели в каталоге пока нет.</p>';
 return '<section class="listing-panel tool-panel"><p class="sr-eyebrow">АНАЛИЗ ЦЕН</p><h2>Статистика рынка</h2>'+range+(!e?'<p>Недостаточно сопоставимых объявлений для надёжной оценки стоимости.</p>':'<strong class="tool-big">'+money(e.median)+'</strong><p>Медианная цена '+e.count+' сопоставимых объявлений</p><div class="market-meter"><i style="left:'+Math.max(3,Math.min(97,50-e.percent))+'%"></i></div><p>'+(e.percent>10?'Дешевле рынка':e.percent< -10?'Дороже рынка':'Близко к рынку')+' · '+Math.abs(e.percent).toFixed(1)+'% · '+money(Math.abs(e.difference))+'</p>')+'<small>Ориентир по ценам объявлений в текущем каталоге, не профессиональная оценка.</small></section>';
}
export function loanHTML(price=null){return '<section class="listing-panel tool-panel"><h2>Калькулятор автокредита</h2><form data-loan class="tool-form"><label>Цена, €<input name="price" type="number" min="1" value="'+(price>0?price:'')+'" placeholder="Введите цену" required></label><label>Взнос, €<input name="down" type="number" min="0" value="0" required></label><label>Ставка, % годовых<input name="rate" type="number" min="0" max="100" step="0.1" value="7" required></label><label>Срок, месяцев<input name="months" type="number" min="1" max="120" value="60" required></label><output class="tool-big"></output></form><small>Условный аннуитетный расчёт без комиссий и страховки. Не предложение банка.</small></section>';}
export function bindLoans(root){root.querySelectorAll('[data-loan]').forEach(form=>{const update=()=>{const {price,down,rate,months}=form.elements;const p=form.checkValidity()?payment(+price.value,+down.value,+rate.value,+months.value):null;form.querySelector('output').textContent=p?money(p.monthly)+' / мес. · Всего '+money(p.total)+' · Проценты '+money(p.interest):'Проверьте параметры';};form.oninput=update;form.onsubmit=e=>e.preventDefault();update();});}
