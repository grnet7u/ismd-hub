import * as store from '../store.js';
import { session, toast } from '../ui.js';
import { esc, icon, courseColor } from '../util.js';
import { buildTeams } from '../logic.js';
import { mapColumns } from '../ai.js';

const SAMPLE = {
  headers: ['№', 'Оюутны овог нэр', 'Оюутны код', 'Баг', 'Төслийн сэдэв'],
  rows: [
    [1, 'Анужин А.', 'B23SM0105', 'Баг 2', 'Хичээлийн хуваарийн апп'],
    [2, 'Дөлгөөн', '', 'Баг 2', ''],
    [3, 'Монхжин', '', 'Баг 2', ''],
    [4, 'Уянга У.', 'B23SM0108', 'Баг 3', 'Оюутны хөгжлийн тайлан'],
    [5, 'Эрдэнэ Ц.', 'B23SM0109', 'Баг 3', ''],
    [6, 'Хулан', '', 'Баг 3', ''],
    [7, 'Болормаа О.', 'B23SM0111', 'Баг 3', ''],
    [8, 'Ганзориг Ж.', 'B23SM0112', 'Баг 4', 'Сул анги хайх систем'],
    [9, 'Тэнүүн Дорж', '', 'Баг 4', ''],
  ],
};

let draft = null;
const FIELDS = [['name', 'Нэр'], ['code', 'Оюутны код'], ['team', 'Баг'], ['topic', 'Сэдэв']];

const statusChip = (m) =>
  m.status === 'ok' ? '<span class="chip ok">холбогдсон</span>'
    : m.status === 'ambiguous' ? '<span class="chip warn">хоёр утгатай</span>'
      : '<span class="chip warn">бүртгэлгүй · хүлээгдэж буй</span>';

