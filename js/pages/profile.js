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
import { studentYear } from '../logic.js';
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
  if (tab === 'grid') body = posts.length ? `<div class="t2-pgrid">${posts.map((x) => `<button data-popen="${esc(x.id)}">${x.images?.[0] ? `<img src="${x.images[0]}" alt="">` : `<span style="padding:8px">${esc(x.text.slice(0, 60))}</span>`}</button>`).join('')}</div>` : emptyState('📝', 'Пост алга', self ? '<a class="btn sm" href="#hub">Нүүрэнд пост бичих</a>' : '');
  if (tab === 'list') body = posts.map(postCard).join('') || emptyState('📝', 'Пост алга', '');
  if (tab === 'saved') body = saved.map(postCard).join('') || emptyState('🔖', 'Хадгалсан пост алга', '<span class="small muted">Нүүр дээрх постын 📑 товчоор хадгална</span>');
  if (tab === 'ads') body = ads.length ? `<div class="t2-grid">${ads.map(adCard).join('')}</div>` : emptyState('🏷️', 'Зар алга', self ? '<a class="btn sm" href="#ads">Зар оруулах</a>' : '');
  return `
  <div style="max-width:980px;margin:0 auto">
  <div class="card" style="padding:0;overflow:hidden">
    <div style="height:150px;background:radial-gradient(circle at 80% 30%,rgba(34,211,238,.45),transparent 45%),radial-gradient(circle at 20% 80%,rgba(236,72,153,.35),transparent 45%),linear-gradient(135deg,#0f1f4b,#2f5bd3 55%,#7c3aed)"></div>
    <div style="padding:0 24px 22px;margin-top:-62px">
    ${!self ? '<button class="btn sec sm" id="pfme" style="margin:70px 0 12px">← Миний профайл</button>' : ''}
    <div class="t2-prof">
      <div class="t2-ring"><div>${avatarHtml(p, 120)}
        ${self ? '<label style="position:absolute;right:2px;bottom:2px;width:38px;height:38px;border-radius:50%;background:#7c3aed;color:#fff;display:grid;place-items:center;cursor:pointer;box-shadow:0 4px 10px rgba(0,0,0,.2)" aria-label="Профайл зураг солих">📷<input type="file" id="pfav" accept="image/*" hidden></label>' : ''}</div></div>
      <div style="flex:1;min-width:240px;padding-top:68px">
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
        ${p.skills.length ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${p.skills.map((k) => `<span class="t2-pill" style="cursor:default">${esc(k)}</span>`).join('')}</div>` : ''}
      </div>
    </div>
    </div>
  </div>
  ${infoCards(id, p, posts, ads)}
  <div class="card" style="margin-top:16px">
    <div class="t2-tabs">${tabs.map(([k, l]) => `<button class="t2-tab ${k === tab ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>
    <div id="pfbody">${body}</div>
  </div></div>`;
}

function emptyState(icon, title, action) {
  return `<div style="text-align:center;padding:36px 16px;border:2px dashed #e5e7eb;border-radius:18px;background:linear-gradient(180deg,#fafbff,#fff)">
    <div style="font-size:42px">${icon}</div><div style="font-weight:800;margin:8px 0 10px">${title}</div>${action}</div>`;
}

function infoCards(id, p, posts, ads) {
  const s = store.get();
  if (p.role !== 'student') return '';
  const courses = s.courses.map((c) => ({ c, a: store.attStats(c.code, id) }));
  const avg = courses.length ? Math.round(courses.reduce((k, x) => k + x.a.pct, 0) / courses.length) : 0;
  const yr = studentYear(p.code);
  const tasks = s.tasks.filter((t) => t.type !== 'grade' && new Date(t.due) > new Date()).sort((a, b) => new Date(a.due) - new Date(b.due)).slice(0, 4);
  const team = (s.teams || []).find((t) => t.members.some((m) => m.sid === id));
  const friends = team ? team.members.map((m) => m.sid).filter((x) => x !== id).map(profileOf) : [];
  const badges = [
    avg >= 85 && ['🎯', 'Ирц 85%+'],
    posts.length >= 1 && ['✍️', 'Идэвхтэй'],
    ads.length >= 1 && ['🏷️', 'Зар оруулсан'],
    team && ['🤝', 'Багийн гишүүн'],
    p.skills.length >= 3 && ['🧠', 'Олон ур чадвар'],
  ].filter(Boolean);
  const bar = (pct) => `<div style="height:8px;border-radius:99px;background:#eef0f6;overflow:hidden"><i style="display:block;height:100%;width:${pct}%;background:${pct < 70 ? '#ef4444' : pct < 80 ? '#f59e0b' : 'linear-gradient(90deg,#22c55e,#16a34a)'}"></i></div>`;
  return `
  <div class="grid g2" style="margin-top:16px;gap:16px">
    <div class="card"><h2>🎓 Суралцагч</h2>
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div class="t2-stat" style="flex:1;min-width:110px;background:#f5f7ff;border-radius:14px;padding:12px"><b>ИСМД</b><span>Мэдээллийн систем менежмент</span></div>
        <div class="t2-stat" style="flex:1;min-width:80px;background:#f5f7ff;border-radius:14px;padding:12px"><b>${yr ? yr + '-р' : '—'}</b><span>курс</span></div>
        <div class="t2-stat" style="flex:1;min-width:80px;background:#f0fdf4;border-radius:14px;padding:12px"><b>${avg}%</b><span>дундаж ирц</span></div>
      </div>
      <div class="small muted" style="margin-top:10px">Дүн infosys-д байдаг (энд хадгалахгүй).</div>
      ${badges.length ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:12px">${badges.map(([e, t]) => `<span class="chip" style="font-weight:700">${e} ${t}</span>`).join('')}</div>` : ''}
    </div>
    <div class="card"><h2>📚 Энэ улирлын хичээлүүд <a href="#home" class="small" style="margin-left:auto">Хичээл →</a></h2>
      ${courses.map(({ c, a }) => `<div style="margin:10px 0"><div class="row"><b>${esc(c.code)}</b><span class="small muted">бүлэг ${esc(c.sec)}</span><span class="sp"></span><b>${a.pct}%</b><span class="small muted">${a.present}/${a.total}</span></div>${bar(a.pct)}</div>`).join('')}
    </div>
    <div class="card"><h2>⏰ Ойрын даалгавар</h2>
      ${tasks.length ? tasks.map((t) => `<div class="li"><div class="sp"><b>${esc(t.title)}</b><div class="small muted">${esc(t.code)} · ${esc(t.source)}</div></div><span class="chip ${t.type === 'exam' ? 'warn' : ''}">${new Date(t.due).toLocaleDateString('mn-MN', { month: '2-digit', day: '2-digit' })}</span></div>`).join('') : '<div class="empty">Ойрын даалгавар алга 🎉</div>'}
    </div>
    <div class="card"><h2>🤝 Найзууд <span class="sub">${friends.length}</span></h2>
      ${friends.length ? `<div class="row" style="gap:14px;flex-wrap:wrap">${friends.map((f) => `<button class="t2-act" data-friend="${esc(f.uid)}" style="display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px">${avatarHtml(f, 52)}<span class="small">${esc(f.name.split(' ').slice(-1)[0])}</span></button>`).join('')}</div>` : '<div class="empty">Одоогоор найз алга</div>'}
      ${team ? `<div class="small muted" style="margin-top:10px">${esc(team.name)} · ${esc(team.topic || '')}</div>` : ''}
    </div>
  </div>`;
}

function editForm() {
  const p = profileOf(session.uid);
  modal(`<h2>Профайл засах</h2>
    <label class="f">Нэр</label><input id="en" maxlength="60" value="${esc(p.name)}">
    <label class="f" style="margin-top:10px">Хэрэглэгчийн нэр</label><input id="eu" maxlength="30" value="${esc(p.username)}">
    <label class="f" style="margin-top:10px">Bio</label><textarea id="eb" rows="3" maxlength="300" style="width:100%">${esc(p.bio)}</textarea>
    <label class="f" style="margin-top:10px">Ур чадвар / сонирхол (таслалаар)</label><input id="es" maxlength="200" value="${esc(p.skills.join(', '))}" placeholder="Excel, Figma, Python">
    <label class="f" style="margin-top:10px">Холбоосууд (мөр бүрт нэг, дээд тал нь ${MAX_LINKS})</label><textarea id="el" rows="3" style="width:100%" placeholder="https://github.com/...">${esc(p.links.join('\n'))}</textarea>
    <div style="margin-top:14px"><button class="btn" id="esave">Хадгалах</button></div>`,
  { onMount: (w, close) => {
    w.querySelector('#esave').onclick = () => {
      const name = w.querySelector('#en').value.trim();
      const username = w.querySelector('#eu').value.trim().toLowerCase().replace(/[^a-z0-9._]/g, '');
      if (name.length < 2) { toast('Нэр дор хаяж 2 тэмдэгт', 'bad'); return; }
      if (username.length < 3) { toast('Хэрэглэгчийн нэр: a-z, 0-9, . _ (≥3)', 'bad'); return; }
      const links = w.querySelector('#el').value.split('\n').map((x) => x.trim()).filter((x) => /^https?:\/\/[^\s]+$/i.test(x)).slice(0, MAX_LINKS);
      const skills = w.querySelector('#es').value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 12);
      saveProfile(session.uid, { name, username, bio: w.querySelector('#eb').value.trim(), links, skills });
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
      root.querySelectorAll('[data-friend]').forEach((b) => (b.onclick = () => { sessionStorage.setItem('ismd.profile', b.dataset.friend); tab = 'grid'; draw(); window.scrollTo(0, 0); }));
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
