/* Хичээл хэсэгт: "Хичээлийн материал" (лекцийн PDF) + AI quiz (материалаас). /api/materials ашиглана. */
import { esc } from '../util.js';
import { toast } from '../ui.js';

async function api(body) {
  const r = await fetch('/api/materials', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Алдаа (${r.status})`);
  return j;
}

export async function mountMaterials(box) {
  box.innerHTML = '<div class="card"><h2>📂 Хичээлийн материал</h2><div class="muted small">Ачаалж байна…</div></div>';
  let data;
  try { data = await api({ action: 'list' }); } catch { data = { courses: [] }; }
  if (!data.courses.length) {
    box.innerHTML = '<div class="card"><h2>📂 Хичээлийн материал</h2><div class="empty">Материал байршуулаагүй байна.</div></div>';
    return;
  }
  box.innerHTML = data.courses.map((c) => `
  <div class="card" data-course="${esc(c.course)}" style="margin-top:16px">
    <h2>📂 Хичээлийн материал · ${esc(c.course)} <span class="sub">${esc(c.title)} · ${c.lectures.length} лекц</span></h2>
    <div class="grid g2" style="gap:8px">${c.lectures.map((l) => `
      <label class="li" style="cursor:pointer;border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin:0">
        <input type="checkbox" value="${l.n}" style="width:auto">
        <span style="font-size:22px">📄</span>
        <div class="sp"><b>${esc(l.title)}</b><div class="small muted">${l.pages} хуудас</div></div>
        <a class="btn sm sec" href="${esc(l.file)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Нээх</a>
      </label>`).join('')}</div>
    <div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap">
      <span class="small muted">Сонгосон лекцүүдээс (сонгохгүй бол бүгдээс):</span><span class="sp"></span>
      <select class="qn" style="width:auto"><option value="5">5 асуулт</option><option value="10">10 асуулт</option></select>
      <button class="btn qgo">🧠 AI-аар quiz бэлдэх</button>
    </div>
    <div class="small muted" style="margin-top:8px">💡 Cosmo (баруун доод булан)-оос "SWM231-ийн лекц 3-аас шалгалтын quiz бэлдээд асуугаач" гэж дуугаар асууж болно.</div>
    <div class="qout" style="margin-top:14px"></div>
  </div>`).join('');

  box.querySelectorAll('[data-course]').forEach((card) => {
    card.querySelector('.qgo').onclick = async () => {
      const out = card.querySelector('.qout');
      const lectures = [...card.querySelectorAll('input[type=checkbox]:checked')].map((i) => +i.value);
      const btn = card.querySelector('.qgo');
      btn.disabled = true;
      out.innerHTML = '<div class="note info">AI лекцийн материалыг уншиж quiz бэлдэж байна… (10–30 сек)</div>';
      try {
        const r = await api({ action: 'quiz', course: card.dataset.course, lectures, count: +card.querySelector('.qn').value });
        renderQuiz(out, r.quiz, r.used);
      } catch (e) { out.innerHTML = ''; toast(e.message, 'bad'); }
      btn.disabled = false;
    };
  });
}

function renderQuiz(out, quiz, used) {
  const L = 'ABCD';
  out.innerHTML = `<div class="small muted" style="margin-bottom:8px">Эх сурвалж: ${esc(used.join(', '))}</div>` + quiz.map((x, i) => `
    <div class="card" style="margin:10px 0;padding:14px" data-q="${i}">
      <b>${i + 1}. ${esc(x.q)}</b> <span class="chip gray">${esc(x.lecture || '')}</span>
      <div style="display:grid;gap:6px;margin-top:10px">${x.options.map((o, k) => `<button class="btn sec" data-a="${k}" style="justify-content:flex-start;text-align:left">${L[k]}. ${esc(o)}</button>`).join('')}</div>
      <div class="qwhy small" style="margin-top:8px"></div>
    </div>`).join('') + '<div class="qscore note info" style="display:none"></div>';
  let done = 0, ok = 0;
  out.querySelectorAll('[data-q]').forEach((card) => {
    const x = quiz[+card.dataset.q];
    card.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => {
      if (card.dataset.done) return;
      card.dataset.done = '1';
      const k = +b.dataset.a;
      card.querySelectorAll('[data-a]').forEach((bb) => {
        const j = +bb.dataset.a;
        if (j === x.answer) { bb.style.background = 'var(--ok-soft)'; bb.style.borderColor = 'var(--ok)'; }
        else if (j === k) { bb.style.background = 'var(--bad-soft)'; bb.style.borderColor = 'var(--bad)'; }
      });
      done++;
      if (k === x.answer) ok++;
      card.querySelector('.qwhy').innerHTML = `${k === x.answer ? '✅ Зөв!' : `❌ Буруу. Зөв хариулт: ${L[x.answer]}`} ${esc(x.why || '')}`;
      if (done === quiz.length) { const s = out.querySelector('.qscore'); s.style.display = 'block'; s.textContent = `Дүн: ${ok}/${quiz.length} (${Math.round((ok / quiz.length) * 100)}%)`; }
    }));
  });
}
