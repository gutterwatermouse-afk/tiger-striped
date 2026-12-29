// Reading a roof from a photograph.
//
// The office photographs a roof; this route hands the picture to a vision model and
// gets the roof's outline back as points, plus a pitch guess and the roof type. The
// model never sets the scale — a photograph has no ruler in it — so the person still
// taps one length they know and the app does the arithmetic. The key stays here and
// never reaches the phone.
//
// The same route answers whichever key the site holds: Z.ai (GLM vision), OpenRouter,
// or a Google AI Studio key. Nothing is stored; the picture goes straight through.

import { keylessVision, aiLimited, aiRateLimit, aiCaller } from './reno-ai.js';

const DEFAULT_ZAI_BASE = 'https://api.z.ai/api/paas/v4';
const DEFAULT_ZAI_MODEL = 'glm-4.5v';
const DEFAULT_OPENROUTER_BASE = 'https://openrouter.ai/api/v1';
const DEFAULT_OPENROUTER_MODEL = 'google/gemini-2.5-flash';
const DEFAULT_GOOGLE_MODEL = 'gemini-2.5-flash';
const MAX_IMAGE = 3_500_000;

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const clamp01 = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.round(Math.min(1, Math.max(0, n)) * 100000) / 100000;
};

const clean = (value, limit) =>
  String(value == null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limit);

// The shape is fixed so a stray sentence from the model cannot leak into the screen.
const PROMPT = `You are looking at a photograph of the outside of a house or building in Alberta, Canada, so that a roofer can measure the roof.
Return one JSON object and nothing else, in exactly this shape:
{"roof":true,"corners":[[x,y],...],"pitch":6,"type":"gable","planes":2,"confidence":0.0,"notes":"a few words"}
Rules:
- corners are the outer edge of the roof as seen in the picture, normalised to the picture: x and y are numbers from 0 (left/top) to 1 (right/bottom). Give 4 to 14 points, ordered clockwise, starting at the top-left corner, with no repeats. Include attached garages and connected sections that are roofed. Do not include a chimney, a tree, or the ground.
- Follow the edge you can actually see, never a guessed or hidden shape. If part of the roof is cut off by the frame, close the outline along the frame edge where the roof leaves the picture.
- pitch is the slope you would guess from the picture, in inches of rise per 12 inches of run, an integer from 2 to 12. When the picture gives no clue, use 6.
- type is exactly one of: gable, hip, flat, shed, mansard, mixed.
- planes is how many roof faces you can count, an integer from 1 to 8.
- confidence is your own 0 to 1 confidence that the outline follows the real roof edge.
- notes is at most twelve words of plain English about anything the person should check by eye.
- If the picture is not of a building or the roof cannot be seen at all, return {"roof":false,"notes":"why"} and nothing else.
- No markdown, no code fences, no commentary.`;

// On-roof snapshot: the person is standing on the roof and takes one picture.
// The model uses things of known size on the roof (shingle courses, tabs, ridge cap,
// vents, drip edge) as rulers, traces the roof edge and gives the size in feet.
const ONROOF_PROMPT = `You are looking at a photograph taken by a roofer standing ON a roof in Alberta, Canada. Measure the roof from this one picture.\nReturn one JSON object and nothing else, in exactly this shape:\n{"roof":true,"corners":[[x,y],...],"pitch":6,"type":"gable","planes":3,"ftPerWidth":24,"lengthFt":30,"widthFt":16,"footprintSqFt":900,"overagePct":10,"confidence":0.0,"notes":"a few words"}\nRules:\n- corners are the visible roof edge (eave, rake, valley, ridge, wall step) of the roof face(s) in the picture, normalised: x and y are 0 (left/top) to 1 (right/bottom). Give 4 to 16 points clockwise, no repeats. If the roof runs out of the frame, close the outline along the frame edge.\n- Use the roof materials as rulers to find the real size: a laminated (architectural) shingle course shows about 5.6 inches, a 3-tab course about 5 inches, one tab is 12 inches wide, a ridge cap piece is about 12 inches long, a drip edge lip is about 2 to 4 inches, a pipe boot is 1.5 to 3 inches across. Count courses or tabs between two points and multiply.\n- ftPerWidth is the real number of feet covered by the full width of the picture at the roof surface (for example 24). It must be a number from 3 to 200.\n- lengthFt and widthFt are the longest and widest real roof dimensions you can see, in feet.\n- footprintSqFt is the estimated flat (top view) area of the roof covered by the outline, in square feet.\n- overagePct is 10 unless the roof is simple and easy to read, then 8 or 9. It must be 8, 9 or 10.\n- pitch is the slope in inches of rise per 12 inches of run, an integer 2 to 12; use 6 when unsure.\n- type is exactly one of: gable, hip, flat, shed, mansard, mixed.\n- planes is how many roof faces you can see, 1 to 8.\n- confidence is your own 0 to 1 confidence in the size.\n- notes is at most twelve plain words about what the person should check.\n- If the picture does not show a roof, return {"roof":false,"notes":"why"} and nothing else.\n- No markdown, no code fences, no commentary.`;

