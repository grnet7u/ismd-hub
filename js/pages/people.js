import * as store from '../store.js';
import { session, toast } from '../ui.js';
import { esc, icon, initials } from '../util.js';
import { loadTeachers } from '../ext/t4.js';

let q = '';
let dir = null; // { source, teachers, errors } — loadTeachers()-ээс
const list0 = () => (dir?.source === 'private' ? dir.teachers : store.teachers());

function cards() {
  const loggedIn = !!store.get().users[session.uid];
  const list = list0().filter((t) => {
    const hay = `${t.name} ${t.position} ${(t.interests || []).join(' ')}`.toLowerCase();
    return !q || hay.includes(q.toLowerCase());
  });
  return list.map((t) => {
    const mine = dir?.source !== 'private' && t.id === session.uid;
    return `<div class="card"><div class="row"><div class="avatar lg">${esc(initials(t.name))}</div><div class="sp"><b style="font-size:16px">${esc(t.name)}</b><div class="small muted">${esc(t.position || '')}${t.degree ? ' · ' + esc(t.degree) : ''}</div></div></div>
      <div class="row wrap" style="margin:12px 0 8px">${(t.interests || []).map((i) => `<span class="chip">${esc(i)}</span>`).join('')}</div>
      <div class="small">${icon('pin', 13)} Өрөө: ${esc(t.room || '—')}</div>
      <div class="small">Имэйл: ${loggedIn ? (t.email ? `<a href="mailto:${esc(t.email)}">${esc(t.email)}</a>` : '—') : '<span class="muted">нэвтэрсэн хэрэглэгчдэд харагдана</span>'}</div>
      <div class="small">Утас: ${esc(t.phone || '—')}</div>
      ${mine && session.role === 'teacher' ? `<form class="row" data-phone style="margin-top:10px"><input type="text" placeholder="Утсаа нэмэх" value="${esc(t.phone)}" maxlength="20"/><button class="btn sm">Хадгалах</button></form>` : ''}
    </div>`;
  }).join('') || '<div class="empty card">Олдсонгүй</div>';
}

export default {
  title: 'Багш нар',
  render() {
    return `<div class="row" style="margin-bottom:14px"><div style="position:relative;flex:1;max-width:420px"><input type="search" id="pq" placeholder="Нэр, чиглэлээр хайх…" value="${esc(q)}"/></div></div>
      <div class="grid g3" id="pcards">${cards()}</div>
      <div class="note" style="margin-top:14px" id="psrc">Ачаалж байна…</div>`;
  },
  mount(root) {
    const bind = () => root.querySelector('[data-phone]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = e.target.querySelector('input').value.trim();
      store.update((s) => { s.users[session.uid].phone = v; });
      toast('Хадгалагдлаа', 'ok');
    });
    bind();
    const src = () => {
      const el = root.querySelector('#psrc'); if (!el || !dir) return;
      el.innerHTML = dir.source === 'private'
        ? `Багшийн жагсаалт: локал <code>private/teachers.json</code> (${dir.teachers.length} багш). Энэ файл Git-д ордоггүй.`
        : 'Демо: бүх багшийн мэдээлэл зохиомол (имэйл нь example.com). Бодит жагсаалтыг <code>private/teachers.json</code>-д хийнэ (docs/teachers.schema.md).';
      if (dir.errors.length) el.innerHTML += `<div class="small muted">${dir.errors.slice(0, 3).map(esc).join('<br>')}</div>`;
    };
    loadTeachers().then((d) => { dir = d; root.querySelector('#pcards').innerHTML = cards(); bind(); src(); }).catch(() => {});
    root.querySelector('#pq').addEventListener('input', (e) => { q = e.target.value; root.querySelector('#pcards').innerHTML = cards(); bind(); });
  },
};
