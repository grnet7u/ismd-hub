/* Профайл, сургалтын мэдээлэл, портфолио, нийтлэл ба зар. */
import { session, toast, modal } from '../ui.js';
import { esc, initials } from '../util.js';
import { DAYS, pct, studentYear } from '../logic.js';
import { pastelOf } from '../ext/t2-dash.js';
import { loadTeachers } from '../ext/t4.js';
import * as store from '../store.js';
import { profileOf, saveProfile, homePosts, listAds, fileToDataUrl, ensureCss, t2, MAX_LINKS } from '../ext/t2.js';
import { postCard, bindPosts } from './hub.js';
import { adCard, bindAds } from './ads.js';

let tab = 'grid';
const viewing = () => { try { return sessionStorage.getItem('ismd.profile') || session.uid; } catch { return session.uid; } };
const viewerTarget = (state) => {
  const requested = viewing();
  return Object.hasOwn(state.users, requested) ? requested : session.uid;
};

const PLATFORMS = [[/instagram\.com/, 'Instagram'], [/facebook\.com|fb\.com/, 'Facebook'], [/github\.com/, 'GitHub'], [/linkedin\.com/, 'LinkedIn'], [/tiktok\.com/, 'TikTok'], [/youtube\.com|youtu\.be/, 'YouTube'], [/(^|\.)x\.com|twitter\.com/, 'X']];
function describeLink(url) {
  let host = url, path = '';
  try { const u = new URL(url); host = u.hostname.replace(/^www\./, ''); path = u.pathname.replace(/\/+$/, ''); } catch {}
  const p = PLATFORMS.find(([re]) => re.test(host));
  return p ? { platform: p[1], label: path.split('/').filter(Boolean).pop() || host } : { platform: null, label: host + path };
}
function normLink(value) {
  const text = value.trim();
  if (!text || /\s/.test(text)) return '';
  try {
    const url = new URL(/^[a-z][\w+.-]*:/i.test(text) ? text : 'https://' + text);
    if (['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') && !url.username && !url.password) return url.href;
  } catch { /* Invalid URLs are handled by the form. */ }
  return '';
}

const splitList = (value) => [...new Set(value.split(',').map((word) => word.trim()).filter(Boolean))];

const svg = (size, inner, extra = '') => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${inner}</svg>`;
const P = {
  cam: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  mega: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  book: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const VERIFIED = '<svg width="22" height="22" viewBox="0 0 24 24" aria-label="Баталгаажсан"><path fill="#2ec5ff" d="M12 2l2.4 1.8 3-.2.9 2.9 2.5 1.7-1 2.8 1 2.8-2.5 1.7-.9 2.9-3-.2L12 22l-2.4-1.8-3 .2-.9-2.9L3.2 15.8l1-2.8-1-2.8 2.5-1.7.9-2.9 3 .2z"/><path d="M8 12.2l2.6 2.6L16.2 9" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const CSS = `
