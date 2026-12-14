const root = document.documentElement;
const saved = localStorage.getItem('avenue-theme');
root.dataset.theme = saved === 'dark' ? 'dark' : 'light';
const toggle = document.createElement('button');
toggle.className = 'theme-toggle';
toggle.type = 'button';
function update() {
  toggle.textContent = root.dataset.theme === 'dark' ? '☀' : '☾';
  toggle.setAttribute('aria-label', localStorage.getItem('avenue-language') === 'et' ? 'Vaheta värviteemat' : 'Переключить тему');
}
toggle.onclick = () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('avenue-theme', root.dataset.theme);
  update();
};
update();
document.querySelector('header').append(toggle);
