import * as store from '../store.js';
import { session, toast } from '../ui.js';
import { esc, icon, ago } from '../util.js';
import { canSeePost } from '../t4-logic.js';

const SCOPE = { all: 'Бүх ISMD', course: 'Курс', team: 'Баг' };

function composerHtml() {
  const s = store.get();
  const role = session.role;
  const scopes = [];
  scopes.push(['all', 'Бүх ISMD']);
  if (role === 'teacher') s.courses.forEach((c) => scopes.push(['course:' + c.code, 'Курс · ' + c.code]));
  s.teams.filter((t) => role === 'teacher' || t.members.some((m) => m.sid === session.uid)).forEach((t) => scopes.push(['team:' + t.id, 'Баг · ' + t.name]));
  if (!scopes.length) return '<div class="small muted">Та нийтлэх хүрээгүй байна. Багт орсны дараа багийн хүрээнд нийтэлж болно.</div>';
  return `<form id="pform"><textarea id="ptext" rows="2" maxlength="600" placeholder="Юу хуваалцах вэ?"></textarea>
    <div class="row wrap" style="margin-top:8px"><select id="pscope" class="sel-sm">${scopes.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select>
    ${role === 'teacher' ? '<select id="pkind" class="sel-sm"><option value="post">Мэдээ</option><option value="notice">Зарлал</option><option value="grade">Дүн infosys-д орлоо</option></select>' : ''}
    <span class="sp"></span><button class="btn" type="submit">${icon('send', 15)} Нийтлэх</button></div></form>
    <div class="small muted" style="margin-top:6px">Бүх ISMD-д оюутан, багш хоёулаа нийтэлнэ.</div>`;
}

function postsHtml() {
  const s = store.get();
  const u = session.uid;
  const me = s.users[u];
  const list = s.posts.filter((p) => store.canSee(p, u) && canSeePost(p, me, s.teams));
  if (!list.length) return '<div class="empty">Мэдээ алга</div>';
  return list.map((p) => {
    const a = s.users[p.uid] || { name: '?', role: '' };
    const tgt = p.scope === 'team' ? s.teams.find((t) => t.id === p.target)?.name : p.target;
    const kind = p.kind === 'grade' ? '<span class="chip ok">Дүн орлоо</span>' : p.kind === 'notice' ? '<span class="chip warn">Зарлал</span>' : '';
    return `<div class="post"><div class="row"><div class="avatar">${esc(a.name[0])}</div>
      <div class="sp"><b>${esc(a.name)}</b> <span class="muted small">${a.role === 'teacher' ? 'багш' : ''}</span><div class="small muted">${ago(p.at)}</div></div>
      <span class="chip gray">${esc(SCOPE[p.scope])}${tgt ? ' · ' + esc(tgt) : ''}</span>${kind}</div>
      <p>${esc(p.text)}</p>
      <button class="btn ghost sm" data-like="${p.id}" style="${p.likes.includes(u) ? 'color:var(--bad)' : ''}">${icon('heart', 15)} ${p.likes.length || ''}</button></div>`;
  }).join('');
}

export default {
  title: 'Мэдээ',
  render() {
    return `<div class="grid g2" style="grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)">
      <div class="card"><h2>${icon('feed', 18)} Нийтлэл</h2><div id="plist">${postsHtml()}</div></div>
      <div class="card" style="align-self:start"><h2>Шинэ нийтлэл</h2><div id="pcomp">${composerHtml()}</div>
        <div class="note info" style="margin-top:12px">Таны харах мэдээ: бүх ISMD + таны курс + таны баг. Нууцлал өгөгдлийн сангийн түвшинд (RLS) хамгаалагдана (дараагийн алхам).</div></div>
    </div>`;
  },
  mount(root) {
    const bindC = () => {
      root.querySelector('#pform')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = root.querySelector('#ptext').value.trim();
        if (!text) return;
        const [scope, target] = root.querySelector('#pscope').value.split(':');
        const kind = root.querySelector('#pkind')?.value || 'post';
        if (!canSeePost({ scope, target }, store.get().users[session.uid], store.get().teams)) { toast('Та энэ хүрээнд нийтлэх эрхгүй', 'bad'); return; }
        const before = localStorage.getItem('ismd.v1')?.length || 0;
        store.addPost(session.uid, { scope, target: target || null, kind, text });
        root.querySelector('#ptext').value = '';
        if ((localStorage.getItem('ismd.v1')?.length || 0) <= before) toast('Анхаар: хадгалах зай дүүрсэн тул нийтлэл зөвхөн энэ tab-д харагдана', 'bad');
        else toast('Нийтлэгдлээ', 'ok');
      });
    };
    const bindP = () => root.querySelectorAll('[data-like]').forEach((b) => b.addEventListener('click', () => store.toggleLike(session.uid, b.dataset.like)));
    bindC(); bindP();
    return store.subscribe(() => { root.querySelector('#plist').innerHTML = postsHtml(); bindP(); });
  },
};
