// Track 4 — Moodle хуанли (.ics импорт). Нууц үг, нэвтрэлт ашиглахгүй.
import * as store from '../store.js';
import { session, toast } from '../ui.js';
import { esc, icon, dueLabel } from '../util.js';
import { moodleEvents, importIcs, clearMoodle, loadMoodle, saveMoodle, moodleSync } from '../ext/t4.js';
import { t } from '../i18n.js';

function syncHtml() {
  const n = moodleEvents(session.uid, true).length;
  const cal = n ? ` · <a href="#schedule" data-cal>Хуанлид харах →</a>` : '';
  if (!session.token) return `<span class="muted">Demo горим: ${n} үйл явдал зөвхөн энэ хөтөчид хадгалагдсан. Бүртгэлээр нэвтэрвэл серверт хадгалагдана.</span>${cal}`;
  if (moodleSync.state === 'saving') return `<span class="muted">Серверт хадгалж байна…</span>${cal}`;
  if (moodleSync.state === 'error') return `<span style="color:var(--bad)">Серверт хадгалж чадсангүй: ${esc(moodleSync.error)}</span> <button class="btn sm sec" id="mretry">Дахин оролдох</button>${cal}`;
  if (moodleSync.state === 'saved') return `<span style="color:var(--ok)">✓ ${n} үйл явдал таны бүртгэлд хадгалагдсан</span>${moodleSync.savedAt ? ` <span class="muted">(${new Date(moodleSync.savedAt).toLocaleString('mn-MN', { hour12: false })})</span>` : ''}${cal}`;
  return `<span class="muted">${n} үйл явдал</span>${cal}`;
}

function listHtml() {
  const list = moodleEvents(session.uid, false);
  if (!list.length) {
    return `<div class="empty">${esc(t('moodle.empty', 'Moodle-ийн үйл явдал алга. Доорх зааврын дагуу .ics файлаа оруулна уу.'))}</div>`;
  }
  return list.map((e) => `<div class="post"><div class="row">
      <div class="sp"><b>${esc(e.title)}</b>
        <div class="small muted">${e.course ? esc(e.course) + ' · ' : ''}${esc(dueLabel(e.start))}</div></div>
      ${e.url ? `<a class="btn ghost sm" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${icon('link', 15)} ${esc(t('btn.open', 'Нээх'))}</a>` : ''}
    </div>${e.description ? `<p class="small" style="white-space:pre-line">${esc(e.description.slice(0, 280))}</p>` : ''}</div>`).join('');
}

export default {
  title: 'Moodle',
  render() {
    return `<div class="grid g2" style="grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)">
      <div class="card"><h2>${icon('clock', 18)} ${esc(t('moodle.upcoming', 'Удахгүй дуусах'))}</h2><div class="small" id="msync" style="margin:-4px 0 10px" aria-live="polite">${syncHtml()}</div><div id="mlist">${listHtml()}</div></div>
      <div class="card" style="align-self:start"><h2>${icon('upload', 18)} ${esc(t('moodle.import', '.ics файл оруулах'))}</h2>
        <ol class="small" style="padding-left:18px;line-height:1.7">
          <li>Moodle → <b>Calendar</b> → <b>Import or export calendars</b> → <b>Export calendar</b></li>
          <li>"All events", "Recent and next 60 days" сонгоод <b>Export</b> → .ics татагдана</li>
          <li>Тэр файлаа энд сонгоно</li>
        </ol>
        <input type="file" id="mfile" accept=".ics,text/calendar" aria-label=".ics файл сонгох"/>
        <div id="mres" style="margin-top:10px" aria-live="polite"></div>
        <button class="btn sec sm" id="mclear" style="margin-top:10px">${esc(t('moodle.clear', 'Миний Moodle өгөгдлийг устгах'))}</button>
        <div class="note info" style="margin-top:12px">${esc(t('moodle.privacy', 'Бид Moodle-ийн нууц үг асуухгүй, нэвтрэхгүй. Файлыг таны хөтөч уншаад, гарсан үйл явдлуудыг (нэр, огноо, тайлбар, холбоос) зөвхөн таны бүртгэлд хадгална. Хичээлийн хуваарь → Сар/7 хоног хэсэгт харагдана.'))}</div>
      </div></div>`;
  },
  mount(root, again) {
    if (!again) { const onLang = () => { root.innerHTML = this.render(); this.mount(root, true); }; window.addEventListener('langchange', onLang); this._offLang = () => window.removeEventListener('langchange', onLang); }
    const out = root.querySelector('#mres');
    root.querySelector('#mfile').addEventListener('change', async (e) => {
      const f = e.target.files[0]; e.target.value = '';
      if (!f) return;
      if (f.size > 2 * 1024 * 1024) { out.innerHTML = '<div class="note">Файл хэт том байна (2MB-аас их).</div>'; return; }
      let text = '';
      try { text = await f.text(); } catch { out.innerHTML = '<div class="note">Файлыг уншиж чадсангүй.</div>'; return; }
      const r = importIcs(session.uid, text);
      const errs = r.errors.length ? `<div class="small muted" style="margin-top:6px">${r.errors.slice(0, 5).map(esc).join('<br>')}${r.errors.length > 5 ? '<br>…' : ''}</div>` : '';
      if (!r.added && !r.updated) { out.innerHTML = `<div class="note">Үйл явдал уншигдсангүй.${errs}</div>`; return; }
      out.innerHTML = `<div class="note info">${r.added} шинэ, ${r.updated} шинэчлэгдсэн (нийт ${r.total}). <a href="#schedule" data-cal>Хуанлид харах →</a>${errs}</div>`;
      toast('Moodle хуанли орлоо', 'ok');
      refreshSync(); setTimeout(refreshSync, 1500);
    });
    root.querySelector('#mclear').addEventListener('click', () => { if (!confirm('Moodle-ийн бүх үйл явдлыг устгах уу?')) return; clearMoodle(session.uid); out.innerHTML = ''; toast('Устгагдлаа'); refreshSync(); });
    const refreshSync = () => { const el = root.querySelector('#msync'); if (el) el.innerHTML = syncHtml(); };
    root.addEventListener('click', async (e) => {
      if (e.target.closest('[data-cal]')) { try { sessionStorage.setItem('ismd.cal', 'month'); } catch {} }
      if (e.target.closest('#mretry')) { await saveMoodle(session.uid); refreshSync(); }
    });
    loadMoodle(session.uid).then(refreshSync);
    this._unsub?.();
    this._unsub = store.subscribe(() => { const l = root.querySelector('#mlist'); if (l) l.innerHTML = listHtml(); refreshSync(); });
    return () => { this._unsub?.(); this._unsub = null; this._offLang?.(); };
  },
};
