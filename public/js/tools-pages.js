import { profilePage } from './profile-page.js';
import {loginPage} from './account.js';
import {comparisonPage,pickerPage,favoritesPage} from './selection-pages.js';
import {card,imageFallback,favorite} from './listings.js';
import {esc,money,estimate,loanHTML,bindLoans} from './market-tools.js';
const head=(title,body)=>'<div class="showroom tools-page"><p class="sr-eyebrow">AVENUE / СЕРВИСЫ</p><h1>'+title+'</h1>'+body+'</div>';
const cards=items=>items.length?'<div class="home-cards">'+items.map(card).join('')+'</div>':'<p>Нет подходящих автомобилей.</p>';
export async function toolsPage(app,api,route){
  if(route==='/loan'){app.innerHTML=head('Автокредит',loanHTML());bindLoans(app);return;}
  if(route==='/account'&&!window.avenueUser){loginPage(app);return;}
  const data=await api('/api/listings'),items=data.items;
  if(route==='/compare')return comparisonPage(app,items);
  if(route==='/pick')return pickerPage(app,items);
  if(route==='/favorites')return favoritesPage(app,items);
  if(route==='/account')return profilePage(app,items,window.avenueUser);
  else if(route==='/market'){
    const prices=items.filter(c=>c.price>0).map(c=>c.price).sort((a,b)=>a-b), brands=Object.entries(items.reduce((a,c)=>(a[c.brand]=(a[c.brand]||0)+1,a),Object.create(null))).sort((a,b)=>b[1]-a[1]).slice(0,12);
    const deals=items.map(c=>({c,e:estimate(c,items)})).filter(x=>x.e?.percent>10).sort((a,b)=>b.e.percent-a.e.percent);
    app.innerHTML=head('Статистика рынка','<div class="tool-stats"><div>Объявлений<strong>'+items.length+'</strong></div><div>Медианная цена<strong>'+money(prices.length? (prices[Math.floor((prices.length-1)/2)]+prices[Math.floor(prices.length/2)])/2:NaN)+'</strong></div></div><h2>Популярные марки</h2>'+brands.map(([b,n])=>'<div class="tool-bar"><span>'+esc(b)+'</span><meter min="0" max="'+brands[0][1]+'" value="'+n+'"></meter><b>'+n+'</b></div>').join('')+'<h2>Выгодные предложения</h2>'+cards(deals.slice(0,12).map(x=>x.c)));
  } else if(route==='/admin'){
    app.innerHTML=head('Управление каталогом','<p>Доступ к обновлению защищён ключом администратора на сервере.</p><div class="tool-stats"><div>Объявлений<strong>'+items.length+'</strong></div></div>'+data.sources.map(s=>'<p>'+esc(s.label)+' · '+esc(s.state)+' · '+esc(s.updatedAt||'Нет даты')+'</p>').join('')+'<form id="admin-refresh" class="tool-form"><label>Ключ администратора<input type="password" name="key" required></label><button class="button">Обновить каталог</button><output></output></form>');
    app.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,o=f.querySelector('output');try{const r=await fetch('/api/admin/refresh',{method:'POST',headers:{Authorization:'Bearer '+f.elements.key.value}});const d=await r.json();o.textContent=r.ok?'Обновлено: '+d.count:d.error;}catch{o.textContent='Ошибка подключения';}};
  }
  imageFallback(app);
  app.onclick=e=>{const b=e.target.closest('[data-save]');if(b){const active=favorite(b.dataset.save);b.textContent=active?'♥':'♡';b.setAttribute('aria-pressed',active);}};
}
