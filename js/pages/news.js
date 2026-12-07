/* Мэдээ (redesign v2): stories, пост бичих, Шинэ/Алдартай/Миний анги, баруун талд чат, ирэх хугацаа, зар.
 * "Миний анги" = хуучин курс/багийн мэдээ (feed.js) өөрчлөлтгүй. Чатын мөр → Чат таб тухайн чатаар нээгдэнэ. */
import * as store from '../store.js';
import { session, toast } from '../ui.js';
import { esc, icon } from '../util.js';
import { homePosts, createPost, profileOf, avatarHtml, fileToDataUrl, ensureCss, listAds, categoryOf, t2 } from '../ext/t2.js';
import { moodleEvents } from '../ext/t4.js';
import { deadlines, pastelOf } from '../ext/t2-dash.js';
import { postCard, bindPosts } from './hub.js';
import { openAd } from './ads.js';
import classFeed from './feed.js';

const ui = { tab: 'new', author: '' };
let draft = [];

function stories() {
  const authors = [...new Set(homePosts().map((p) => p.uid))].slice(0, 12);
  return `<div class="panel"><div class="row-h" style="margin-bottom:12px"><h2 class="h2">Түүхүүд</h2>${ui.author ? '<button class="link" data-author="">Бүгд</button>' : ''}</div>
    <div class="d-stories"><button class="d-story" data-focus><span class="ring add">${icon('plus', 24)}</span>Нэмэх</button>
    ${authors.map((id) => { const p = profileOf(id); return `<button class="d-story ${ui.author === id ? 'on' : ''}" data-author="${esc(id)}" aria-pressed="${ui.author === id}"><span class="ring">${avatarHtml(p, 56)}</span>${esc(p.name.split(' ').slice(-1)[0])}</button>`; }).join('')}</div></div>`;
}

function composer() {
  const me = profileOf(session.uid);
  return `<div class="panel"><div class="d-comp">${avatarHtml(me, 36)}<textarea id="ptxt" rows="1" maxlength="2000" placeholder="Юу болж байна, ${esc(me.name.split(' ').slice(-1)[0])}?" aria-label="Пост бичих"></textarea><button class="btn lime" id="psend">Нийтлэх</button></div>
    <div class="t2-thumbs" id="pth">${draft.map((s) => `<img src="${s}" alt="">`).join('')}</div>
    <div class="d-acts"><label style="cursor:pointer">${icon('image', 18)}Зураг<input type="file" id="pimg" accept="image/*" multiple hidden></label><a href="#ads">${icon('link', 18)}Зар</a></div></div>`;
}

function list() {
  if (ui.tab === 'class') return '<div id="classfeed"></div>';
  let posts = homePosts(ui.author);
  if (ui.tab === 'top') posts = [...posts].sort((a, b) => b.likes.length - a.likes.length || b.at - a.at);
  return posts.map((p) => `<div class="panel">${postCard(p)}</div>`).join('') || `<div class="panel empty">${ui.author ? 'Энэ хүн пост оруулаагүй байна.' : 'Одоогоор пост алга.'}</div>`;
}

