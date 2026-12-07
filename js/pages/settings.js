import * as store from '../store.js';
import { SCHED, parseScheduleRows, saveImportedSchedule, resetSchedule } from '../data.js';
import { session, toast } from '../ui.js';
import { esc, icon } from '../util.js';
import { knownRooms } from '../logic.js';

export default {
  title: 'Тохиргоо (админ)',
  render() {
    if (session.role !== 'admin') return '<div class="card empty">Зөвхөн админ</div>';
    const codes = new Set(SCHED.map((o) => o.code)).size;
    return `<div class="grid g2" style="grid-template-columns:repeat(auto-fit,minmax(340px,1fr))">
      <section class="card"><h2>${icon('upload', 18)} Хуваарь импортлох (Excel)</h2>
        <div class="row wrap" style="margin-bottom:10px"><span class="chip">${SCHED.length} хичээл</span><span class="chip">${codes} курс</span><span class="chip">${knownRooms(SCHED).length} өрөө</span></div>
        <label class="f">infosys-ээс гаргасан хуваарийн .xlsx</label>
        <input type="file" id="sfile" accept=".xlsx,.xls"/>
        <div class="small muted" style="margin-top:8px">Файл хөтөч дотор уншигдана, сервер рүү илгээгдэхгүй. Семестр бүрийн эхэнд нэг удаа. Багшийн нэрийг хадгалахгүй.</div>
        <div id="sres" style="margin-top:10px"></div>
        <button class="btn sec sm" id="sreset" style="margin-top:10px">Анхдагч хуваарь руу буцах</button>
      </section>
      <section class="card"><h2>Demo өгөгдөл</h2>
        <p class="muted">Нийтлэл, чат, ирц, тайлан бүгдийг эхний байдалд оруулна.</p>
        <button class="btn danger" id="sdemo">Demo өгөгдлийг шинэчлэх</button>
      </section></div>`;
  },
  mount(root) {
    if (session.role !== 'admin') return null;
    root.querySelector('#sfile').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const out = root.querySelector('#sres');
      try {
        const wb = window.XLSX.read(await f.arrayBuffer(), { type: 'array' });
        const rows = window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: null, raw: false });
        const list = parseScheduleRows(rows);
        saveImportedSchedule(list);
        store.reset(list);
        out.innerHTML = `<div class="note info">${list.length} хичээл уншигдлаа. Хуудсыг шинэчилж харна уу.</div>`;
        toast('Хуваарь шинэчлэгдлээ', 'ok');
      } catch (err) { out.innerHTML = `<div class="note">Алдаа: ${esc(err.message)}</div>`; }
    });
    root.querySelector('#sreset').addEventListener('click', () => { resetSchedule(); toast('Анхдагч хуваарь сэргээгдлээ. Хуудсыг дахин ачаална уу'); });
    root.querySelector('#sdemo').addEventListener('click', () => { store.reset(SCHED); toast('Demo өгөгдөл шинэчлэгдлээ', 'ok'); });
  },
};
