/* Багш нар (redesign v2): пастел карт, зураг, танилцуулга, заадаг хичээл, чиглэл.
 * Эх сурвалж (loadTeachers): server = тэнхимийн бодит лавлах (зөвхөн бүртгэлтэй хэрэглэгч), private = локал файл, demo = зохиомол. */
import * as store from '../store.js';
import { session, toast, modal } from '../ui.js';
import { esc, icon } from '../util.js';
import { loadTeachers } from '../ext/t4.js';
import { pastelOf } from '../ext/t2-dash.js';

let q = '';
let dir = null; // { source, teachers, errors }
const list0 = () => (dir && dir.source !== 'demo' ? dir.teachers : store.teachers());
const ini = (n) => String(n || '?').split(/[\s.]+/).filter(Boolean).slice(-1)[0]?.[0]?.toUpperCase() || '?';
const photo = (t, size) => `<span class="t2-av" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px">${t.photo ? `<img src="${esc(t.photo)}" alt="">` : esc(ini(t.name))}</span>`;
const canEmail = () => !!session.account || !!store.get().users[session.uid];

function cards() {
  const list = list0().filter((t) => {
    const hay = `${t.name} ${t.position} ${(t.interests || []).join(' ')} ${(t.courses || []).join(' ')}`.toLowerCase();
    return !q || hay.includes(q.toLowerCase());
  });
  return list.map((t) => {
    const mine = dir?.source === 'demo' && t.id === session.uid;
    return `<article class="d-tcard ${pastelOf(t.name)}">
      <div class="row" style="gap:12px">${photo(t, 64)}<div class="sp" style="min-width:0"><b style="font-size:16px">${esc(t.name)}</b><div class="small">${esc(t.position || '')}${t.degree ? ' · ' + esc(t.degree) : ''}</div></div></div>
      ${(t.courses || []).length ? `<div class="small" style="margin-top:10px"><b>Заадаг:</b> ${t.courses.map(esc).join(', ')}</div>` : ''}
      <div class="row wrap" style="gap:6px;margin:10px 0">${(t.interests || []).slice(0, 4).map((i) => `<span class="chip">${esc(i)}</span>`).join('')}</div>
      <div class="small">${icon('pin', 13)} ${esc(t.room || '—')}</div>
      <div class="small">${icon('send', 13)} ${canEmail() ? (t.email ? `<a href="mailto:${esc(t.email)}">${esc(t.email)}</a>` : '—') : '<span class="muted">нэвтэрсэн хэрэглэгчдэд</span>'}</div>
      ${t.phone ? `<div class="small">Утас: ${esc(t.phone)}</div>` : ''}
      ${t.bio ? `<button class="btn sm sec" data-bio="${esc(t.id)}" style="margin-top:10px">Танилцуулга</button>` : ''}
      ${mine && session.role === 'teacher' ? `<form class="row" data-phone style="margin-top:10px"><input type="text" placeholder="Утсаа нэмэх" value="${esc(t.phone)}" maxlength="20"/><button class="btn sm">Хадгалах</button></form>` : ''}
    </article>`;
  }).join('') || '<div class="empty card">Олдсонгүй</div>';
}

function srcNote() {
  if (!dir) return 'Ачаалж байна…';
  if (dir.source === 'server') return `Тэнхимийн багш нарын лавлах (${dir.teachers.length} багш). Зөвхөн бүртгэлтэй хэрэглэгчдэд харагдана.`;
  if (dir.source === 'private') return `Багшийн жагсаалт: локал <code>private/teachers.json</code> (${dir.teachers.length} багш). Энэ файл Git-д ордоггүй.`;
  return session.account
    ? 'Тэнхимийн лавлах ачаалагдсангүй. Демо багш нарыг харуулж байна.'
    : 'Демо горимд жишээ багш нар харагдана. Бодит зурагтай лавлахыг харах бол бүртгэлээрээ нэвтэрнэ үү. <button class="btn sm" type="button" id="p-login">Нэвтрэх</button>';
}

export default {
  title: 'Багш нар',
  render() {
    return `<div class="row" style="margin-bottom:14px"><div style="flex:1;max-width:420px"><input type="search" id="pq" placeholder="Нэр, хичээл, чиглэлээр хайх…" value="${esc(q)}" aria-label="Багш хайх"/></div></div>
      <div class="d-tgrid" id="pcards">${cards()}</div>
      <div class="note" style="margin-top:14px" id="psrc">${srcNote()}</div>`;
  },
  mount(root) {
    const redraw = () => { root.querySelector('#pcards').innerHTML = cards(); };
    root.addEventListener('click', (e) => {
      if (e.target.closest('#p-login')) { document.getElementById('logout')?.click(); return; }
      const b = e.target.closest('[data-bio]');
      if (!b) return;
      const t = list0().find((x) => x.id === b.dataset.bio);
      if (t) modal(`<div class="row" style="gap:12px">${photo(t, 72)}<div><h2 style="margin:0">${esc(t.name)}</h2><div class="muted">${esc(t.position || '')}${t.degree ? ' · ' + esc(t.degree) : ''}</div></div></div><p style="white-space:pre-wrap">${esc(t.bio)}</p>`);
    });
    root.addEventListener('submit', (e) => {
      if (!e.target.matches('[data-phone]')) return;
      e.preventDefault();
      const v = e.target.querySelector('input').value.trim();
      store.update((s) => { s.users[session.uid].phone = v; });
      toast('Хадгалагдлаа', 'ok');
    });
    root.querySelector('#pq').addEventListener('input', (e) => { q = e.target.value; redraw(); });
    let active = true;
    loadTeachers().then((d) => {
      if (!active) return;
      dir = d;
      redraw();
      root.querySelector('#psrc').innerHTML = srcNote() + (d.errors.length ? `<div class="small muted">${d.errors.slice(0, 3).map(esc).join('<br>')}</div>` : '');
    });
    return () => { active = false; dir = null; };
  },
};