function wizHtml() {
  const s = store.get();
  const courses = s.courses;
  if (!draft) {
    return `<div class="card"><h2>${icon('upload', 18)} Excel-ээс баг үүсгэх</h2>
      <div class="grid g2" style="grid-template-columns:1fr 1fr">
        <div><label class="f">Хичээл</label><select id="tcode">${courses.map((c) => `<option>${esc(c.code)}</option>`).join('')}</select></div>
        <div><label class="f">Excel файл (.xlsx)</label><input type="file" id="tfile" accept=".xlsx,.xls,.csv" /></div>
      </div>
      <div class="row" style="margin-top:12px"><button class="btn sec" id="tsample">Жишиг Excel ашиглах (demo)</button>
      <span class="small muted">Excel-ийг код уншина. AI зөвхөн баганыг таньж, нэр тааруулахад тусална. Эцсийн шийдвэр багшийнх.</span></div></div>`;
  }
  const { headers, rows, map, source } = draft;
  const teams = map.name != null && map.team != null ? buildTeams(rows, map, store.students()) : [];
  const pend = teams.reduce((n, t) => n + t.members.filter((m) => !m.sid).length, 0);
  return `<div class="card"><h2>${icon('reports', 18)} Баганыг таних
    <span class="sub">${source ? '<span class="chip ok">AI: Claude</span>' : '<span class="chip gray">Урьдчилсан дүрэм (AI холбогдоогүй)</span>'}</span></h2>
    <div class="row wrap">${FIELDS.map(([k, label]) => `<div><label class="f">${label}</label><select class="sel-sm" data-map="${k}"><option value="">—</option>${headers.map((h, i) => `<option value="${i}" ${map[k] === i ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></div>`).join('')}</div>
    <h2 style="margin-top:18px">Урьдчилан харах <span class="sub">${teams.length} баг · ${pend} хүлээгдэж буй гишүүн</span></h2>
    ${teams.length ? teams.map((t) => `<div style="margin:10px 0;padding:12px;border:1px solid var(--line);border-radius:12px"><b>${esc(t.name)}</b> <span class="muted">· ${esc(t.topic || 'сэдэвгүй')}</span>
      ${t.members.map((m) => `<div class="li" style="padding:6px 0"><div class="sp">${esc(m.name)}</div>${statusChip(m)}</div>`).join('')}</div>`).join('') : '<div class="empty">Нэр болон Баг баганыг сонгоно уу</div>'}
    <div class="row" style="margin-top:10px"><button class="btn" id="tconfirm" ${teams.length ? '' : 'disabled'}>${icon('check', 16)} Баталж, баг + чат үүсгэх</button><button class="btn sec" id="tcancel">Болих</button></div>
    <div class="small muted" style="margin-top:8px">"Хүлээгдэж буй" гишүүн бүртгүүлмэгц автоматаар багтаа холбогдоно (дараагийн хувилбар).</div></div>`;
}

function teamCard(t, s, role, me) {
  const tasks = s.teamTasks.filter((x) => x.teamId === t.id);
  const chat = s.chats[t.chatId];
  const sids = t.members.filter((m) => m.sid);
  return `<section class="card"><h2><span class="dot" style="background:${courseColor(t.code)}"></span>${esc(t.name)} <span class="muted small">· ${esc(t.code)}</span>
    <span class="sub"><a href="#chat" data-chat="${esc(t.chatId)}">${icon('chat', 14)} чат${chat ? '' : ''}</a></span></h2>
    <div class="small muted" style="margin-bottom:8px">Сэдэв: <b style="color:var(--text)">${esc(t.topic || '—')}</b></div>
    <div class="row wrap" style="margin-bottom:8px">${t.members.map((m) => `<span class="chip ${m.sid ? '' : 'warn'}">${esc(m.name)}</span>`).join('')}</div>
    ${tasks.map((k) => {
      const a = s.users[k.assignee]?.name || '—';
      const mine = k.assignee === me;
      return `<div class="li"><button class="chk ${k.done ? 'on' : ''}" data-tt="${k.id}" aria-label="Дууссан" ${role === 'teacher' || mine ? '' : 'disabled'}>${k.done ? icon('check', 14) : ''}</button>
        <div class="sp ${k.done ? 'done-t' : ''}">${esc(k.title)}</div><span class="chip ${mine ? '' : 'gray'}">${esc(a)}</span></div>`;
    }).join('') || '<div class="small muted">Даалгавар алга</div>'}
    ${role === 'teacher' ? `<form class="row" data-addtask="${t.id}" style="margin-top:10px"><input type="text" placeholder="Шинэ даалгавар" required style="flex:2"/>
      <select style="flex:1">${sids.map((m) => `<option value="${m.sid}">${esc(m.name)}</option>`).join('')}</select><button class="btn sm">${icon('plus', 14)}</button></form>` : ''}
  </section>`;
}

function listHtml() {
  const s = store.get();
  const me = session.uid;
  const role = session.role;
  const list = role === 'teacher' ? s.teams : s.teams.filter((t) => t.members.some((m) => m.sid === me));
  if (!list.length) return `<div class="card empty">${role === 'student' ? 'Та одоогоор ямар ч багт ороогүй байна.' : 'Баг алга. Дээрх Excel-ээс үүсгэнэ үү.'}</div>`;
  return `<div class="grid g2" style="grid-template-columns:repeat(auto-fit,minmax(340px,1fr))">${list.map((t) => teamCard(t, s, role, me)).join('')}</div>`;
}

export default {
  title: 'Баг ба даалгавар',
  render() {
    return `${session.role === 'teacher' ? '<div id="wiz">' + wizHtml() + '</div>' : ''}<div id="tlist" style="margin-top:18px">${listHtml()}</div>`;
  },
  mount(root) {
    const wiz = () => root.querySelector('#wiz');
    const bindWiz = () => {
      const w = wiz(); if (!w) return;
      const load = async (headers, rows) => {
        const code = root.querySelector('#tcode')?.value || store.get().courses[0].code;
        toast('AI баганыг таньж байна…');
        const r = await mapColumns(headers, rows);
        draft = { headers, rows, map: r.map, source: r.source, code };
        w.innerHTML = wizHtml(); bindWiz();
      };
      w.querySelector('#tsample')?.addEventListener('click', () => load(SAMPLE.headers, SAMPLE.rows));
      w.querySelector('#tfile')?.addEventListener('change', async (e) => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const wb = window.XLSX.read(await f.arrayBuffer(), { type: 'array' });
          const arr = window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: false }).filter((r) => r.some((c) => String(c).trim()));
          if (arr.length < 2) throw new Error('Мөр хоосон байна');
          await load(arr[0].map(String), arr.slice(1));
        } catch (err) { toast('Файл уншиж чадсангүй: ' + err.message, 'bad'); }
      });
      w.querySelectorAll('[data-map]').forEach((sel) => sel.addEventListener('change', () => {
        draft.map[sel.dataset.map] = sel.value === '' ? null : +sel.value;
        draft.source = draft.source; w.innerHTML = wizHtml(); bindWiz();
      }));
      w.querySelector('#tcancel')?.addEventListener('click', () => { draft = null; w.innerHTML = wizHtml(); bindWiz(); });
      w.querySelector('#tconfirm')?.addEventListener('click', () => {
        const teams = buildTeams(draft.rows, draft.map, store.students());
        store.createTeams(draft.code, teams, session.uid);
        toast(`${teams.length} баг, чат үүслээ`, 'ok');
        draft = null; w.innerHTML = wizHtml(); bindWiz();
      });
    };
    const bindList = () => {
      root.querySelectorAll('[data-tt]').forEach((b) => b.addEventListener('click', () => store.toggleTeamTask(b.dataset.tt)));
      root.querySelectorAll('[data-chat]').forEach((a) => a.addEventListener('click', () => { try { sessionStorage.setItem('ismd.chat', a.dataset.chat); } catch {} }));
      root.querySelectorAll('[data-addtask]').forEach((f) => f.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = f.querySelector('input').value.trim();
        if (!title) return;
        store.addTeamTask(f.dataset.addtask, title, f.querySelector('select').value);
        store.notify([f.querySelector('select').value], `Танд шинэ даалгавар: ${title}`, 'teams');
        toast('Даалгавар нэмэгдлээ', 'ok');
      }));
    };
    bindWiz(); bindList();
    return store.subscribe(() => { root.querySelector('#tlist').innerHTML = listHtml(); bindList(); });
  },
};
