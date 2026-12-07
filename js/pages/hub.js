/* Нүүр (Chatly-гийн нүүр/feed-ээс): мэндчилгээ, хурдан холбоос, пост бичих (зураг), like/сэтгэгдэл/хадгалах, шинэ зарууд. */
import { session, toast } from '../ui.js';
import { esc } from '../util.js';
import * as store from '../store.js';
import { homePosts, createPost, deletePost, toggleLikePost, toggleSavePost, commentPost, profileOf, avatarHtml, timeAgo, fileToDataUrl, ensureCss, listAds, t2 } from '../ext/t2.js';
import { adCard, bindAds } from './ads.js';

export function postCard(p) {
  const au = profileOf(p.uid), me = session.uid;
  const liked = p.likes.includes(me), saved = (p.saved || []).includes(me);
  return `<article class="t2-post" data-post="${esc(p.id)}">
    <div class="who">${avatarHtml(au, 40)}<div><b>${esc(au.name)}</b><div class="small muted">@${esc(au.username)} · ${timeAgo(p.at)}</div></div>
      ${p.uid === me ? `<button class="t2-act" data-pdel="${esc(p.id)}" style="margin-left:auto" aria-label="Устгах">🗑</button>` : ''}</div>
    ${p.text ? `<p class="txt">${esc(p.text)}</p>` : ''}
    ${p.images?.length ? `<div class="imgs">${p.images.map((s) => `<img src="${s}" alt="">`).join('')}</div>` : ''}
    <div class="t2-acts">
      <button class="t2-act ${liked ? 'on' : ''}" data-plike="${esc(p.id)}">${liked ? '❤️' : '🤍'} ${p.likes.length}</button>
      <button class="t2-act" data-pcom="${esc(p.id)}">💬 ${p.comments.length}</button>
      <button class="t2-act ${saved ? 'on' : ''}" data-psave="${esc(p.id)}" style="margin-left:auto">${saved ? '🔖 Хадгалсан' : '📑 Хадгалах'}</button>
    </div>
    ${p.comments.map((c) => `<div class="t2-com"><b>${esc(profileOf(c.uid).name)}</b> ${esc(c.text)}</div>`).join('')}
    <div class="row" style="gap:6px;margin-top:8px;display:none" data-cbox="${esc(p.id)}"><input placeholder="Сэтгэгдэл бичих…" maxlength="500" style="flex:1"><button class="btn sm" data-csend="${esc(p.id)}">Илгээх</button></div>
  </article>`;
}

export function bindPosts(root) {
  const me = session.uid;
  root.querySelectorAll('[data-plike]').forEach((b) => (b.onclick = () => toggleLikePost(me, b.dataset.plike)));
  root.querySelectorAll('[data-psave]').forEach((b) => (b.onclick = () => toggleSavePost(me, b.dataset.psave)));
  root.querySelectorAll('[data-pdel]').forEach((b) => (b.onclick = () => { if (confirm('Постыг устгах уу?')) deletePost(me, b.dataset.pdel); }));
  root.querySelectorAll('[data-pcom]').forEach((b) => (b.onclick = () => { const box = root.querySelector(`[data-cbox="${b.dataset.pcom}"]`); box.style.display = 'flex'; box.querySelector('input').focus(); }));
  root.querySelectorAll('[data-csend]').forEach((b) => {
    const send = () => { const i = b.previousElementSibling; const t = i.value.trim(); if (t) commentPost(me, b.dataset.csend, t); };
    b.onclick = send;
    b.previousElementSibling.onkeydown = (e) => { if (e.key === 'Enter') send(); };
  });
}

let draftImgs = [];

function view() {
  const me = profileOf(session.uid);
  const hour = new Date().getHours();
  const hi = hour < 12 ? 'Өглөөний мэнд' : hour < 18 ? 'Өдрийн мэнд' : 'Оройн мэнд';
  const ads = listAds().slice(0, 3);
  return `
  <div class="t2-hero"><h2>${hi}, ${esc(me.name.split(' ').slice(-1)[0])} 👋</h2>
    <div style="opacity:.85">ISMD Hub · хичээл, ирц, зар, баг бүгд нэг дор</div>
    <div class="t2-quick"><a href="#home">📚 Хичээл</a><a href="#ads">🏷️ Зар</a><a href="#${session.role === 'teacher' ? 'qrphone' : 'attendance'}">✅ Ирц</a><a href="#chat">💬 Чат</a><a href="#profile">👤 Профайл</a></div>
  </div>
  <div class="t2-cols">
    <div>
      <div class="t2-post t2-compose"><div class="who">${avatarHtml(me, 40)}<b>${esc(me.name)}</b></div>
        <textarea id="ptxt" placeholder="Юу болж байна? Бүх оюутнуудтай хуваалц…" maxlength="2000"></textarea>
        <div class="t2-thumbs" id="pth">${draftImgs.map((s) => `<img src="${s}">`).join('')}</div>
        <div class="row" style="margin-top:8px"><label class="btn sec sm" style="cursor:pointer">🖼 Зураг<input type="file" id="pimg" accept="image/*" multiple hidden></label><span class="sp"></span><button class="btn sm" id="psend">Нийтлэх</button></div>
      </div>
      ${homePosts().map(postCard).join('') || '<div class="card empty">Одоогоор пост алга.</div>'}
    </div>
    <div>
      <div class="card"><h2>Шинэ зарууд <a href="#ads" class="small" style="margin-left:auto">Бүгд →</a></h2>
        <div style="display:grid;gap:12px">${ads.map(adCard).join('') || '<div class="empty">Зар алга</div>'}</div></div>
    </div>
  </div>`;
}

export default {
  title: 'Нүүр',
  render() { ensureCss(); t2(); return view(); },
  mount(root) {
    const bind = () => {
      bindPosts(root);
      bindAds(root);
      root.querySelector('#pimg').onchange = async (e) => {
        for (const f of [...e.target.files].slice(0, 4 - draftImgs.length)) draftImgs.push(await fileToDataUrl(f));
        root.querySelector('#pth').innerHTML = draftImgs.map((s) => `<img src="${s}">`).join('');
        e.target.value = '';
      };
      root.querySelector('#psend').onclick = () => {
        const t = root.querySelector('#ptxt').value.trim();
        if (!t && !draftImgs.length) { toast('Пост хоосон байна', 'bad'); return; }
        root.querySelector('#ptxt').value = '';
        try { createPost(session.uid, t, draftImgs); draftImgs = []; toast('Нийтлэгдлээ', 'ok'); }
        catch { toast('Хадгалж чадсангүй (зураг хэт их)', 'bad'); }
      };
    };
    const draw = () => {
      const typed = root.querySelector('#ptxt')?.value || '';
      root.innerHTML = view();
      root.querySelector('#ptxt').value = typed;
      bind();
    };
    bind();
    return store.subscribe(() => { if (!document.querySelector('.modal-wrap')) draw(); });
  },
};
