/*
 * Оюутны профайл (Chatly-гийн профайлаас): зураг солих, нэр/@хэрэглэгчийн нэр, bio, холбоосууд (≤5),
 * статистик (пост, зар, найз=багийн гишүүд), табууд: Пост (grid) · Жагсаалт · Хадгалсан · Зар. Demo: localStorage.
 * Бусдын профайлыг үзэх: sessionStorage 'ismd.profile' = uid (Зар/пост дээрээс).
 */
import { session, toast, modal } from '../ui.js';
import { esc } from '../util.js';
import * as store from '../store.js';
import { profileOf, saveProfile, homePosts, listAds, avatarHtml, fileToDataUrl, ensureCss, t2, MAX_LINKS } from '../ext/t2.js';
import { postCard, bindPosts } from './hub.js';
import { adCard, bindAds } from './ads.js';

let tab = 'grid';
const viewing = () => { try { return sessionStorage.getItem('ismd.profile') || session.uid; } catch { return session.uid; } };
const linkLabel = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

function friendsOf(uidv) {
  const s = store.get();
  const set = new Set();
  (s.teams || []).forEach((t) => { const ids = t.members.map((m) => m.sid); if (ids.includes(uidv)) ids.forEach((x) => x !== uidv && set.add(x)); });
  return set.size;
}

