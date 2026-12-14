import { accountRequest } from './account.js';
import { card, imageFallback, saved, favorite, matchesSavedSearch } from './listings.js';
import { esc, money, read, write, recommend } from './market-tools.js';
import { selectedCars } from './selection-pages.js';

const sections = [
  ['favorites', '♡', 'Избранное'],
  ['history', '◷', 'История просмотров'],
  ['searches', '⌕', 'Сохранённые поиски'],
  ['alerts', '↗', 'Уведомления']
];

export function profilePage(app, items, user) {
  let tab = 'favorites';
  const empty = (icon, title, action = '') => '<div class="profile-empty"><i>'+icon+'</i><h3>'+title+'</h3>'+action+'</div>';
  const grid = cars => '<div class="profile-car-grid">'+cars.map(card).join('')+'</div>';
  function render() {
    const ids = saved(), history = read('history'), searches = read('searches'), alerts = read('price-alerts');
    const counts = {favorites:ids.length, history:history.length, searches:searches.length, alerts:alerts.length};
    const favorites = selectedCars(items, ids), viewed = selectedCars(items, history);
    const catalogLink = '<a class="button" href="/catalog">Открыть каталог →</a>';
    let content;
    if (tab === 'favorites') content = favorites.length ? grid(favorites) : empty('♡','Здесь будут ваши автомобили',catalogLink);
    if (tab === 'history') content = viewed.length ? grid(viewed) : empty('◷','История пока пуста',catalogLink);
    if (tab === 'searches') content = searches.length ? searches.map((s,i)=>{
      const matches = s.params !== undefined ? items.filter(c=>matchesSavedSearch(c,s.params)) : recommend(items,s);
      const params = s.params !== undefined ? s.params : new URLSearchParams({priceMax:s.budget,fuel:s.fuel||'',body:s.body||'',transmission:s.transmission||'',year:s.year||''}).toString();
      const count = matches.filter(c=>!(s.seen||[]).includes(c.id)).length;
      return '<article class="profile-record"><div><strong>Сохранённые фильтры</strong><p>Новых объявлений: '+count+'</p></div><a href="/catalog?'+esc(params)+'">Открыть поиск →</a><button type="button" data-delete-search="'+i+'" class="profile-quiet">Удалить</button></article>';
    }).join('') : empty('⌕','Сохранённых поисков пока нет',catalogLink);
    if (tab === 'alerts') content = alerts.length ? alerts.map(a=>'<article class="profile-record"><div><strong>'+esc(a.title)+'</strong><p>'+money(a.old)+' → '+money(a.price)+'</p></div></article>').join('') : empty('↗','Изменений цен пока нет.');
    app.innerHTML = '<div class="showroom profile-page"><p class="sr-eyebrow">AVENUE / ЛИЧНЫЙ КАБИНЕТ</p><div class="profile-hero"><div class="profile-initial">'+esc(user.name.slice(0,1).toUpperCase())+'</div><div class="profile-identity"><p>Ваш профиль</p><h1>'+esc(user.name)+'</h1><p>'+esc(user.email)+'</p></div><button id="account-logout" class="profile-quiet">Выйти</button></div><div class="profile-layout"><aside class="profile-menu" aria-label="Личный кабинет">'+sections.map(([key,icon,label])=>'<button type="button" data-profile-tab="'+key+'" aria-pressed="'+(tab===key)+'"><i>'+icon+'</i><span>'+label+'</span><b>'+counts[key]+'</b></button>').join('')+'<a href="/compare">⇄ Сравнение</a></aside><section class="profile-content"><div class="profile-section-head"><h2>'+sections.find(s=>s[0]===tab)[2]+'</h2><span>'+counts[tab]+'</span></div>'+content+(tab==='favorites'&&ids.length>favorites.length?'<p class="muted">Недоступны в текущей выборке: '+(ids.length-favorites.length)+'</p>':'')+'</section></div></div>';
    imageFallback(app);
  }
  app.onclick = async e => {
    const tabButton = e.target.closest('[data-profile-tab]');
    if(tabButton){tab=tabButton.dataset.profileTab;render();return;}
    const heart = e.target.closest('[data-save]');
    if(heart){favorite(heart.dataset.save);render();return;}
    const remove = e.target.closest('[data-delete-search]');
    if(remove){write('searches',read('searches').filter((_,i)=>i!==Number(remove.dataset.deleteSearch)));render();return;}
    if(e.target.closest('#account-logout')){await accountRequest('logout',{});location.reload();}
  };
  render();
}
