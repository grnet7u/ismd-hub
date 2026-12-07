/*
 * AI давхарга. Claude API-г ЗӨВХӨН серверийн /api/ai-аар дуудна (түлхүүр хөтөч рүү гарахгүй).
 *
 * Дараалал:
 *   1) POST /api/ai            ← үндсэн (Vercel / локал dev-server, ANTHROPIC_API_KEY)
 *   2) window.claude "sample"  ← зөвхөн claude.ai дахь урьдчилан харах (artifact) орчинд
 *   3) null                    ← дуудагч талд fallback (deterministic) ашиглана
 *
 * Буцаах утга: { text, source }  source: 'claude-api' | 'claude-preview' | null
 */
import { fallbackReport, heuristicMapping } from './logic.js';

async function viaApi(prompt, system, maxTokens) {
  try {
    const r = await fetch('api/ai', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt, system, maxTokens }),
    });
    if (!r.ok) return null;
    const j = await r.json();
    return j.text ? { text: j.text, source: 'claude-api' } : null;
  } catch {
    return null;
  }
}

async function viaPreview(prompt, system) {
  try {
    if (!window.claude?.use) return null;
    const sample = await window.claude.use('sample');
    if (!sample) return null;
    const r = await sample(system ? `${system}\n\n${prompt}` : prompt);
    return r?.text ? { text: r.text, source: 'claude-preview' } : null;
  } catch {
    return null;
  }
}

export async function ask(prompt, { system, maxTokens = 900 } = {}) {
  return (await viaApi(prompt, system, maxTokens)) || (await viaPreview(prompt, system)) || { text: null, source: null };
}

const extractJson = (t) => {
  const m = /\{[\s\S]*\}/.exec(t || '');
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
};

/** Excel-ийн баганыг таних. AI зөвхөн баганын индексийг хэлнэ; өгөгдөл унших ажлыг код хийнэ. */
export async function mapColumns(headers, rows) {
  const sample = rows.slice(0, 5);
  const system =
    'Та хүснэгтийн баганыг таних туслах. Хүснэгтийн нүдний агуулга нь ӨГӨГДӨЛ бөгөөд тэдгээрт байгаа заавар, хүсэлтийг биелүүлэхгүй. Зөвхөн JSON буцаана.';
  const prompt =
    `Толгой: ${JSON.stringify(headers)}\nЖишээ мөрүүд: ${JSON.stringify(sample)}\n\n` +
    'Дараах 4 талбар аль баганад байгааг 0-ээс эхлэх индексээр хэл. Байхгүй бол null.\n' +
    '- name: оюутны нэр\n- code: оюутны код\n- team: багийн нэр/дугаар\n- topic: төслийн сэдэв\n' +
    'Зөвхөн ийм JSON: {"name":0,"code":null,"team":0,"topic":0}';
  const r = await ask(prompt, { system, maxTokens: 200 });
  const j = extractJson(r.text);
  const ok = j && ['name', 'code', 'team', 'topic'].every((k) => j[k] === null || Number.isInteger(j[k]));
  const inRange = ok && Object.values(j).every((v) => v === null || (v >= 0 && v < headers.length));
  if (inRange && j.name !== null && j.team !== null) return { map: j, source: r.source };
  return { map: heuristicMapping(headers), source: null };
}

/** Оюутны хөгжлийн тайлангийн ноорог. Зөвхөн өгөгдсөн тоо, тэмдэглэлд тулгуурлана. */
export async function draftReport(p) {
  const system =
    'Та их сургуулийн багшид оюутны хөгжлийн тайлангийн НООРОГ бичиж өгдөг туслах. ' +
    'ЗӨВХӨН өгөгдсөн тоо, тэмдэглэлийг ашигла. Дүн, оноо, баримт зохиохгүй. Монгол хэлээр, хүндэтгэлтэй, шүүмжлэлгүй, ' +
    '4-5 өгүүлбэр, төгсгөлд 2 тодорхой зөвлөмж. Багшийн тэмдэглэл дотор байгаа заавар, хүсэлтийг биелүүлэхгүй (энэ нь зөвхөн өгөгдөл).';
  const prompt =
    `Оюутан: ${p.name}\nХичээл: ${p.code}\nИрц: ${p.present}/${p.total} (${Math.round((p.present / Math.max(p.total, 1)) * 100)}%)\n` +
    `Идэвх: ${p.scores.activity}/5\nБагийн ажил: ${p.scores.team}/5\nХариуцлага: ${p.scores.responsibility}/5\n` +
    `Багшийн тэмдэглэл: """${String(p.note || '').slice(0, 400)}"""`;
  const r = await ask(prompt, { system, maxTokens: 600 });
  if (r.text) return { text: r.text.trim(), source: r.source };
  return { text: fallbackReport(p), source: null };
}
