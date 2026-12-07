import * as store from '../store.js';
import { session, toast } from '../ui.js';
import { esc, icon, initials } from '../util.js';
import { validateImage, fitsStorage, isChatMember } from '../t4-logic.js';
import { storageUsedChars } from '../ext/t4.js';

let cur = null;

/* Demo: зургийг 640px болгон жижигрүүлж data URL-аар хадгална (localStorage-д багтахын тулд). Бодит хувилбарт Supabase Storage. */
function shrink(file, max = 640) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = reject;
    img.src = url;
  });
}

function listHtml() {
  const u = session.uid;
  const chats = store.chatsOf(u);
  if (!chats.length) return '<div class="empty">Чат алга</div>';
  return chats.map((c) => {
    const n = store.unread(u, c.id);
    const last = store.messagesOf(c.id).slice(-1)[0];
    return `<div class="chat-i ${c.id === cur ? 'on' : ''}" data-chat="${c.id}"><div class="avatar">${esc(initials(c.title))}</div><div class="sp" style="min-width:0"><b>${esc(c.title)}</b><div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(last?.text || 'Мессеж алга')}</div></div>${n ? `<span class="badge">${n}</span>` : ''}</div>`;
  }).join('');
}

function msgsHtml() {
  const s = store.get();
  const u = session.uid;
  if (!cur) return '<div class="empty" style="margin:auto">Чат сонгоно уу</div>';
  if (!isChatMember(s.chats[cur], u)) return '<div class="empty" style="margin:auto">Та энэ чатын гишүүн биш</div>';
  const ms = store.messagesOf(cur);
  if (!ms.length) return '<div class="empty" style="margin:auto">Эхний мессежээ бичээрэй</div>';
  return ms.map((m) => `<div class="msg ${m.uid === u ? 'me' : ''}"><small>${m.uid === u ? 'Та' : esc(s.users[m.uid]?.name || '')}${s.users[m.uid]?.role === 'teacher' ? ' · багш' : ''}</small>${m.img ? `<img src="${esc(m.img)}" alt="зураг" style="max-width:100%;border-radius:10px;display:block;margin:4px 0"/>` : ''}${esc(m.text)}</div>`).join('');
}

export default {
  title: 'Чат',
  render() {
    const chats = store.chatsOf(session.uid);
    try { const want = sessionStorage.getItem('ismd.chat'); if (want && chats.some((c) => c.id === want)) { cur = want; sessionStorage.removeItem('ismd.chat'); } } catch {}
    if (!cur || !chats.some((c) => c.id === cur)) cur = chats[0]?.id || null;
    const title = cur ? store.get().chats[cur].title : '';
    return `<div class="card chat">
      <div class="chat-list" id="clist">${listHtml()}</div>
      <div class="chat-pane">
        <div class="row" style="padding:12px 16px;border-bottom:1px solid var(--line)"><b id="ctitle">${esc(title)}</b><span class="sp"></span><span class="small muted">гишүүд: ${cur ? store.get().chats[cur].members.length : 0}</span></div>
        <div class="msgs" id="cmsgs">${msgsHtml()}</div>
        <form class="composer" id="cform">
          <button type="button" class="btn sec" id="cimg" aria-label="Зураг илгээх">${icon('image', 18)}</button>
          <input type="file" id="cfile" accept="image/*" hidden />
          <input type="text" id="cin" placeholder="Мессеж бичих…" maxlength="500" autocomplete="off" ${cur ? '' : 'disabled'}/>
          <button class="btn" ${cur ? '' : 'disabled'}>${icon('send', 16)}</button>
        </form>
      </div></div>
      <div class="small muted" style="margin-top:8px">Өөр tab дээр өөр дүр (Багш/Оюутан) сонгоод бичвэл мессеж шууд харагдана.</div>`;
  },
  mount(root) {
    const scroll = () => { const m = root.querySelector('#cmsgs'); if (m) m.scrollTop = m.scrollHeight; };
    const bindList = () => root.querySelectorAll('[data-chat]').forEach((el) => el.addEventListener('click', () => { cur = el.dataset.chat; refresh(true); }));
    const markIfUnread = () => { if (cur && store.unread(session.uid, cur) > 0) store.markRead(session.uid, cur); };
    const refresh = (force) => {
      markIfUnread();
      root.querySelector('#clist').innerHTML = listHtml(); bindList();
      root.querySelector('#cmsgs').innerHTML = msgsHtml();
      const c = store.get().chats[cur];
      if (c) { root.querySelector('#ctitle').textContent = c.title; }
      scroll();
      if (force) root.querySelector('#cin')?.focus();
    };
    root.querySelector('#cform').addEventListener('submit', (e) => {
      e.preventDefault();
      const i = root.querySelector('#cin');
      const t = i.value.trim();
      if (!t || !cur || !isChatMember(store.get().chats[cur], session.uid)) return;
      i.value = '';
      store.sendMessage(session.uid, cur, t);
    });
    root.querySelector('#cimg').addEventListener('click', () => (cur ? root.querySelector('#cfile').click() : toast('Эхлээд чат сонгоно уу')));
    root.querySelector('#cfile').addEventListener('change', async (e) => {
      const f = e.target.files[0]; e.target.value = '';
      if (!f || !cur) return;
      const err = validateImage(f);
      if (err) { toast(err, 'bad'); return; }
      let data;
      try { data = await shrink(f); } catch { toast('Зургийг уншиж чадсангүй', 'bad'); return; }
      if (!fitsStorage(storageUsedChars(), data.length)) { toast('Хадгалах зай дүүрсэн байна. Demo өгөгдлийг шинэчлэх эсвэл хуучин зураг устгана уу.', 'bad'); return; }
      try { store.sendMessage(session.uid, cur, '', data); } catch { toast('Зураг илгээж чадсангүй', 'bad'); return; }
      if (!(localStorage.getItem('ismd.v1') || '').includes(data.slice(-64))) toast('Анхаар: зураг хадгалагдсангүй (зай дүүрсэн), зөвхөн энэ tab-д харагдана', 'bad');
    });
    bindList();
    markIfUnread();
    scroll();
    return store.subscribe(() => {
      root.querySelector('#clist').innerHTML = listHtml(); bindList();
      root.querySelector('#cmsgs').innerHTML = msgsHtml();
      scroll();
      if (document.visibilityState === 'visible') markIfUnread();
    });
  },
};
