/*
 * POST /api/ai   { prompt: string, system?: string, maxTokens?: number }
 * → { text: string }
 *
 * Claude API-г серверээс дуудна. API түлхүүр хөтөч рүү хэзээ ч гарахгүй.
 * Vercel дээр: Project Settings → Environment Variables → ANTHROPIC_API_KEY
 * Локал дээр: .env файл (.env.example-ийг хуулна)
 */
const hits = new Map(); // IP → [timestamps]  (хялбар хязгаарлалт, serverless-д instance бүрт тусдаа)

function limited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > 20;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ error: 'ANTHROPIC_API_KEY тохируулаагүй' });

  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'x').toString().split(',')[0].trim();
  if (limited(ip)) return res.status(429).json({ error: 'Хэт олон хүсэлт' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const { prompt, system } = body;
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 12_000) {
    return res.status(400).json({ error: 'prompt буруу' });
  }
  const maxTokens = Math.min(Math.max(Number(body.maxTokens) || 900, 50), 1500);

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
        max_tokens: maxTokens,
        system: typeof system === 'string' ? system.slice(0, 4000) : undefined,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!r.ok) {
      const t = await r.text();
      console.error('Anthropic API', r.status, t.slice(0, 300));
      return res.status(502).json({ error: 'AI үйлчилгээ алдаа өглөө', status: r.status });
    }
    const j = await r.json();
    const text = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
    return res.status(200).json({ text });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'AI үйлчилгээнд холбогдож чадсангүй' });
  }
};
