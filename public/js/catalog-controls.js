const shapes = {
  sedan: 'M5 26 10 20 24 17 34 8 53 8 65 17 82 20 87 27 87 32 5 32Z',
  suv: 'M5 25 10 13 23 7 61 7 76 17 85 20 88 27 88 32 5 32Z',
  hatch: 'M5 26 10 15 26 8 54 8 70 19 83 22 87 27 87 32 5 32Z',
  coupe: 'M5 26 14 20 34 9 50 9 66 19 82 22 87 27 87 32 5 32Z',
  convertible: 'M5 26 13 20 30 18 42 17 51 9 55 9 60 19 83 22 87 27 87 32 5 32Z',
  wagon: 'M5 26 10 13 24 8 53 8 69 18 83 21 87 27 87 32 5 32Z',
  pickup: 'M5 26 5 20 30 20 30 9 54 9 65 19 82 22 87 27 87 32 5 32Z',
  van: 'M5 26 8 7 62 7 75 17 85 21 88 27 88 32 5 32Z'
};

export function bodyIcon(body) {
  const name = String(body).toLowerCase();
  if (!name || name==='не указано') return '<svg viewBox="0 0 92 42" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.5"><rect x="25" y="5" width="17" height="13" rx="3"/><rect x="50" y="5" width="17" height="13" rx="3"/><rect x="25" y="24" width="17" height="13" rx="3"/><rect x="50" y="24" width="17" height="13" rx="3"/></g></svg>';
  const type = /джип|кроссовер|suv/.test(name) ? 'suv'
    : /универсал|wagon/.test(name) ? 'wagon'
    : /хэтчбек|лифтбек|hatch/.test(name) ? 'hatch'
    : /кабриолет|convertible/.test(name) ? 'convertible'
    : /купе|coupe/.test(name) ? 'coupe'
    : /пикап|pickup/.test(name) ? 'pickup'
    : /минивэн|микроавтобус|фургон|van/.test(name) ? 'van' : 'sedan';
  return `<svg viewBox="0 0 92 42" aria-hidden="true">
    <path d="${shapes[type]}" fill="currentColor" opacity=".8"/>
    ${type === 'convertible' ? '' : '<path d="M37 11h15l11 8H34Z" fill="var(--surface)" opacity=".8"/>'}
    <circle cx="23" cy="31" r="7" fill="var(--ink)" stroke="var(--surface)" stroke-width="2"/>
    <circle cx="70" cy="31" r="7" fill="var(--ink)" stroke="var(--surface)" stroke-width="2"/>
    <circle cx="23" cy="31" r="2" fill="var(--surface)"/>
    <circle cx="70" cy="31" r="2" fill="var(--surface)"/>
  </svg>`;
}

export function availableModels(items, brands = []) {
  return [...new Set(items.filter(car => !brands.length || brands.includes(car.brand))
    .map(car => car.model).filter(Boolean))].sort((a,b) => a.localeCompare(b, 'ru'));
}

export function brandKey(value){
 const key=String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
 return key==='mercedes'?'mercedesbenz':key==='vw'?'volkswagen':key;
}

export function sortedBodies(items) {
  const counts = new Map();
  for (const {body} of items) if (body) counts.set(body, (counts.get(body)||0)+1);
  const unknown = v => /^не указано/i.test(v);
  return [...counts.keys()].sort((a,b)=>Number(unknown(a))-Number(unknown(b)) || counts.get(b)-counts.get(a) || a.localeCompare(b,'ru'));
}
