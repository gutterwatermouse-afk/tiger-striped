// Reno's video desk: Wan 2.2 makes a short silent clip from a written prompt.
// The task is asynchronous — create it, then poll the same task until the MP4
// is ready. The Model Studio key stays on the server.

import { aiCaller, aiOfficeRole, aiLimited, aiRateLimit } from './reno-ai.js';

const MAX_PROMPT = 1200;
const MAX_TASK = 160;
const DEFAULT_MODEL = 'wan2.2-t2v-plus';
const DEFAULT_REGION = 'ap-southeast-1';
const REGION_HOST = {
  'ap-southeast-1': 'ap-southeast-1',
  'cn-beijing': 'cn-beijing',
  'us-east-1': 'us-east-1',
  'eu-central-1': 'eu-central-1',
};

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const tidy = (value, limit) =>
  String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, limit);

function wanFor(env) {
  const e = env || {};
  const key = e.WAN_API_KEY || e.DASHSCOPE_API_KEY;
  const workspace = tidy(e.WAN_WORKSPACE_ID || e.DASHSCOPE_WORKSPACE_ID, 80);
  const region = tidy(e.WAN_REGION, 40) || DEFAULT_REGION;
  const host = REGION_HOST[region] || region;
  const base = tidy(e.WAN_API_BASE, 400) || (workspace ? `https://${workspace}.${host}.maas.aliyuncs.com` : '');
  return {
    key,
    base,
    model: tidy(e.WAN_MODEL, 80) || DEFAULT_MODEL,
    size: tidy(e.WAN_SIZE, 24) || (tidy(e.WAN_RESOLUTION, 20) === '1080P' ? '1920*1080' : '832*480'),
  };
}

function taskIdFrom(body) {
  const output = body && body.output ? body.output : {};
  return tidy(output.task_id || output.taskId || body.task_id || body.taskId, MAX_TASK);
}

function videoFrom(body) {
  const output = body && body.output ? body.output : {};
  const candidates = [
    output.video_url,
    output.videoUrl,
    output.video && output.video.url,
    output.results && output.results[0] && output.results[0].url,
    body.video_url,
  ];
  const found = candidates.find((url) => typeof url === 'string' && /^https?:\/\//i.test(url));
  return found || '';
}

function statusFrom(body) {
  const output = body && body.output ? body.output : {};
  return String(output.task_status || output.status || body.task_status || body.status || 'PENDING').toUpperCase();
}

async function readJson(response) {
  const text = await response.text().catch(() => '');
  try {
    return { data: JSON.parse(text), text };
  } catch (err) {
    return { data: null, text };
  }
}

export async function handleRenoVideo({ request, env, auth }) {
  const who = await aiCaller(request, auth);
  if (!who) return json(401, { ok: false, error: 'Sign in to use Reno video.' });
  if (!aiOfficeRole(who)) return json(403, { ok: false, error: 'Only the office can make Reno videos.' });
  const method = request.method || 'GET';
  if (method === 'GET') {
    const wan = wanFor(env);
    return json(200, { ok: true, configured: Boolean(wan.key && wan.base), model: wan.model, label: 'Wan 2.2' });
  }
  if (method !== 'POST') return json(405, { ok: false, error: 'Use GET or POST.' });
  const origin = request.headers.get('origin');
  const allowedOrigin = (env && env.APP_ORIGIN) || '';
  if (origin && allowedOrigin && origin !== allowedOrigin) {
    return json(403, { ok: false, error: 'That origin is not allowed to use Reno video.' });
  }

  const text = await request.text().catch(() => '');
  if (!text || text.length > 24 * 1024) return json(413, { ok: false, error: 'That request is too long.' });
  let payload = null;
  try {
    payload = JSON.parse(text);
  } catch (err) {
    return json(400, { ok: false, error: 'That was not readable.' });
  }

  const prompt = tidy(payload && payload.prompt, MAX_PROMPT);
  const taskId = tidy(payload && payload.taskId, MAX_TASK);
  if (!prompt && !taskId) return json(400, { ok: false, error: 'Describe the video first.' });
  if (taskId && !/^[a-zA-Z0-9_-]+$/.test(taskId)) return json(400, { ok: false, error: 'That task does not look right.' });
  if (!taskId) {
    const gate = aiRateLimit(`video:${String(who.email || '').toLowerCase()}`, 8, 10 * 60_000);
    if (!gate.ok) return aiLimited(gate.retryAfter);
  }

  const wan = wanFor(env);
  if (!wan.key || !wan.base) {
    return json(503, {
      ok: false,
      error: 'not-configured',
      message: 'Wan 2.2 needs WAN_API_KEY and WAN_WORKSPACE_ID (or WAN_API_BASE) on the server.',
    });
  }

  const wanAuth = { authorization: `Bearer ${wan.key}` };

  if (taskId) {
    let response;
    try {
      response = await fetch(`${wan.base}/api/v1/tasks/${encodeURIComponent(taskId)}`, {
        method: 'GET',
        headers: wanAuth,
      });
    } catch (err) {
      return json(502, { ok: false, error: 'Reno could not reach the video desk.' });
    }
    const { data, text: detail } = await readJson(response);
    if (!response.ok) {
      return json(502, { ok: false, error: 'upstream', status: response.status, detail: detail.slice(0, 300) });
    }
    const status = statusFrom(data);
    return json(200, {
      ok: true,
      taskId,
      status,
      model: wan.model,
      videoUrl: status === 'SUCCEEDED' ? videoFrom(data) : '',
    });
  }

  let response;
  try {
    response = await fetch(`${wan.base}/api/v1/services/aigc/video-generation/video-synthesis`, {
      method: 'POST',
      headers: {
        ...wanAuth,
        'content-type': 'application/json',
        'X-DashScope-Async': 'enable',
      },
      body: JSON.stringify({
        model: wan.model,
        input: { prompt },
        parameters: {
          size: wan.size,
          prompt_extend: true,
        },
      }),
    });
  } catch (err) {
    return json(502, { ok: false, error: 'Reno could not reach the video desk.' });
  }
  const { data, text: detail } = await readJson(response);
  if (!response.ok) {
    return json(502, { ok: false, error: 'upstream', status: response.status, detail: detail.slice(0, 300) });
  }
  const id = taskIdFrom(data);
  if (!id) return json(502, { ok: false, error: 'The video desk did not return a task.' });
  return json(200, {
    ok: true,
    taskId: id,
    status: statusFrom(data),
    model: wan.model,
  });
}
