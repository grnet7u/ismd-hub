/*
 * POST /api/stt   { audio: base64, type: "audio/webm" } → { text }
 * Cosmo туслахын ярианаас текст (ElevenLabs Speech to Text, монгол хэл).
 * Түлхүүр: ELEVENLABS_API_KEY (.env / Vercel env). Хөтөч рүү хэзээ ч гарахгүй.
 */
const MAX_BYTES = 3_000_000;

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return res.status(503).json({ error: 'ELEVENLABS_API_KEY тохируулаагүй' });
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const buf = typeof b.audio === 'string' ? Buffer.from(b.audio, 'base64') : null;
  if (!buf || !buf.length) return res.status(400).json({ error: 'Бичлэг хоосон байна' });
  if (buf.length > MAX_BYTES) return res.status(413).json({ error: 'Бичлэг хэт урт байна' });
  const type = typeof b.type === 'string' && /^audio\/[a-z0-9.+-]+/i.test(b.type) ? b.type.split(';')[0] : 'audio/webm';
  const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : type.includes('wav') ? 'wav' : type.includes('mpeg') ? 'mp3' : 'webm';

  const form = new FormData();
  form.append('file', new Blob([buf], { type }), `speech.${ext}`);
  form.append('model_id', process.env.ELEVENLABS_STT_MODEL || 'scribe_v2');
  form.append('language_code', 'mn');
  form.append('tag_audio_events', 'false');
  try {
    const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
      method: 'POST',
      headers: { 'xi-api-key': key },
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error('ElevenLabs STT', r.status, JSON.stringify(j).slice(0, 300));
      return res.status(502).json({ error: 'Яриаг текст болгож чадсангүй' });
    }
    const text = String(j.text || '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim();
    return res.status(200).json({ text });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'ElevenLabs-д холбогдож чадсангүй' });
  }
};
