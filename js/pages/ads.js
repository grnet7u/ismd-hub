/* Зар (Chatly-гийн "Зар" хэсгээс): хайлт, ангилал, зар оруулах (зураг ≤4), дэлгэрэнгүй, өөрийн зарыг устгах. Demo: localStorage. */
import { session, toast, modal } from '../ui.js';
import { esc } from '../util.js';
import { AD_CATEGORIES, MAX_AD_IMAGES, categoryOf, listAds, createAd, deleteAd, profileOf, avatarHtml, timeAgo, fileToDataUrl, ensureCss, t2 } from '../ext/t2.js';
import * as store from '../store.js';

let q = '', category = '';

export function adCard(a) {
  const c = categoryOf(a.category), au = profileOf(a.uid);
  return `<button class="t2-ad" data-ad="${esc(a.id)}">
    <div class="ph">${a.images[0] ? `<img src="${a.images[0]}" alt="">` : c.emoji}
      <span class="cat">${c.emoji} ${esc(c.label)}</span>${a.price ? `<span class="price">${esc(a.price)}</span>` : ''}</div>
    <div class="bd"><h3>${esc(a.title)}</h3><p>${esc(a.body)}</p>
      <div class="meta">${avatarHtml(au, 22)}<b style="color:#374151">${esc(au.name)}</b><span style="margin-left:auto">${a.location ? '📍 ' + esc(a.location) + ' · ' : ''}${timeAgo(a.at)}</span></div></div>
  </button>`;
}

export function openAd(id) {
  const a = t2().ads.find((x) => x.id === id);
  if (!a) return;
  const c = categoryOf(a.category), au = profileOf(a.uid);
  const mine = a.uid === session.uid;
  modal(`
    ${a.images.length ? `<div style="display:grid;gap:6px;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:14px">${a.images.map((s) => `<img src="${s}" style="width:100%;border-radius:12px;object-fit:cover;max-height:320px">`).join('')}</div>` : ''}
    <span class="chip">${c.emoji} ${esc(c.label)}</span>
    <h2 style="margin:10px 0 4px">${esc(a.title)}</h2>
    ${a.price ? `<div style="font-size:20px;font-weight:800;margin-bottom:8px">${esc(a.price)}</div>` : ''}
    <p style="white-space:pre-wrap;line-height:1.55">${esc(a.body)}</p>
    <div class="small muted" style="margin:10px 0">${a.location ? '📍 ' + esc(a.location) + ' · ' : ''}${timeAgo(a.at)}${a.contact ? ' · ☎ ' + esc(a.contact) : ''}</div>
    <a href="#profile" data-goprof="${esc(a.uid)}" class="row" style="gap:10px;text-decoration:none;color:inherit;margin-top:8px">${avatarHtml(au, 38)}<div><b>${esc(au.name)}</b><div class="small muted">@${esc(au.username)}</div></div></a>
    ${mine ? '<div style="margin-top:16px"><button class="btn danger" id="addel">Зар устгах</button></div>' : ''}`,
  { wide: true, onMount: (w, close) => {
    w.querySelector('#addel')?.addEventListener('click', () => { if (confirm('Энэ зарыг устгах уу?')) { deleteAd(session.uid, a.id); close(); toast('Зар устгагдлаа', 'ok'); } });
    w.querySelector('[data-goprof]')?.addEventListener('click', () => { sessionStorage.setItem('ismd.profile', a.uid); close(); });
  } });
}

