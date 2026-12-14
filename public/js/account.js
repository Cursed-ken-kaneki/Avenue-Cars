import {esc} from './market-tools.js';
export async function accountRequest(path,body){
 const r=await fetch('/api/account/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Ошибка запроса');return data;
}
export function loginPage(app){
 let registration=false;
 function show(){
 app.innerHTML=`<div class="showroom"><section class="auth-layout"><div class="auth-copy"><p class="sr-eyebrow">AVENUE / ЛИЧНЫЙ КАБИНЕТ</p><h1>Ваш автомобильный мир.</h1><p>Сохраняйте автомобили, сравнивайте предложения и возвращайтесь к своим поискам.</p><div class="auth-benefits"><span>♡ Избранное</span><span>⇄ Сравнение</span><span>◷ История поиска</span></div></div><div class="auth-panel"><p class="sr-eyebrow">${registration?'НОВЫЙ ПРОФИЛЬ':'С ВОЗВРАЩЕНИЕМ'}</p><h2>${registration?'Регистрация':'Вход в кабинет'}</h2><form id="auth-form">${registration?'<label>Имя<input name="name" autocomplete="name" required minlength="2" maxlength="80"></label>':''}<label>Электронная почта<input type="email" name="email" autocomplete="email" required></label><label>Пароль<input name="password" type="password" minlength="8" maxlength="128" autocomplete="${registration?'new-password':'current-password'}" required></label><button class="button" type="submit">${registration?'Создать аккаунт':'Войти'}</button><p role="status" id="auth-status"></p></form><button class="selection-quiet" id="auth-switch">${registration?'Уже есть аккаунт? Войти':'Нет аккаунта? Зарегистрироваться'}</button></div></section></div>`;
 app.querySelector('#auth-switch').onclick=()=>{registration=!registration;show();};
 app.querySelector('#auth-form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,button=f.querySelector('button');button.disabled=true;try{await accountRequest(registration?'register':'login',Object.fromEntries(new FormData(f)));location.reload();}catch(err){app.querySelector('#auth-status').textContent=err.message;button.disabled=false;}};
 }show();
}
export function profileHeader(user){return `<div class="profile-banner"><div class="profile-avatar">${esc(user.name.slice(0,1).toUpperCase())}</div><div><h2>${esc(user.name)}</h2><p>${esc(user.email)}</p></div><button id="account-logout" class="selection-quiet">Выйти</button></div>`;}
