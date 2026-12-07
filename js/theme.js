const key = 'ismd.theme';
const system = window.matchMedia('(prefers-color-scheme: dark)');
let preference = 'system';

export const getTheme = () => preference;
export const isDark = () => preference === 'dark' || (preference === 'system' && system.matches);

function applyTheme(value) {
  preference = value === 'light' || value === 'dark' ? value : 'system';
  document.documentElement.dataset.theme = isDark() ? 'dark' : 'light';
  window.dispatchEvent(new Event('themechange'));
}

export function setTheme(value) {
  applyTheme(value);
  try { localStorage.setItem(key, preference); } catch { /* Apply for this page when storage is blocked. */ }
}

let saved;
try { saved = localStorage.getItem(key); } catch { /* Follow the system when storage is blocked. */ }
applyTheme(saved);
system.addEventListener('change', () => applyTheme(preference));
window.addEventListener('storage', (event) => {
  if (event.key === key || event.key === null) applyTheme(event.newValue);
});
