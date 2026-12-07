import * as store from '../store.js';
import { SCHED, parseScheduleRows, saveImportedSchedule, resetSchedule } from '../data.js';
import { session, toast } from '../ui.js';
import { esc, icon } from '../util.js';
import { knownRooms } from '../logic.js';
import { t, getLang, setLang, LANGS } from '../i18n.js';
import { scheduleReport } from '../t4-logic.js';
import { getTheme, setTheme } from '../theme.js';

const langCard = () => `<section class="card"><h2>${icon('settings', 18)} ${esc(t('settings.lang', 'Хэл'))}</h2>
  <div class="seg" role="group" aria-label="${esc(t('settings.lang', 'Хэл'))}">${Object.entries(LANGS).map(([k, v]) => `<button data-lang="${k}" class="${k === getLang() ? 'on' : ''}" aria-pressed="${k === getLang()}">${esc(v)}</button>`).join('')}</div>
  <div class="small muted" style="margin-top:8px">${esc(t('settings.lang.note', 'Орчуулсан хэсэг: тохиргоо, Moodle хуудас, ерөнхий товчнууд (навигац нь app.js t()-г ашигласны дараа). Бусад хуудас одоогоор Монголоор.'))}</div></section>`;

function themeCard() {
  const modes = [['system', 'Системийн'], ['light', 'Цайвар'], ['dark', 'Харанхуй горим']];
  return `<section class="card">
    <h2><label for="theme-select">${esc(t('theme.label', 'Харагдац'))}</label></h2>
    <select id="theme-select">${modes.map(([value, label]) =>
      `<option value="${value}" ${value === getTheme() ? 'selected' : ''}>${esc(t('theme.' + value, label))}</option>`
    ).join('')}</select>
  </section>`;
}

function bindLang(root) {
  root.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => {
    if (setLang(b.dataset.lang)) toast(b.dataset.lang === 'en' ? 'Language: English' : 'Хэл: Монгол', 'ok');
  }));
}

export default {
  title: 'Тохиргоо',
  render() {
    if (session.role !== 'admin') return `<div class="grid g2" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))">${themeCard()}${langCard()}</div>`;
    const codes = new Set(SCHED.map((o) => o.code)).size;
    return `<div class="grid g2" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))">
      ${themeCard()}
      <section class="card"><h2>${icon('upload', 18)} Хуваарь импортлох (Excel)</h2>
        <div class="row wrap" style="margin-bottom:10px"><span class="chip">${SCHED.length} хичээл</span><span class="chip">${codes} курс</span><span class="chip">${knownRooms(SCHED).length} өрөө</span></div>
        <label class="f">infosys-ээс гаргасан хуваарийн .xlsx</label>
        <input type="file" id="sfile" accept=".xlsx,.xls"/>
        <div class="small muted" style="margin-top:8px">Файл хөтөч дотор уншигдана, сервер рүү илгээгдэхгүй. Семестр бүрийн эхэнд нэг удаа. Багшийн нэрийг хадгалахгүй.</div>
        <div id="sres" style="margin-top:10px"></div>
        <button class="btn sec sm" id="sreset" style="margin-top:10px">Анхдагч хуваарь руу буцах</button>
      </section>
      ${langCard()}
      <section class="card"><h2>Demo өгөгдөл</h2>
        <p class="muted">Нийтлэл, чат, ирц, тайлан бүгдийг эхний байдалд оруулна.</p>
        <button class="btn danger" id="sdemo">Demo өгөгдлийг шинэчлэх</button>
      </section></div>`;
  },
  mount(root, again) {
    const onLang = () => { root.innerHTML = this.render(); this.mount(root, true); };
    bindLang(root);
    const onTheme = () => { root.querySelector('#theme-select').value = getTheme(); };
    const themeSelect = root.querySelector('#theme-select');
    themeSelect.addEventListener('change', () => setTheme(themeSelect.value));
    if (!again) {
      window.addEventListener('langchange', onLang);
      window.addEventListener('themechange', onTheme);
    }
    const off = () => {
      window.removeEventListener('langchange', onLang);
      window.removeEventListener('themechange', onTheme);
    };
    if (session.role !== 'admin') return off;
    root.querySelector('#sfile').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const out = root.querySelector('#sres');
      try {
        const wb = window.XLSX.read(await f.arrayBuffer(), { type: 'array' });
        const rows = window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: null, raw: false });
        const list = parseScheduleRows(rows);
        saveImportedSchedule(list);
        store.reset(list);
        const rep = scheduleReport(list);
        out.innerHTML = `<div class="note info">${rep.total} хичээл уншигдлаа. Хуудсыг шинэчилж харна уу.<div class="small" style="margin-top:6px">Тайлан: өрөө танигдаагүй <b>${rep.unknownRoom}</b> · online ${rep.online} · давхардсан мөр ${rep.duplicates}</div></div>`;
        toast('Хуваарь шинэчлэгдлээ', 'ok');
      } catch (err) { out.innerHTML = `<div class="note">Алдаа: ${esc(err.message)}</div>`; }
      e.target.value = '';
    });
    root.querySelector('#sreset').addEventListener('click', () => { resetSchedule(); toast('Анхдагч хуваарь сэргээгдлээ. Хуудсыг дахин ачаална уу'); });
    root.querySelector('#sdemo').addEventListener('click', () => { store.reset(SCHED); toast('Demo өгөгдөл шинэчлэгдлээ', 'ok'); });
    return off;
  },
};