function newAdForm() {
  let images = [];
  modal(`<h2>Зар оруулах</h2>
    <label class="f">Гарчиг</label><input id="nt" maxlength="120" placeholder="ж: Python хичээл заана">
    <label class="f" style="margin-top:10px">Ангилал</label><select id="nc">${AD_CATEGORIES.map((c) => `<option value="${c.id}">${c.emoji} ${esc(c.label)}</option>`).join('')}</select>
    <label class="f" style="margin-top:10px">Тайлбар</label><textarea id="nb" rows="4" maxlength="2000" style="width:100%"></textarea>
    <div class="grid g2" style="gap:10px;margin-top:10px">
      <div><label class="f">Үнэ (заавал биш)</label><input id="np" maxlength="40" placeholder="ж: 20,000₮"></div>
      <div><label class="f">Байршил (заавал биш)</label><input id="nl" maxlength="60" placeholder="ж: C корпус"></div>
    </div>
    <label class="f" style="margin-top:10px">Холбоо барих (заавал биш)</label><input id="nk" maxlength="80" placeholder="ж: чатаар">
    <label class="f" style="margin-top:10px">Зураг (дээд тал нь ${MAX_AD_IMAGES})</label><input type="file" id="ni" accept="image/*" multiple>
    <div class="t2-thumbs" id="nth"></div>
    <div style="margin-top:16px"><button class="btn" id="nsave">Нийтлэх</button></div>`,
  { onMount: (w, close) => {
    w.querySelector('#ni').onchange = async (e) => {
      const files = [...e.target.files].slice(0, MAX_AD_IMAGES - images.length);
      for (const f of files) images.push(await fileToDataUrl(f));
      w.querySelector('#nth').innerHTML = images.map((s) => `<img src="${s}">`).join('');
      e.target.value = '';
    };
    w.querySelector('#nsave').onclick = () => {
      const v = (id) => w.querySelector(id).value.trim();
      if (v('#nt').length < 3) { toast('Гарчиг дор хаяж 3 тэмдэгт', 'bad'); return; }
      if (v('#nb').length < 5) { toast('Тайлбараа бичнэ үү', 'bad'); return; }
      try {
        createAd(session.uid, { title: v('#nt'), body: v('#nb'), category: v('#nc'), price: v('#np'), location: v('#nl'), contact: v('#nk'), images });
        close();
        toast('Зар нийтлэгдлээ', 'ok');
      } catch { toast('Хадгалж чадсангүй (зураг хэт их байж магадгүй)', 'bad'); }
    };
  } });
}

function view() {
  const ads = listAds({ q, category });
  return `
  <div class="t2-head"><div><h2>Зар</h2><div class="small muted">Оюутнуудын зар: хичээл, ажил, худалдаа, байр, арга хэмжээ</div></div>
    <span class="sp"></span>${session.role !== 'admin' ? '<button class="btn" id="adnew">＋ Зар оруулах</button>' : ''}</div>
  <div class="t2-head"><label class="t2-search">🔍<input id="adq" placeholder="Зар хайх…" value="${esc(q)}"></label></div>
  <div class="t2-pills">${[['', 'Бүгд'], ...AD_CATEGORIES.map((c) => [c.id, `${c.emoji} ${c.label}`])].map(([id, l]) => `<button class="t2-pill ${id === category ? 'on' : ''}" data-cat="${id}">${esc(l)}</button>`).join('')}</div>
  ${ads.length ? `<div class="t2-grid">${ads.map(adCard).join('')}</div>` : '<div class="card empty">Одоогоор зар алга. Эхнийхийг нь та оруулаарай!</div>'}`;
}

export function bindAds(root) {
  root.querySelectorAll('[data-ad]').forEach((b) => (b.onclick = () => openAd(b.dataset.ad)));
}

export default {
  title: 'Зар',
  render() { ensureCss(); t2(); return view(); },
  mount(root) {
    const bind = () => {
      root.querySelector('#adnew')?.addEventListener('click', newAdForm);
      root.querySelectorAll('[data-cat]').forEach((b) => (b.onclick = () => { category = b.dataset.cat; draw(); }));
      const i = root.querySelector('#adq');
      i.oninput = () => { q = i.value; clearTimeout(i._t); i._t = setTimeout(() => { draw(); const n = root.querySelector('#adq'); n.focus(); n.setSelectionRange(q.length, q.length); }, 200); };
      bindAds(root);
    };
    const draw = () => { root.innerHTML = view(); bind(); };
    bind();
    return store.subscribe(() => { if (!document.querySelector('.modal-wrap')) draw(); });
  },
};