const parseJson = (text) => {
  if (typeof text !== 'string') return null;
  const stripped = text.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(stripped);
  } catch (err) {
    const start = stripped.indexOf('{');
    const end = stripped.lastIndexOf('}');
    if (start === -1 || end <= start) return null;
    try {
      return JSON.parse(stripped.slice(start, end + 1));
    } catch (e) {
      return null;
    }
  }
};

const picturePart = (image) => {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,/i.exec(image);
  return {
    mime: match ? match[1] : 'image/jpeg',
    base64: image.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, ''),
  };
};

// One call shape for the OpenAI-compatible providers.
const askOpenAiShaped = async ({ base, key, model, image, prompt = PROMPT, extraHeaders = {} }) => {
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}`, ...extraHeaders },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 900,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: image } },
          ],
        },
      ],
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    return { ok: false, status: res.status, detail: detail.slice(0, 240) };
  }
  const data = await res.json().catch(() => null);
  const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  return { ok: true, text: typeof text === 'string' ? text : '', model };
};

const askGoogle = async ({ key, model, image, prompt = PROMPT }) => {
  const { mime, base64 } = picturePart(image);
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        generationConfig: { temperature: 0, maxOutputTokens: 900, responseMimeType: 'application/json' },
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: base64 } }],
          },
        ],
      }),
    }
  );
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    return { ok: false, status: res.status, detail: detail.slice(0, 240) };
  }
  const data = await res.json().catch(() => null);
  const candidate = data && data.candidates && data.candidates[0];
  const parts = (candidate && candidate.content && candidate.content.parts) || [];
  const text = parts.map((p) => (p && typeof p.text === 'string' ? p.text : '')).join('');
  return { ok: true, text, model };
};

export async function handleMeasureAi({ request, env, auth }) {
  if ((request.method || 'GET') !== 'POST') return json(405, { ok: false, error: 'Use POST.' });
  const who = await aiCaller(request, auth);
  if (!who) return json(401, { ok: false, error: 'Sign in to measure a roof.' });
  if (!['admin', 'sales'].includes(String(who.role || '').toLowerCase())) {
    return json(403, { ok: false, error: 'Only the office can measure a roof from a photo.' });
  }
  const gate = aiRateLimit(`measure:${String(who.email || '').toLowerCase()}`, 30, 10 * 60_000);
  if (!gate.ok) return aiLimited(gate.retryAfter);

  const e = env || {};
  const zaiKey = e.ZAI_API_KEY || e.Z_AI_API_KEY || e.ZAI_KEY || e.ZHIPU_API_KEY;
  const openrouterKey = e.OPENROUTER_API_KEY;
  const googleKey = e.GOOGLE_API_KEY || e.GEMINI_API_KEY;
  const companyKey = Boolean(zaiKey || openrouterKey || googleKey || e.RENO_API_KEY || e.INFRON_API_KEY || e.NEARAI_API_KEY || e.RENO_GEMMA_API_KEY || e.GEMMA_API_KEY);

  const origin = request.headers.get('origin');
  const allowedOrigin = e.APP_ORIGIN || '';
  if (origin && allowedOrigin && origin !== allowedOrigin) {
    return json(403, { ok: false, error: 'That origin is not allowed to measure roofs.' });
  }

  let payload = null;
  try {
    payload = await request.json();
  } catch (err) {
    return json(400, { ok: false, error: 'That was not readable.' });
  }
  const image = String((payload && payload.image) || '');
  if (!image.startsWith('data:image/')) return json(400, { ok: false, error: 'Send the photograph of the roof.' });
  if (image.length > MAX_IMAGE) return json(413, { ok: false, error: 'That picture is too large.' });

  const onRoof = String(payload.mode || '').toLowerCase() === 'onroof';
  const prompt = onRoof ? ONROOF_PROMPT : PROMPT;
  const askVision = async () => {
    const free = await keylessVision({ prompt, image, maxTokens: 900, temperature: 0, timeout: 30000 }).catch(() => null);
    return free && free.content ? { ok: true, text: free.content, model: free.model, label: free.label || free.model, provider: free.provider || '', keyless: true } : null;
  };
  let answer = null;
  try {
    if (zaiKey) {
      const model = e.ZAI_MODEL_VISION || DEFAULT_ZAI_MODEL;
      answer = await askOpenAiShaped({ base: e.ZAI_API_BASE || DEFAULT_ZAI_BASE, key: zaiKey, model, image, prompt });
      if (!answer.ok && (answer.status === 400 || answer.status === 404) && model !== 'glm-4v-plus') {
        answer = await askOpenAiShaped({ base: e.ZAI_API_BASE || DEFAULT_ZAI_BASE, key: zaiKey, model: 'glm-4v-plus', image, prompt });
      }
    } else if (openrouterKey) {
      answer = await askOpenAiShaped({
        base: e.OPENROUTER_BASE || DEFAULT_OPENROUTER_BASE,
        key: openrouterKey,
        model: e.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL,
        image,
        prompt,
        extraHeaders: { 'x-title': 'Tiger Striped roof measure' },
      });
    } else if (googleKey) {
      answer = await askGoogle({ key: googleKey, model: e.GOOGLE_VISION_MODEL || DEFAULT_GOOGLE_MODEL, image, prompt });
    }
  } catch (err) {
    answer = null;
  }
  /* With no company AI key, the free public vision models read the picture.
     When a company AI key is set, never fall back to a free public provider. */
  if ((!answer || !answer.ok) && !companyKey) {
    const free = await askVision();
    if (free && free.text) answer = free;
  }

  if (!answer || !answer.ok) {
    return json(502, {
      ok: false,
      error: answer ? 'upstream' : 'unreachable',
      status: answer && answer.status,
      detail: answer && answer.detail,
      message: 'The roof reader is busy right now. Try the photo again, or trace the corners by hand \u2014 the measurement is the same.',
    });
  }

  const parsed = parseJson(answer.text);
  if (!parsed || typeof parsed !== 'object') {
    return json(502, { ok: false, error: 'unreadable', message: 'The roof came back unreadable. Try a straighter, closer shot.' });
  }
  if (parsed.roof === false) {
    return json(422, {
      ok: false,
      error: 'no-roof',
      message: clean(parsed.notes, 160) || 'That picture does not show a roof. Use a shot of the roof itself.',
    });
  }

  const corners = [];
  if (Array.isArray(parsed.corners)) {
    for (const point of parsed.corners.slice(0, 20)) {
      const pair = Array.isArray(point) ? point : [point && point.x, point && point.y];
      const x = clamp01(pair[0]);
      const y = clamp01(pair[1]);
      if (x === null || y === null) continue;
      const last = corners[corners.length - 1];
      if (last && last[0] === x && last[1] === y) continue;
      corners.push([x, y]);
    }
  }
  if (corners.length < 3) {
    return json(422, {
      ok: false,
      error: 'no-outline',
      message: 'The roof edge could not be followed in that picture. A straight-down shot from above works best.',
    });
  }

  const pitch = Math.max(2, Math.min(12, Math.round(Number(parsed.pitch) || 6)));
  const types = ['gable', 'hip', 'flat', 'shed', 'mansard', 'mixed'];
  const type = types.includes(String(parsed.type || '').toLowerCase()) ? String(parsed.type).toLowerCase() : 'gable';
  const confidence = Math.max(0, Math.min(1, Number(parsed.confidence) || 0));
  const numField = (value, min, max) => {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return null;
    if (n < min || n > max) return null;
    return Math.round(n * 10) / 10;
  };
  const overageRaw = Number(parsed.overagePct);
  const overagePct = Number.isFinite(overageRaw) ? Math.max(8, Math.min(10, Math.round(overageRaw))) : 10;

  return json(200, {
    ok: true,
    mode: onRoof ? 'onroof' : 'top',
    corners,
    pitch,
    type,
    planes: Math.max(1, Math.min(8, Math.round(Number(parsed.planes) || 1))),
    ftPerWidth: onRoof ? numField(parsed.ftPerWidth, 3, 200) : null,
    lengthFt: onRoof ? numField(parsed.lengthFt, 3, 400) : null,
    widthFt: onRoof ? numField(parsed.widthFt, 3, 400) : null,
    footprintSqFt: onRoof ? numField(parsed.footprintSqFt, 20, 60000) : null,
    overagePct: onRoof ? overagePct : null,
    confidence: Math.round(confidence * 100) / 100,
    notes: clean(parsed.notes, 140),
    model: answer.model,
    label: answer.label || answer.model,
    provider: answer.provider || '',
    keyless: Boolean(answer.keyless),
    at: new Date().toISOString(),
  });
}
