import {brandLogo} from './brand-logos.js';
import { bodyIcon, availableModels } from './catalog-controls.js';
import { card, imageFallback, favorite, saved } from './listings.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);
const number = n => new Intl.NumberFormat('ru-RU').format(n);

export function catalogLink(filters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== '' && value != null) params.set(key, String(value));
  }
  return '/catalog' + (params.size ? '?' + params : '');
}

export function homeCollections(items) {
  const newest = [...items].sort((a,b) => (Date.parse(b.observedAt) || 0) - (Date.parse(a.observedAt) || 0));
  return {
    newest: newest.slice(0, 3),
    affordable: newest.filter(c => c.price != null && c.price <= 5000).slice(0, 3),
    electric: newest.filter(c => c.fuel === 'Электричество').slice(0, 3)
  };
}

function section(title, subtitle, items, url) {
  return `<section class="home-section">
    <div class="home-section-head"><div><p class="sr-eyebrow">${subtitle}</p><h2>${title}</h2></div>
      <a class="home-link" href="${esc(url)}">Смотреть все →</a></div>
    ${items.length ? `<div class="home-cards">${items.map(card).join('')}</div>` : '<p class="home-empty">Пока нет предложений в этой подборке.</p>'}
  </section>`;
}

export async function home(app, api) {
  app.innerHTML = '<div class="showroom"><h1>Загрузка автомобилей…</h1></div>';
  let items = [];
  let unavailable = false;
  try { items = (await api('/api/listings')).items || []; } catch { unavailable = true; }
  const brands = [...new Set(items.map(c=>c.brand).filter(Boolean))].sort();
  const bodies = [...new Set(items.map(c=>c.body).filter(Boolean))].sort();
  const collections = homeCollections(items);
  const popular = [...brands].sort((a,b)=>items.filter(c=>c.brand===b).length-items.filter(c=>c.brand===a).length);
  app.innerHTML = `<div class="showroom avenue-home">
    <section class="home-hero">
      <div class="home-hero-copy">
        <p class="home-kicker"><span></span> АВТОМОБИЛЬНЫЙ МАРКЕТПЛЕЙС</p>
        <h1>Твой следующий<br>автомобиль<br><em>начинается здесь.</em></h1>
        <p>Открой для себя автомобили в странах Балтии. Найди подходящее предложение и свяжись с продавцом напрямую.</p>
        <a class="home-primary" href="/catalog">Найти автомобиль <span>↗</span></a>
      </div>
      <div class="home-hero-art" role="img" aria-label="Audi — фотография автомобиля"></div>
      <div class="home-hero-count"><strong>${number(items.length)}</strong><span>объявлений в каталоге</span></div>
    </section>
    <section class="home-search">
      <div class="home-section-head"><div><p class="sr-eyebrow">01 / ПОИСК</p><h2>Найди свой автомобиль</h2></div></div>
      <form id="home-search" action="/catalog" method="get">
        <label>Марка<select name="brand"><option value="">Все марки</option>${brands.map(b=>`<option value="${esc(b)}">${esc(b)}</option>`).join('')}</select></label>
        <label>Модель<select name="model"><option value="">Все модели</option></select></label>
        <label>Цена от, €<input name="priceMin" type="number" min="0" placeholder="0"></label>
        <label>Цена до, €<input name="priceMax" type="number" min="0" placeholder="Без ограничения"></label>
        <button class="home-primary" type="submit">Показать автомобили →</button>
      </form>
      ${unavailable ? '<p class="muted">Каталог временно недоступен. Попробуйте открыть его позже.</p>' : ''}
    </section>
    <div class="home-discovery"><section class="home-section"><div class="home-section-head"><div><p class="sr-eyebrow">02 / КАТЕГОРИИ</p><h2>Выберите свой тип автомобиля</h2></div><a class="home-link" href="/catalog">Все кузова →</a></div>
      <div class="home-types">${bodies.map(b=>`<a href="${esc(catalogLink({body:b}))}">${bodyIcon(b)}<strong>${esc(b)}</strong><small>${items.filter(c=>c.body===b).length} авто</small></a>`).join('')}
        <a href="${esc(catalogLink({fuel:'Электричество'}))}"><span class="home-electric-icon">ϟ</span><strong>Электромобили</strong><small>${items.filter(c=>c.fuel==='Электричество').length} авто</small></a></div>
    </section>
    <section class="home-section"><div class="home-section-head"><div><p class="sr-eyebrow">03 / МАРКИ</p><h2>Популярные марки</h2></div><a class="home-link" href="/catalog">Все марки →</a></div>
      <div class="home-brands">${popular.map(b=>`<a href="${esc(catalogLink({brand:b}))}">${brandLogo(b)}<strong>${esc(b)}</strong><small>${items.filter(c=>c.brand===b).length} авто</small></a>`).join('')}</div>
    </section>
    </div>
    ${section('Новые объявления','04 / СВЕЖИЕ ПРЕДЛОЖЕНИЯ',collections.newest,catalogLink({sort:'new'}))}
    <div class="home-collections">
    ${section('Автомобили до 5 000 €','05 / ДОСТУПНЫЕ АВТО',collections.affordable,catalogLink({priceMax:5000}))}
    ${section('Электромобили','06 / ЭЛЕКТРОТЯГА',collections.electric,catalogLink({fuel:'Электричество'}))}
    </div>
    <section class="home-about"><div><p class="sr-eyebrow">07 / О НАС</p><h2>АВЕНЮ. Автомобили с характером.</h2><p>Мы собираем предложения в одном каталоге, чтобы поиск автомобиля был проще. Avenue — агрегатор, а не продавец автомобилей.</p></div><a class="home-primary" href="/catalog">Перейти в каталог ↗</a></section>
  </div>`;
  const form = app.querySelector('#home-search');
  const updateModels = () => {
    const brand = form.elements.brand.value;
    form.elements.model.innerHTML = '<option value="">Все модели</option>' + availableModels(items,brand?[brand]:[]).map(m=>`<option value="${esc(m)}">${esc(m)}</option>`).join('');
  };
  form.elements.brand.addEventListener('change', updateModels);
  updateModels();
  form.addEventListener('submit', event => {
    const min = form.elements.priceMin;
    const max = form.elements.priceMax;
    max.setCustomValidity(max.value !== '' && Number(max.value) < Number(min.value || 0) ? (document.documentElement.lang === 'et'
        ? 'Maksimumhind peab olema vähemalt miinimumhind'
        : 'Цена до должна быть не меньше цены от') : '');
    if (!form.reportValidity()) event.preventDefault();
  });
  form.elements.priceMax.addEventListener('input',()=>form.elements.priceMax.setCustomValidity(''));
  form.elements.priceMin.addEventListener('input',()=>form.elements.priceMax.setCustomValidity(''));
  app.addEventListener('click', event => {
    const button = event.target.closest('[data-save]');
    if (!button) return;
    favorite(button.dataset.save);
    const active = saved().includes(button.dataset.save);
    app.querySelectorAll('[data-save]').forEach(b=>{
      if(b.dataset.save!==button.dataset.save)return;
      b.classList.toggle('is-saved',active); b.setAttribute('aria-pressed',String(active)); b.textContent=active?'♥':'♡';
    });
  });
  imageFallback(app);
}
