// Reading a receipt.
//
// A partner photographs a paper receipt in the app; this route hands the picture
// to a vision model and gets the figures back as JSON. The key stays here, on the
// server, and never reaches the phone. It is the same key Reno uses, so switching
// Reno's brain on switches receipt reading on too.

import { keylessVision, aiLimited, aiRateLimit, aiCaller } from './reno-ai.js';

const DEFAULT_BASE = 'https://api.z.ai/api/paas/v4';
const DEFAULT_VISION_MODEL = 'glm-4.5v';
const MAX_IMAGE = 3_500_000;

const CATEGORIES = [
  'Materials',
  'Fuel',
  'Vehicles',
  'Tools',
  'Office',
  'Software',
  'Licences',
  'Travel',
  'Insurance',
  'Rent & yard',
  'Other',
];

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const num = (value) => {
  const n = Number(String(value == null ? '' : value).replace(/[^0-9.\-]/g, ''));
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.max(0, n) * 100) / 100;
};

const clean = (value, limit) =>
  String(value == null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limit);

const isoDate = (value) => {
  const text = clean(value, 20);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const m = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (m) {
    const year = m[3].length === 2 ? `20${m[3]}` : m[3];
    const month = m[1].padStart(2, '0');
    const day = m[2].padStart(2, '0');
    const test = `${year}-${month}-${day}`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(test)) return test;
  }
  return '';
};

const PROMPT = `You are reading a photograph of a paper purchase receipt for a Canadian construction company in Alberta.
Return one JSON object and nothing else, in exactly this shape:
{"vendor":"the store name","date":"YYYY-MM-DD","subtotal":0.00,"gst":0.00,"total":0.00,"category":"one of the categories","summary":"a few words for what was bought","lines":[{"label":"item","amount":0.00}]}

Rules:
- Read the printed figures, never guess. If a figure is not visible, use 0.
- subtotal is the amount before tax. gst is the 5% Alberta tax line (it may be called GST, HST or Tax). total is the amount paid.
- If only a total is printed, put the total in "total" and 0 in subtotal and gst.
- date is the date printed on the slip, in YYYY-MM-DD. If it is not readable, use "".
- category must be exactly one of: ${CATEGORIES.join(', ')}. Building supplies and lumber are Materials; gas and diesel are Fuel; a tool is Tools; paper, stamps and small office goods are Office.
- summary is at most twelve words, plain English, no prices.
- lines lists at most eight of the most expensive items with their line amounts, no tax.
- Canadian spelling. No commentary, no markdown, no code fences.`;

