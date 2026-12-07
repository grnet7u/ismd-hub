/*
 * POST /api/tts   { text } → audio/mpeg
 * Cosmo туслахын дуу (ElevenLabs Text to Speech).
 * ELEVENLABS_VOICE_ID өгөөгүй эсвэл төлбөртэй багц шаардвал (402/404) үнэгүй premade дуу хоолой руу шилжинэ.
 */
const FALLBACK_VOICE = 'JBFqnCBsd6RMkjVDRZzb';

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return res.status(503).json({ error: 'ELEVENLABS_API_KEY тохируулаагүй' });
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const text = typeof b.text === 'string' ? b.text.trim().slice(0, 1200) : '';
  if (!text) return res.status(400).json({ error: 'Хоосон текст' });

  const voices = [process.env.ELEVENLABS_VOICE_ID || 'SAz9YHcvj6GT2YYXdXww', FALLBACK_VOICE];
  try {
    for (const voice of voices) {
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_64`, {
        method: 'POST',
        headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
        body: JSON.stringify({ text, model_id: process.env.ELEVENLABS_TTS_MODEL || 'eleven_v4_turbo' }),
        signal: AbortSignal.timeout(30_000),
      });
      if (r.ok) {
        const audio = Buffer.from(await r.arrayBuffer());
        res.statusCode = 200;
        res.setHeader('content-type', 'audio/mpeg');
        res.setHeader('cache-control', 'no-store');
        return res.end(audio);
      }
      console.error('ElevenLabs TTS', voice, r.status, (await r.text().catch(() => '')).slice(0, 200));
      if (r.status !== 402 && r.status !== 404) break;
    }
    return res.status(502).json({ error: 'Дуу үүсгэж чадсангүй' });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'ElevenLabs-д холбогдож чадсангүй' });
  }
};