function side() {
  const u = session.uid;
  const chats = store.chatsOf(u).map((c) => ({ c, last: store.messagesOf(c.id).slice(-1)[0], n: store.unread(u, c.id) }))
    .sort((a, b) => (b.last?.at || 0) - (a.last?.at || 0)).slice(0, 5);
  const s = store.get();
  const dl = deadlines(s.tasks, s.done[u] || {}, session.role === 'teacher' ? [] : moodleEvents(u)).filter((d) => !d.done && d.at >= Date.now()).slice(0, 3);
  const ads = listAds().slice(0, 2);
  return `<div class="d-side">
    <div class="panel"><div class="row-h"><b style="font-size:16px">Чат</b><a href="#chat" aria-label="Бүх чат">${icon('plus', 18)}</a></div>
      ${chats.map(({ c, last, n }) => `<button class="d-msg" data-chat="${esc(c.id)}"><span class="t2-av" style="width:34px;height:34px;font-size:12px">${esc(c.title.slice(0, 2).toUpperCase())}</span><div><b>${esc(c.title)}</b><small>${last ? esc((s.users[last.uid]?.name || '').split(' ').slice(-1)[0] + ': ' + (last.text || '🖼 зураг')) : 'Мессеж алга'}</small></div>${n ? `<span class="u">${n}</span>` : ''}</button>`).join('') || '<div class="small muted" style="margin-top:8px">Чат алга. Багт орсны дараа багийн чат үүснэ.</div>'}</div>
    <div class="panel"><div class="row-h"><b style="font-size:16px">Ирэх хугацаа</b><a class="link" href="#${session.role === 'teacher' ? 'home' : 'moodle'}">Бүгд</a></div>
      ${dl.map((d) => `<div class="d-evc ${pastelOf(d.code)}"><b>${esc(d.title)}</b><small>${esc(d.code)} · ${new Date(d.at).toLocaleString('mn-MN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</small><div class="f"><span>${esc(d.source)}</span></div></div>`).join('') || '<div class="small muted" style="margin-top:8px">Ойрын хугацаатай ажил алга.</div>'}</div>
    <div class="panel"><div class="row-h"><b style="font-size:16px">Шинэ зар</b><a class="link" href="#ads">Бүгд</a></div>
      ${ads.map((a, i) => `<div class="d-ad ${i % 2 ? 'b' : 'y'}"><span class="chip dark" style="align-self:flex-start">${esc(categoryOf(a.category).label)}</span><b>${esc(a.title)}</b><div class="row-h"><b>${esc(a.price || '')}</b><button class="btn sm" data-ad="${esc(a.id)}">Холбогдох</button></div></div>`).join('') || '<div class="small muted" style="margin-top:8px">Зар алга.</div>'}</div>
  </div>`;
}

function view() {
  const tabs = [['new', 'Шинэ'], ['top', 'Алдартай'], ['class', 'Миний анги']];
  return `<div class="d-feed"><div style="display:grid;gap:14px;min-width:0;align-content:start">
    ${stories()}${composer()}
    <div class="row-h"><h2 class="h2">Мэдээ</h2><div class="d-tabs2" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${ui.tab === k}" data-tab="${k}" class="${ui.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div id="plist" style="display:grid;gap:14px">${list()}</div>
  </div>${side()}</div>`;
}

export default {
  title: 'Мэдээ',
  render() { ensureCss(); t2(); return view(); },
  mount(root) {
    let unClass = null;
    const mountClass = () => {
      unClass?.(); unClass = null;
      const box = root.querySelector('#classfeed');
      if (box) { box.innerHTML = classFeed.render(); unClass = classFeed.mount(box) || null; }
    };
    const draw = () => {
      const typed = root.querySelector('#ptxt')?.value || '';
      root.innerHTML = view();
      root.querySelector('#ptxt').value = typed;
      bind();
    };
    const bind = () => {
      bindPosts(root);
      mountClass();
      root.querySelector('#pimg').onchange = async (e) => {
        for (const f of [...e.target.files].slice(0, 4 - draft.length)) draft.push(await fileToDataUrl(f));
        root.querySelector('#pth').innerHTML = draft.map((s) => `<img src="${s}" alt="">`).join('');
        e.target.value = '';
      };
      root.querySelector('#psend').onclick = () => {
        const t = root.querySelector('#ptxt').value.trim();
        if (!t && !draft.length) { toast('Пост хоосон байна', 'bad'); return; }
        root.querySelector('#ptxt').value = '';
        try { createPost(session.uid, t, draft); draft = []; toast('Нийтлэгдлээ', 'ok'); }
        catch { toast('Хадгалж чадсангүй (зураг хэт их)', 'bad'); }
      };
    };
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab],[data-author],[data-focus],[data-chat],.d-ad [data-ad]');
      if (!b) return;
      if (b.dataset.tab) { ui.tab = b.dataset.tab; draw(); }
      else if (b.dataset.author != null) { ui.author = ui.author === b.dataset.author ? '' : b.dataset.author; if (ui.tab === 'class') ui.tab = 'new'; draw(); }
      else if (b.hasAttribute('data-focus')) root.querySelector('#ptxt').focus();
      else if (b.dataset.chat) { try { sessionStorage.setItem('ismd.chat', b.dataset.chat); } catch {} location.hash = 'chat'; }
      else if (b.dataset.ad) openAd(b.dataset.ad);
    });
    bind();
    // "Миний анги" таб өөрөө store-д subscribe хийдэг; бусад үед бүтнээр дахин зурна
    const un = store.subscribe(() => { if (ui.tab !== 'class' && !document.querySelector('.modal-wrap')) draw(); });
    return () => { un(); unClass?.(); };
  },
};