.cp{--s950:#020617;--s900:#0f172a;--s500:#64748b;--s400:#94a3b8;--ice:#5ad1ff;background:var(--s950);color:#e2e8f0;border-radius:24px;padding:28px 18px 40px}
@media(min-width:700px){.cp{padding:40px 32px 48px}}
.cp-primary{display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:99px;background:var(--accent);color:var(--ink);font-weight:700;text-decoration:none}
.cp-tabs{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;border-bottom:1px solid rgba(255,255,255,.08);margin-bottom:12px}
@media(min-width:640px){.cp-tabs{gap:40px}}
.cp-tab{margin-top:-1px;display:flex;align-items:center;gap:8px;border:none;border-top:2px solid transparent;background:none;padding:12px 0;font:inherit;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--s500);cursor:pointer}
.cp-tab:hover{color:#cbd5e1}.cp-tab.on{border-top-color:#fff;color:#fff}
.cp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
@media(min-width:640px){.cp-grid{gap:6px}}
.cp-cell{position:relative;aspect-ratio:1;overflow:hidden;border-radius:6px;background:var(--s900);border:none;padding:0;cursor:pointer}
.cp-cell img{width:100%;height:100%;object-fit:cover;transition:transform .2s}.cp-cell:hover img{transform:scale(1.05)}
.cp-cell .tx{display:flex;height:100%;align-items:center;justify-content:center;padding:12px;text-align:center;font-size:14px;line-height:1.4;color:#cbd5e1;background:linear-gradient(135deg,rgba(76,29,149,.4),var(--s900));overflow:hidden}
.cp-cell .n{position:absolute;top:6px;right:6px;border-radius:4px;background:rgba(0,0,0,.6);padding:0 4px;font-size:10px;color:#fff}
.cp-empty{padding:56px 0;text-align:center;color:var(--s500)}
.cp-empty svg{opacity:.6;margin:0 auto 12px;display:block}
.cp-list{max-width:576px;margin:0 auto;display:flex;flex-direction:column;gap:16px}
.cp .t2-post{background:var(--s900);border-color:rgba(255,255,255,.06);color:#e2e8f0;margin:0}
.cp .t2-post .muted,.cp .t2-post .small{color:var(--s400)!important}
.cp .t2-act{color:#cbd5e1}.cp .t2-act:hover{background:rgba(255,255,255,.06)}
.cp .t2-com{background:rgba(255,255,255,.05);color:#e2e8f0}
.cp .t2-ad{background:var(--s900);border-color:rgba(255,255,255,.08);color:#e2e8f0}
.cp .t2-ad p,.cp .t2-ad .meta{color:var(--s400)}.cp .t2-ad .meta b{color:#cbd5e1!important}
.cp-ov{position:fixed;inset:0;z-index:950;overflow-y:auto;background:rgba(0,0,0,.8);backdrop-filter:blur(4px);padding:16px;border-radius:0}
.cp-ov>div{max-width:576px;margin:32px auto}
.cpe label{display:block;font-size:14px;font-weight:600;margin-top:14px}
.cpe input,.cpe textarea{width:100%;margin-top:6px}
.cpe .lr{display:flex;gap:8px;margin-top:8px}
`;

function avatar(p) {
  return `<div class="pf-avatar">${p.avatar ? `<img src="${esc(p.avatar)}" alt="">` : esc(initials(p.name))}</div>`;
}

function academics(p, state) {
  const student = p.role === 'student';
  const courses = state.courses
    .filter((course) => student || course.teacher === p.uid)
    .map((course) => ({ ...course, ...store.attStats(course.code, p.uid) }));
  const teams = state.teams.filter((team) => student
    ? team.members.some((member) => member.sid === p.uid)
    : state.chats[team.chatId]?.members.includes(p.uid));
  const totals = courses.reduce((sum, course) => ({
    present: sum.present + course.present,
    total: sum.total + course.total,
  }), { present: 0, total: 0 });
  const reports = Object.entries(state.reports)
    .filter(([key, report]) => key.startsWith(p.uid + '|') && report.status === 'approved')
    .map(([key, report]) => ({ ...report, code: key.split('|')[1] }))
    .sort((a, b) => (b.at || 0) - (a.at || 0));
  return { student, courses, teams, totals, reports };
}

const empty = (icon, text, action = '') => `<div class="cp-empty">${svg(36, icon)}<p>${text}</p>${action}</div>`;
const stat = (value, title) => `<div class="pf-stat"><b>${esc(value)}</b><small>${title}</small></div>`;

function profileHeader(p, details) {
  const year = studentYear(p.code);
  const subtitle = [year && p.role === 'student' ? year + '-р курс' : '', p.role === 'teacher' ? p.position || 'Багш' : '', p.degree,
    /^[A-Z]\d\dSM/i.test(p.code) ? 'Мэдээллийн систем менежмент' : '', p.code || '@' + p.username].filter(Boolean).join(' · ');
  const totals = details?.totals;
  return `<header class="pf-hero">
    <div class="pf-cover" aria-hidden="true"></div>
    <div class="pf-body">
      <div class="pf-photo">${avatar(p)}
        ${details ? `<input type="file" id="pfav" accept="image/*" hidden>
          <button class="pf-camera" type="button" id="pfphoto" aria-label="Профайл зураг солих">${svg(18, P.cam)}</button>` : ''}
      </div>
      <div class="pf-name">
        <h1><span>${esc(p.name)}</span>${p.verified ? VERIFIED : ''}</h1>
        <p>${esc(subtitle)}</p>
        ${p.skills.length ? `<ul class="pf-tags" aria-label="Ур чадвар">${p.skills.map((skill) => `<li>${esc(skill)}</li>`).join('')}</ul>` : ''}
      </div>
      ${details ? `<div class="pf-stats">
        ${details.student ? stat(totals.total ? pct(totals.present, totals.total) + '%' : '—', 'Ирц') : stat(details.courses.length, 'Хичээл')}
        ${stat(details.teams.length, 'Баг')}${stat(p.projects.length, 'Төсөл')}
      </div>
      <button class="btn lime" id="pfedit" type="button">Профайл засах</button>` : '<a class="btn lime" href="#chat">Мессеж</a>'}
    </div>
  </header>`;
}

function coursePanel(courses, student) {
  return `<section>
    <div class="row-h"><h2 class="h2">Энэ улирлын хичээл</h2><a class="link" href="#home">Бүгд</a></div>
    ${courses.length ? `<div class="pf-cards pf-courses">${courses.map((course) => `<article class="pf-course ${pastelOf(course.code)}">
      <span class="chip">${esc(course.code)}</span><h3>${esc(course.title || course.code)}</h3>
      ${student && course.total ? `<div class="row-h small"><b>Ирц</b><span>${course.present}/${course.total}</span></div>
        <progress value="${course.present}" max="${course.total}" aria-label="${esc(course.code)} ирц"></progress>`
        : `<span class="small muted">${student ? 'Ирцийн бүртгэлгүй' : esc(course.sec ? 'Бүлэг ' + course.sec : 'Хичээл заадаг')}</span>`}
    </article>`).join('')}</div>` : '<p class="empty">Энэ улиралд бүртгэлтэй хичээл алга.</p>'}
  </section>`;
}

function projectsPanel(projects) {
  return `<section>
    <div class="row-h"><h2 class="h2">Миний ажлууд</h2><button class="chip dark" id="pfproject" type="button">+ Нэмэх</button></div>
    ${projects.length ? `<div class="pf-cards">${projects.map((project) => {
      const link = normLink(project.link || '');
      return `<article class="pf-project"><span class="pf-project-cover ${pastelOf(project.title)}" aria-hidden="true"></span>
        <div class="pf-project-info"><b>${esc(project.title)}</b>
          ${project.description ? `<span class="small muted">${esc(project.description)}</span>` : ''}
          ${link ? `<a class="link" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Ажил үзэх</a>` : ''}
        </div></article>`;
    }).join('')}</div>` : '<p class="empty">Та портфолиодоо ажил нэмээгүй байна.</p>'}
  </section>`;
}

function attendancePanel(p, active, courses) {
  const today = new Date();
  const year = today.getFullYear(), month = today.getMonth();
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  return `<section class="panel">
    <div class="row-h"><h2 class="h2">Ирц</h2><span class="chip dark">${month + 1}-р сар</span></div>
    <div class="pf-calendar">${DAYS.map((day) => `<abbr class="small muted" title="${day}">${day.slice(0, 2)}</abbr>`).join('')}
      ${'<span aria-hidden="true"></span>'.repeat(offset)}
      ${Array.from({ length: days }, (_, index) => {
        const day = index + 1;
        const date = new Date(year, month, day).toDateString();
        const status = attendanceStatus(p.uid, active, courses, date);
        const labels = { present: 'Ирсэн', absent: 'Тасалсан', unknown: 'Бүртгэлгүй' };
        return `<time class="pf-day ${status}" title="${labels[status]}" aria-label="${month + 1}-р сарын ${day}. ${labels[status]}" datetime="${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}">${day}</time>`;
      }).join('')}
    </div>
    <div class="row wrap pf-att-legend"><span class="chip ok">Ирсэн</span><span class="chip bad">Тасалсан</span><span class="chip gray">Бүртгэлгүй</span></div>
  </section>`;
}

export function attendanceStatus(uid, active, courses, date) {
  if (!active || !courses.some((course) => course.code === active.code) || new Date(active.startedAt).toDateString() !== date) return 'unknown';
  if (active.present?.[uid]) return 'present';
  return active.open === false ? 'absent' : 'unknown';
}

function reportsPanel(reports) {
  const scores = [['activity', 'Идэвх'], ['team', 'Багийн ажил'], ['responsibility', 'Хариуцлага']];
  return `<section class="panel"><div class="row-h"><h2 class="h2">Хөгжлийн тайлан</h2>
    ${reports.length ? '<span class="chip ok">Батлагдсан</span>' : ''}</div>
    ${reports.length ? reports.map((report) => {
      const values = scores.filter(([key]) => Number.isInteger(report.scores?.[key]))
        .map(([key, label]) => `${label} ${report.scores[key]}/5`);
      return `<article><div class="pf-report p"><b>${esc(report.code)}</b>${report.text ? `<p>${esc(report.text)}</p>` : ''}</div>
        ${values.length ? `<div class="pf-report s"><b>Оноо</b><p>${values.join(', ')}</p></div>` : ''}</article>`;
    }).join('') : '<p class="small muted">Батлагдсан тайлан алга.</p>'}
  </section>`;
}

function contactPanel(p, details, state) {
  const links = p.links.map(normLink).filter(Boolean);
  if (!details && !links.length) return '';
  const email = details && (session.account?.email || state.users[p.uid]?.email);
  return `<section class="panel"><h2 class="h2">Холбоо барих</h2><dl class="pf-contact">
    ${details ? `<dt>Имэйл</dt><dd>${email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : 'Бүртгэлгүй'}</dd>
      <dt>Баг</dt><dd>${details.teams.length ? `<ul>${details.teams.map((team) => `<li><a href="#teams">${esc(team.name)} · ${esc(team.code)}</a></li>`).join('')}</ul>` : 'Багт бүртгэлгүй'}</dd>
      <dt>Хэл</dt><dd>${esc(p.languages.join(', ') || 'Бүртгэлгүй')}</dd>` : ''}
    ${links.length ? `<dt>Холбоос</dt><dd><ul>${links.map((url) => { const link = describeLink(url); return `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow">${esc([link.platform, link.label].filter(Boolean).join(' · '))}</a></li>`; }).join('')}</ul></dd>` : ''}
  </dl></section>`;
}

function view(directoryEntry) {
  const state = store.get();
  const id = viewerTarget(state);
  const user = profileOf(id), self = id === session.uid;
  const teacher = user.role === 'teacher' ? directoryEntry || state.users[id] : null;
  const p = teacher ? { ...user, avatar: user.avatar || teacher.photo, position: teacher.position, degree: teacher.degree,
    bio: user.bio || teacher.bio, skills: user.skills.length ? user.skills : teacher.interests || [] } : user;
  const details = self ? academics(p, state) : null;
  const contact = contactPanel(p, details, state);
  const posts = homePosts(id), ads = listAds({ author: id });
  const saved = t2().posts.filter((x) => (x.saved || []).includes(session.uid));
  const tabs = [['grid', 'Зургууд', P.grid], ['list', 'Постууд', P.list], ['ads', 'Зар', P.mega], ...(self ? [['saved', 'Хадгалсан', P.book]] : [])];
  if (!tabs.some(([k]) => k === tab)) tab = 'grid';
  const noPosts = empty(P.cam, self ? 'Анхны постоо нийтлээрэй' : 'Одоохондоо пост алга', self ? `<a class="cp-primary" href="#hub">${svg(16, P.plus)} Пост нийтлэх</a>` : '');
  let body = '';
  if (tab === 'grid') body = posts.length ? `<div class="cp-grid">${posts.map((x) => `<button class="cp-cell" data-popen="${esc(x.id)}">${x.images?.[0] ? `<img src="${x.images[0]}" alt="">` : `<span class="tx">${esc(x.text.slice(0, 140))}</span>`}${x.images?.length > 1 ? `<span class="n">1/${x.images.length}</span>` : ''}</button>`).join('')}</div>` : noPosts;
  if (tab === 'list') body = posts.length ? `<div class="cp-list">${posts.map(postCard).join('')}</div>` : noPosts;
  if (tab === 'ads') body = ads.length ? `<div class="t2-grid">${ads.map(adCard).join('')}</div>` : empty(P.mega, self ? 'Та одоогоор зар оруулаагүй байна.' : 'Зар алга', self ? `<a class="cp-primary" href="#ads">${svg(16, P.plus)} Зар оруулах</a>` : '');
  if (tab === 'saved') body = saved.length ? `<div class="cp-list">${saved.map(postCard).join('')}</div>` : empty(P.book, 'Хадгалсан пост алга. Постын 📑 товчоор «Хадгалах» дарна.');
  const about = p.bio ? `<section class="panel"><h2 class="h2">${self ? 'Миний тухай' : 'Танилцуулга'}</h2><p class="pf-about">${esc(p.bio)}</p></section>` : '';
  return `<div class="profile">
    ${!self ? '<button class="btn ghost pf-back" id="pfme" type="button">← Миний профайл</button>' : ''}
    ${profileHeader(p, details)}
    ${details || contact || about ? `<div class="pf-grid">
      <div class="pf-main">${details ? coursePanel(details.courses, details.student) + projectsPanel(p.projects) : ''}${about}
        ${teacher?.courses?.length ? `<section class="panel"><h2 class="h2">Заадаг хичээл</h2><ul>${teacher.courses.map((course) => `<li>${esc(course)}</li>`).join('')}</ul></section>` : ''}
      </div>
      <div class="pf-side">
        ${details?.student ? attendancePanel(p, state.session, details.courses) + reportsPanel(details.reports) : ''}
        ${contact}
      </div>
    </div>` : ''}
    <section class="cp">
      <div class="cp-tabs" role="group" aria-label="Профайлын нийтлэлүүд">${tabs.map(([k, l, ic]) => `<button type="button" class="cp-tab ${k === tab ? 'on' : ''}" aria-pressed="${k === tab}" data-tab="${k}">${svg(15, ic)} ${l}</button>`).join('')}</div>
      <div>${body}</div>
    </section>
  </div>`;
}

function editForm() {
  const p = profileOf(session.uid);
  let links = p.links.length ? [...p.links] : [''];
  const linkRows = () => links.map((l, i) => `<div class="lr"><input data-li="${i}" placeholder="instagram.com/таны_нэр" value="${esc(l)}"><button type="button" class="btn sec sm" data-ldel="${i}" aria-label="Устгах">×</button></div>`).join('');
  modal(`<h2>Профайл засах</h2><form class="cpe">
    <label>Нэр<input type="text" id="en" required maxlength="40" value="${esc(p.name)}"></label>
    <label><span style="display:flex;justify-content:space-between">Миний тухай <span class="muted" id="ebn" style="font-weight:400">${p.bio.length}/300</span></span><textarea id="eb" rows="4" maxlength="300" placeholder="Өөрийнхөө тухай…">${esc(p.bio)}</textarea></label>
    <label>Ур чадвар<input type="text" id="eskills" maxlength="160" placeholder="Excel, Python" value="${esc(p.skills.join(', '))}"></label>
    <label>Хэл<input type="text" id="elanguages" maxlength="100" placeholder="Монгол, англи" value="${esc(p.languages.join(', '))}"></label>
    <div style="margin-top:14px;font-size:14px;font-weight:600">Холбоосууд</div><div id="elinks">${linkRows()}</div>
    <button type="button" class="btn sec sm" id="eladd" style="margin-top:8px">+ Холбоос нэмэх</button>
    <div style="margin-top:18px;display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn sec" id="ecancel">Болих</button><button class="btn">Хадгалах</button></div>
  </form>`, { onMount: (w, close) => {
    const sync = () => { links = [...w.querySelectorAll('[data-li]')].map((i) => i.value); };
    const bindL = () => w.querySelectorAll('[data-ldel]').forEach((b) => (b.onclick = () => { sync(); links.splice(+b.dataset.ldel, 1); if (!links.length) links = ['']; draw(); }));
    const draw = () => { w.querySelector('#elinks').innerHTML = linkRows(); bindL(); w.querySelector('#eladd').style.display = links.length >= MAX_LINKS ? 'none' : ''; };
    bindL();
    w.querySelector('#eb').oninput = (e) => { w.querySelector('#ebn').textContent = `${e.target.value.length}/300`; };
    w.querySelector('#eladd').onclick = () => { sync(); if (links.length < MAX_LINKS) links.push(''); draw(); };
    w.querySelector('#ecancel').onclick = close;
    w.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      sync();
      const name = w.querySelector('#en').value.trim();
      if (name.length < 2) { toast('Нэр дор хаяж 2 тэмдэгт', 'bad'); return; }
      const clean = links.filter((link) => link.trim()).map(normLink);
      if (clean.includes('')) { toast('Холбоосын хаягаа шалгана уу.', 'bad'); return; }
      const patch = { name, bio: w.querySelector('#eb').value.trim(), links: clean.slice(0, MAX_LINKS),
        skills: splitList(w.querySelector('#eskills').value), languages: splitList(w.querySelector('#elanguages').value) };
      close();
      saveProfile(session.uid, patch);
      toast('Профайл хадгалагдлаа', 'ok');
    };
  } });
}

function projectForm() {
  const owner = session.uid;
  modal(`<h2>Портфолиод ажил нэмэх</h2><form class="cpe">
    <label>Ажлын нэр<input name="title" type="text" required maxlength="80"></label>
    <label>Тайлбар<textarea name="description" required rows="4" maxlength="300"></textarea></label>
    <label>Холбоос<input name="link" type="text" inputmode="url" required maxlength="500" placeholder="https://example.com"></label>
    <p class="small muted" role="status" data-error></p>
    <div class="row" style="justify-content:flex-end"><button class="btn sec" data-cancel type="button">Болих</button><button class="btn" type="submit">Хадгалах</button></div>
  </form>`, { onMount: (w, close) => {
    w.querySelector('[data-cancel]').onclick = close;
    w.querySelector('form').onsubmit = (event) => {
      event.preventDefault();
      if (session.uid !== owner || !session.authed) { close(); return; }
      const values = new FormData(event.currentTarget);
      const title = values.get('title').trim(), description = values.get('description').trim();
      const link = normLink(values.get('link'));
      if (!title || !description || !link) {
        w.querySelector('[data-error]').textContent = 'Нэр, тайлбар болон зөв холбоос оруулна уу.';
        return;
      }
      const projects = profileOf(owner).projects;
      close();
      saveProfile(owner, { projects: [{ title, description, link }, ...projects] });
      toast('Ажил портфолиод нэмэгдлээ', 'ok');
    };
  } });
}

function openPost(id) {
  const find = () => t2().posts.find((x) => x.id === id);
  if (!find()) return;
  const ov = document.createElement('div');
  ov.className = 'cp-ov cp';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-label', 'Пост');
  const draw = () => { const q = find(); if (!q) { close(); return; } ov.innerHTML = `<div>${postCard(q)}</div>`; bindPosts(ov); };
  const un = store.subscribe(() => document.body.contains(ov) && draw());
  const esc_ = (e) => { if (e.key === 'Escape') close(); };
  function close() { ov.remove(); un(); document.removeEventListener('keydown', esc_); }
  ov.onclick = (e) => { if (e.target === ov) close(); };
  document.addEventListener('keydown', esc_);
  document.body.appendChild(ov);
  draw();
}

export default {
  title: 'Профайл',
  noTitle: true,
  render() {
    ensureCss();
    if (!document.getElementById('cp-css')) { const s = document.createElement('style'); s.id = 'cp-css'; s.textContent = CSS; document.head.appendChild(s); }
    t2();
    return view();
  },
  mount(root) {
    let teacherEntry = null;
    let active = true;
    function loadTeacher() {
      teacherEntry = null;
      const state = store.get(), id = viewerTarget(state);
      const user = state.users[id];
      const email = (id === session.uid ? session.account?.email || user?.email : user?.email)?.toLowerCase();
      if (user?.role !== 'teacher' || !session.token || !email) return;
      loadTeachers().then(({ source, teachers }) => {
        if (!active || viewerTarget(store.get()) !== id || source !== 'server') return;
        teacherEntry = teachers.find((entry) => entry.email.toLowerCase() === email);
        if (teacherEntry) draw();
      });
    }
    const bind = () => {
      root.querySelector('#pfedit')?.addEventListener('click', editForm);
      root.querySelector('#pfproject')?.addEventListener('click', projectForm);
      root.querySelector('#pfphoto')?.addEventListener('click', () => root.querySelector('#pfav').click());
      root.querySelector('#pfme')?.addEventListener('click', () => { sessionStorage.removeItem('ismd.profile'); tab = 'grid'; loadTeacher(); draw(); });
      root.querySelector('#pfav')?.addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        try { saveProfile(session.uid, { avatar: await fileToDataUrl(f, 320) }); toast('Профайл зураг солигдлоо', 'ok'); } catch { toast('Зураг уншиж чадсангүй', 'bad'); }
      });
      root.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; draw(); }));
      root.querySelectorAll('[data-popen]').forEach((b) => (b.onclick = () => openPost(b.dataset.popen)));
      bindPosts(root);
      bindAds(root);
    };
    const draw = () => { root.innerHTML = view(teacherEntry); bind(); };
    bind();
    loadTeacher();
    const un = store.subscribe(() => { if (!document.querySelector('.modal-wrap')) draw(); });
    return () => { active = false; un(); try { sessionStorage.removeItem('ismd.profile'); } catch {} };
  },
};