function view() {
  const id = viewing(), p = profileOf(id), self = id === session.uid;
  const posts = homePosts(id), ads = listAds({ author: id });
  const saved = t2().posts.filter((x) => (x.saved || []).includes(session.uid));
  const tabs = [['grid', '▦ Пост'], ['list', '☰ Жагсаалт'], ...(self ? [['saved', '🔖 Хадгалсан']] : []), ['ads', '🏷️ Зар']];
  let body = '';
  if (tab === 'grid') body = posts.length ? `<div class="t2-pgrid">${posts.map((x) => `<button data-popen="${esc(x.id)}">${x.images?.[0] ? `<img src="${x.images[0]}" alt="">` : `<span style="padding:8px">${esc(x.text.slice(0, 60))}</span>`}</button>`).join('')}</div>` : '<div class="empty">Пост алга</div>';
  if (tab === 'list') body = posts.map(postCard).join('') || '<div class="empty">Пост алга</div>';
  if (tab === 'saved') body = saved.map(postCard).join('') || '<div class="empty">Хадгалсан пост алга</div>';
  if (tab === 'ads') body = ads.length ? `<div class="t2-grid">${ads.map(adCard).join('')}</div>` : `<div class="empty">Зар алга${self ? ' · <a href="#ads">Зар оруулах</a>' : ''}</div>`;
  return `
  <div class="card" style="max-width:860px;margin:0 auto">
    ${!self ? '<button class="btn sec sm" id="pfme" style="margin-bottom:12px">← Миний профайл</button>' : ''}
    <div class="t2-prof">
      <div class="t2-ring"><div>${avatarHtml(p, 120)}
        ${self ? '<label style="position:absolute;right:2px;bottom:2px;width:38px;height:38px;border-radius:50%;background:#7c3aed;color:#fff;display:grid;place-items:center;cursor:pointer;box-shadow:0 4px 10px rgba(0,0,0,.2)" aria-label="Профайл зураг солих">📷<input type="file" id="pfav" accept="image/*" hidden></label>' : ''}</div></div>
      <div style="flex:1;min-width:240px">
        <div class="row" style="gap:12px;flex-wrap:wrap">
          <div><h2 style="margin:0">${esc(p.name)} ${p.verified ? '<span title="Баталгаажсан" style="color:#2563eb">✔</span>' : ''}</h2><div class="muted">@${esc(p.username)}${p.code ? ' · ' + esc(p.code) : ''}</div></div>
          <span class="sp"></span>${self ? '<button class="btn sec sm" id="pfedit">✏️ Профайл засах</button>' : `<a class="btn sm" href="#chat">💬 Мессеж</a>`}
        </div>
        <div class="row" style="gap:28px;margin:16px 0">
          <div class="t2-stat"><b>${posts.length}</b><span>пост</span></div>
          <div class="t2-stat"><b>${ads.length}</b><span>зар</span></div>
          <div class="t2-stat"><b>${friendsOf(id)}</b><span>найз</span></div>
        </div>
        ${p.bio ? `<p style="white-space:pre-wrap;line-height:1.55;margin:0 0 10px">${esc(p.bio)}</p>` : self ? '<p class="muted small">Өөрийнхөө тухай товч бичээрэй (Профайл засах).</p>' : ''}
        ${p.links.length ? `<div class="row" style="gap:6px;flex-wrap:wrap">${p.links.map((l) => `<a class="chip" href="${esc(l)}" target="_blank" rel="noopener noreferrer">🔗 ${esc(linkLabel(l))}</a>`).join('')}</div>` : ''}
      </div>
    </div>
    <div class="t2-tabs">${tabs.map(([k, l]) => `<button class="t2-tab ${k === tab ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>
    <div id="pfbody">${body}</div>
  </div>`;
}

function editForm() {
  const p = profileOf(session.uid);
  modal(`<h2>Профайл засах</h2>
    <label class="f">Нэр</label><input id="en" maxlength="60" value="${esc(p.name)}">
    <label class="f" style="margin-top:10px">Хэрэглэгчийн нэр</label><input id="eu" maxlength="30" value="${esc(p.username)}">
    <label class="f" style="margin-top:10px">Bio</label><textarea id="eb" rows="3" maxlength="300" style="width:100%">${esc(p.bio)}</textarea>
    <label class="f" style="margin-top:10px">Холбоосууд (мөр бүрт нэг, дээд тал нь ${MAX_LINKS})</label><textarea id="el" rows="3" style="width:100%" placeholder="https://github.com/...">${esc(p.links.join('\n'))}</textarea>
    <div style="margin-top:14px"><button class="btn" id="esave">Хадгалах</button></div>`,
  { onMount: (w, close) => {
    w.querySelector('#esave').onclick = () => {
      const name = w.querySelector('#en').value.trim();
      const username = w.querySelector('#eu').value.trim().toLowerCase().replace(/[^a-z0-9._]/g, '');
      if (name.length < 2) { toast('Нэр дор хаяж 2 тэмдэгт', 'bad'); return; }
      if (username.length < 3) { toast('Хэрэглэгчийн нэр: a-z, 0-9, . _ (≥3)', 'bad'); return; }
      const links = w.querySelector('#el').value.split('\n').map((x) => x.trim()).filter((x) => /^https?:\/\/[^\s]+$/i.test(x)).slice(0, MAX_LINKS);
      saveProfile(session.uid, { name, username, bio: w.querySelector('#eb').value.trim(), links });
      close();
      toast('Профайл хадгалагдлаа', 'ok');
    };
  } });
}

export default {
  title: 'Профайл',
  render() { ensureCss(); t2(); return view(); },
  mount(root) {
    const bind = () => {
      root.querySelector('#pfedit')?.addEventListener('click', editForm);
      root.querySelector('#pfme')?.addEventListener('click', () => { sessionStorage.removeItem('ismd.profile'); draw(); });
      root.querySelector('#pfav')?.addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        try { saveProfile(session.uid, { avatar: await fileToDataUrl(f, 320) }); toast('Профайл зураг солигдлоо', 'ok'); }
        catch { toast('Зураг уншиж чадсангүй', 'bad'); }
      });
      root.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; draw(); }));
      root.querySelectorAll('[data-popen]').forEach((b) => (b.onclick = () => { tab = 'list'; draw(); }));
      bindPosts(root);
      bindAds(root);
    };
    const draw = () => { root.innerHTML = view(); bind(); };
    bind();
    const un = store.subscribe(() => { if (!document.querySelector('.modal-wrap')) draw(); });
    return () => { un(); try { sessionStorage.removeItem('ismd.profile'); } catch {} };
  },
};
