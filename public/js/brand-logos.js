import {esc} from './market-tools.js';
import {brandFiles} from './brand-manifest.js';
const key=value=>String(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z]/g,'');
const files=new Map(Object.entries(brandFiles).map(([name,file])=>[key(name),file]));
export function brandLogo(brand){
 const normalized=key(brand),file=files.get(normalized==='mercedes'?'mercedesbenz':normalized==='vw'?'volkswagen':normalized);
 return `<span class="brand-logo" aria-hidden="true">${file?`<img src="/assets/brands/normalized/${file.replace(/\.svg$/,'.png')}" alt="" loading="lazy">`:esc(String(brand).toUpperCase())}</span>`;
}
