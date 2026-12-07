import * as store from '../store.js';
import { session, toast } from '../ui.js';
import { esc, icon, courseColor, initials } from '../util.js';
import { draftReport } from '../ai.js';

let sel = { code: null, sid: null };
const SC = [['activity', 'Идэвх'], ['team', 'Багийн ажил'], ['responsibility', 'Хариуцлага']];

function key() { return `${sel.sid}|${sel.code}`; }

function listHtml() {
  const s = store.get();
  return store.students().map((u) => {
    const r = s.reports[`${u.id}|${sel.code}`];
    const a = store.attStats(sel.code, u.id);
    const chip = r?.status === 'approved' ? '<span class="chip ok">батлагдсан</span>' : r ? '<span class="chip warn">ноорог</span>' : '<span class="chip gray">—</span>';
    return `<div class="chat-i ${u.id === sel.sid ? 'on' : ''}" data-sid="${u.id}"><div class="avatar">${esc(initials(u.name))}</div><div class="sp"><b>${esc(u.name)}</b><div class="small muted">ирц ${a.pct}%</div></div>${chip}</div>`;
  }).join('');
}

function formHtml() {
  const s = store.get();
  if (!sel.sid) return '<div class="empty" style="padding:60px 10px">Зүүн талаас оюутан сонгоно уу</div>';
  const u = s.users[sel.sid];
  const r = s.reports[key()] || { scores: { activity: 3, team: 3, responsibility: 3 }, note: '', text: '', status: null };
  const a = store.attStats(sel.code, sel.sid);
  const locked = r.status === 'approved';
  return `
  <div style="padding:18px 20px;overflow:auto">
    <div class="row"><div class="avatar lg">${esc(initials(u.name))}</div><div class="sp"><h2 style="margin:0">${esc(u.name)}</h2><div class="muted small">${esc(sel.code)} · ирц ${a.pct}% (${a.present}/${a.total})</div></div>
      ${r.status === 'approved' ? '<span class="chip ok">батлагдсан</span>' : ''}</div>
    <div class="grid g3" style="margin-top:16px">${SC.map(([k, l]) => `<div><label class="f">${l}: <b id="v-${k}">${r.scores[k]}</b>/5</label><input type="range" min="1" max="5" step="1" value="${r.scores[k]}" data-sc="${k}" ${locked ? 'disabled' : ''} style="width:100%"/></div>`).join('')}</div>
    <label class="f" style="margin-top:14px">Нэг мөр тайлбар</label>
    <input type="text" id="rnote" value="${esc(r.note)}" maxlength="200" placeholder="Жишээ нь: семинарт идэвхтэй, 2 удаа хоцорсон" ${locked ? 'disabled' : ''}/>
    <div class="row" style="margin-top:14px"><button class="btn acc" id="rgen" ${locked ? 'disabled' : ''}>${icon('reports', 16)} AI ноорог гаргах</button>
      <span class="small muted" id="rsrc">${r.source ? 'AI: Claude' : r.text ? 'Урьдчилсан загвар (AI холбогдоогүй)' : ''}</span></div>
    <label class="f" style="margin-top:14px">Тайлан (багш засаж болно)</label>
    <textarea id="rtext" rows="9" ${locked ? 'disabled' : ''} placeholder="AI ноорог энд гарна">${esc(r.text)}</textarea>
    <div class="row" style="margin-top:12px"><button class="btn" id="rapprove" ${locked || !r.text ? 'disabled' : ''}>${icon('check', 16)} Батлах, оюутанд харуулах</button>
      <span class="small muted">Батлахаас өмнө оюутанд харагдахгүй.</span></div>
  </div>`;
}

export default {
  title: 'AI хөгжлийн тайлан',
  render() {
    if (session.role !== 'teacher') return '<div class="card empty">Энэ хэсэг багшид зориулагдсан. Оюутан батлагдсан тайлангаа Нүүр хуудаснаас харна.</div>';
    const s = store.get();
    if (!sel.code) sel.code = s.courses[0].code;
    return `
    <div class="row wrap" style="margin-bottom:12px"><label class="f" style="margin:0">Хичээл</label>
      <select id="rcode" class="sel-sm">${s.courses.map((c) => `<option ${c.code === sel.code ? 'selected' : ''}>${esc(c.code)}</option>`).join('')}</select></div>
    <div class="card chat" style="height:auto;min-height:520px">
      <div class="chat-list" id="rlist">${listHtml()}</div>
      <div id="rform">${formHtml()}</div>
    </div>
    <div class="note info" style="margin-top:14px">Дүнг энэ систем хадгалдаггүй (infosys-д үлдэнэ). AI зөвхөн ирц, таны өгсөн 3 оноо, тэмдэглэл дээр суурилна. Тайланг та засаж батлахаас өмнө оюутанд харагдахгүй.</div>`;
  },
  mount(root) {
    if (session.role !== 'teacher') return null;
    const bindList = () => root.querySelectorAll('[data-sid]').forEach((el) => el.addEventListener('click', () => { sel.sid = el.dataset.sid; redraw(); }));
    const bindForm = () => {
      root.querySelectorAll('[data-sc]').forEach((r) => r.addEventListener('input', () => {
        root.querySelector('#v-' + r.dataset.sc).textContent = r.value;
      }));
      const collect = () => {
        const scores = {};
        root.querySelectorAll('[data-sc]').forEach((r) => (scores[r.dataset.sc] = +r.value));
        return { scores, note: root.querySelector('#rnote').value, text: root.querySelector('#rtext').value };
      };
      root.querySelector('#rgen')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'AI бичиж байна…';
        const s = store.get(), a = store.attStats(sel.code, sel.sid), c = collect();
        const r = await draftReport({ name: s.users[sel.sid].name, code: sel.code, present: a.present, total: a.total, scores: c.scores, note: c.note });
        store.saveReport(key(), { ...c, text: r.text, source: r.source, status: 'draft' });
        toast(r.source ? 'Claude ноорог бэлэн' : 'AI холбогдоогүй тул урьдчилсан загвар ашиглалаа', r.source ? 'ok' : '');
      });
      root.querySelector('#rtext')?.addEventListener('input', () => {
        const ap = root.querySelector('#rapprove'); if (ap) ap.disabled = !root.querySelector('#rtext').value.trim();
      });
      root.querySelector('#rtext')?.addEventListener('change', () => store.saveReport(key(), { ...collect(), status: 'draft' }));
      root.querySelector('#rapprove')?.addEventListener('click', () => {
        store.saveReport(key(), { ...collect() });
        store.approveReport(key(), sel.sid, sel.code);
        toast('Тайлан батлагдлаа. Оюутанд мэдэгдэл очлоо', 'ok');
      });
    };
    const redraw = () => {
      root.querySelector('#rlist').innerHTML = listHtml();
      root.querySelector('#rform').innerHTML = formHtml();
      bindList(); bindForm();
    };
    root.querySelector('#rcode').addEventListener('change', (e) => { sel.code = e.target.value; sel.sid = null; redraw(); });
    bindList(); bindForm();
    return store.subscribe(() => {
      // Багш бичиж байх үед (focus) form-ыг дахин зурахгүй; зөвхөн жагсаалт шинэчилнэ
      root.querySelector('#rlist').innerHTML = listHtml(); bindList();
      if (!root.querySelector('#rform').contains(document.activeElement)) { root.querySelector('#rform').innerHTML = formHtml(); bindForm(); }
    });
  },
};