export async function handleReceiptAi({ request, env, auth }) {
  if ((request.method || 'GET') !== 'POST') return json(405, { ok: false, error: 'Use POST.' });
  const who = await aiCaller(request, auth);
  if (!who) return json(401, { ok: false, error: 'Sign in to read a receipt.' });
  if (!['admin', 'sales', 'contractor'].includes(String(who.role || '').toLowerCase())) {
    return json(403, { ok: false, error: 'Only the office and partners can read a receipt.' });
  }
  const gate = aiRateLimit(`receipt:${String(who.email || '').toLowerCase()}`, 40, 10 * 60_000);
  if (!gate.ok) return aiLimited(gate.retryAfter);

  const key = env && (env.ZAI_API_KEY || env.Z_AI_API_KEY || env.ZAI_KEY || env.ZHIPU_API_KEY);
  const companyKey = Boolean(env && (key || env.RENO_API_KEY || env.INFRON_API_KEY || env.NEARAI_API_KEY || env.RENO_GEMMA_API_KEY || env.GEMMA_API_KEY || env.OPENROUTER_API_KEY || env.GOOGLE_API_KEY || env.GEMINI_API_KEY));

  const origin = request.headers.get('origin');
  const allowedOrigin = (env && env.APP_ORIGIN) || '';
  if (origin && allowedOrigin && origin !== allowedOrigin) {
    return json(403, { ok: false, error: 'That origin is not allowed to send receipts.' });
  }

  let payload = null;
  try {
    payload = await request.json();
  } catch (err) {
    return json(400, { ok: false, error: 'That was not readable.' });
  }
  const image = String((payload && payload.image) || '');
  if (!image.startsWith('data:image/')) return json(400, { ok: false, error: 'Send the picture of the receipt.' });
  if (image.length > MAX_IMAGE) return json(413, { ok: false, error: 'That picture is too large.' });

  let content = '';
  let model = '';
  let label = '';
  let provider = '';
  let keyless = false;
  let upstreamStatus = 0;
  let upstreamDetail = '';
  if (key) {
    const keyedModel = (env && env.ZAI_MODEL_VISION) || DEFAULT_VISION_MODEL;
    const call = (modelName) =>
      fetch(`${(env && env.ZAI_API_BASE) || DEFAULT_BASE}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: modelName,
          temperature: 0,
          max_tokens: 900,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: PROMPT },
                { type: 'image_url', image_url: { url: image } },
              ],
            },
          ],
        }),
      });
    let upstream = null;
    try {
      upstream = await call(keyedModel);
      if ((upstream.status === 400 || upstream.status === 404) && keyedModel !== 'glm-4v-plus') {
        upstream = await call('glm-4v-plus');
      }
    } catch (err) {
      upstream = null;
    }
    if (upstream && upstream.ok) {
      const data = await upstream.json().catch(() => null);
      const got = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (typeof got === 'string') {
        content = got;
        model = keyedModel;
        label = keyedModel;
        provider = 'keyed';
      }
    } else if (upstream) {
      upstreamStatus = upstream.status;
      upstreamDetail = (await upstream.text().catch(() => '')).slice(0, 240);
    }
  }
  /* With no company AI key, the free public vision models read the slip. When
     a company AI key is set, never fall back to a free public provider. */
  if (!content && !companyKey) {
    const free = await keylessVision({ prompt: PROMPT, image, maxTokens: 900, temperature: 0, timeout: 30000 }).catch(() => null);
    if (free && free.content) {
      content = free.content;
      model = free.model;
      label = free.label || free.model;
      provider = free.provider || '';
      keyless = true;
    }
  }
  if (!content) {
    return json(502, {
      ok: false,
      error: upstreamStatus ? 'upstream' : 'unreachable',
      status: upstreamStatus || undefined,
      detail: upstreamDetail || undefined,
      message: 'The slip reader is busy right now. Try the picture again, or the phone can read it on-device.',
    });
  }
  let parsed = null;
  try {
    parsed = JSON.parse(content.replace(/^```(?:json)?|```$/g, '').trim());
  } catch (err) {
    parsed = null;
  }
  if (!parsed || typeof parsed !== 'object') {
    const wrapped = content.match(/\{[\s\S]*\}/);
    if (wrapped) { try { parsed = JSON.parse(wrapped[0]); } catch (err) { parsed = null; } }
  }
  if (!parsed || typeof parsed !== 'object') {
    return json(502, { ok: false, error: 'unreadable', message: 'The slip came back unreadable. Take the picture again.' });
  }

  const total = num(parsed.total);
  const gst = num(parsed.gst);
  const subtotal = num(parsed.subtotal) || Math.max(0, Math.round((total - gst) * 100) / 100);
  const receipt = {
    vendor: clean(parsed.vendor, 60),
    date: isoDate(parsed.date),
    subtotal,
    gst,
    total: total || Math.round((subtotal + gst) * 100) / 100,
    category: CATEGORIES.includes(clean(parsed.category, 30)) ? clean(parsed.category, 30) : 'Materials',
    summary: clean(parsed.summary, 120),
    lines: Array.isArray(parsed.lines)
      ? parsed.lines
          .slice(0, 8)
          .map((l) => ({ label: clean(l && (l.label || l.description), 80), amount: num(l && l.amount) }))
          .filter((l) => l.label || l.amount)
      : [],
  };
  if (!receipt.total && !receipt.subtotal) {
    return json(422, { ok: false, error: 'no-figures', message: 'No total could be read from that picture.' });
  }
  return json(200, { ok: true, receipt, model, label: label || model, provider, keyless });
}
