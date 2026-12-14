import {syncProfile} from './js/market-tools.js';
import {migrateGuest} from './js/profile-migration.js';
import {accountRequest} from './js/account.js';
import { toolsPage } from './js/tools-pages.js';
import { toggleCompare,read,write } from './js/market-tools.js';
import { home } from './js/home.js';
import { listings, listingDetail } from './js/listings.js';

const app = document.querySelector('#app');
const route = location.pathname;
let catalogVersion;
const catalogSignature = items => JSON.stringify(items.map(car => [car.id, car.price, car.equipment]));
async function api(url) {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Ошибка запроса');
  if(url==='/api/listings'){
    catalogVersion = catalogSignature(data.items);
    const old=read('seen-prices',{}), alerts=read('price-alerts');
    const favorites = read('listing-favorites');
    let pricesChanged = false;
    let alertsChanged = false;
    for (const car of data.items) {
      if (!(car.price > 0) || old[car.id] === car.price) continue;
      if (old[car.id] > car.price && favorites.includes(car.id)) {
        alerts.unshift({ title: car.brand + ' ' + car.model, old: old[car.id], price: car.price });
        alertsChanged = true;
      }
      old[car.id] = car.price;
      pricesChanged = true;
    }
    if (pricesChanged) write('seen-prices', old);
    if (alertsChanged) write('price-alerts', alerts.slice(0, 100));
  }
  return data;
}
document.querySelectorAll('nav a').forEach(a => {
  if (a.getAttribute('href') === route) a.setAttribute('aria-current','page');
});
async function render() {
  if(route==='/pick'){location.replace('/catalog');return;}
  try{const {user}=await accountRequest('me');if(user){document.querySelector('nav a[href="/account"]').textContent=user.name;migrateGuest(localStorage,user.id);window.avenueUser=user;await syncProfile();}}catch{}
  document.querySelector('#compare-count').textContent=read('compare').length;
  if (route.startsWith('/listing/')) return listingDetail(app, api, route.split('/')[2]);
  if (['/compare','/market','/account','/loan','/admin','/favorites'].includes(route)) return toolsPage(app,api,route);
  if (route === '/') return home(app, api);
  if (['/catalog','/marketplace','/favorites'].includes(route)) return listings(app,
      api,{favoritesOnly:route==='/favorites'});
  app.innerHTML='<div class="showroom"><h1>Страница не найдена</h1><a class="button" href="/catalog">Вернуться в каталог</a></div>';
}
render().catch(error => {
  app.textContent=error.message;
});

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-compare]');if(!b)return;
  const active=toggleCompare(b.dataset.compare);
  if(active===null){alert(document.documentElement.lang === 'et'
      ? 'Võrrelda saab kuni nelja autot.'
      : 'Можно сравнить не более четырёх автомобилей.');return;}
  document.querySelectorAll('[data-compare]').forEach(x=>{if(x.dataset.compare===b.dataset.compare){x.setAttribute('aria-pressed',active);x.textContent=active?'✓':'⇄';}});
  document.querySelector('#compare-count').textContent=read('compare').length;
});
document.querySelector('#compare-count').textContent=read('compare').length;

// Keep an open catalog in sync without losing the user's input while editing.
setInterval(async () => {
  if (document.hidden || document.activeElement?.closest('input,select,textarea,form')) return;
  try {
    const previous = catalogVersion;
    const data = await api('/api/listings');
    if (!previous || previous === catalogSignature(data.items)) return;
    const scrollPosition = window.scrollY;
    if (route === '/' ) await home(app, api);
    else if (route === '/catalog' || route === '/marketplace') await listings(app, api);
    else if (route === '/favorites') await toolsPage(app, api, route);
    else if (route.startsWith('/listing/') && window.avenueDemoCheckoutDone !== route.split('/')[2]) await listingDetail(app, api, route.split('/')[2]);
    else if (route === '/compare' || route === '/market') await toolsPage(app, api, route);
    window.scrollTo(0, scrollPosition);
  } catch (error) {
    console.warn('Catalog check:', error);
  }
}, 60_000);
