// Atlas fallback checks: deep research keeps its main model first, then uses a
// different model when the main one is slow or down, and keeps the cited digest
// when every model lane fails. No network is used: the model and search calls
// are simulated so timing and failure paths are repeatable.
//
//   node scripts/test-atlas-fallback.mjs
import assert from 'node:assert/strict';
import { handleAtlasAi } from '../shared/atlas-ai.js';
import { KEYLESS_PROVIDERS, resetKeylessCooldown } from '../shared/reno-ai.js';

const realFetch = globalThis.fetch;
const jsonRes = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
const chatOk = (content, model = 'actual-model') => jsonRes({ model, choices: [{ message: { content } }] });
const hang = (signal) => new Promise((resolve, reject) => {
  if (!signal) return;
  if (signal.aborted) return reject(new DOMException('Aborted', 'AbortError'));
  signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
});

let scenario = '';
const calls = [];
globalThis.fetch = async (url, opts = {}) => {
  const u = new URL(String(url));
  if (u.hostname === 'searxng.world') {
    return jsonRes({ results: [{ title: 'Attic ventilation guide', url: 'https://example.com/roof-vent', content: 'Balance soffit intake with ridge exhaust and seal attic air leaks so the roof deck stays cold in winter.' }] });
  }
  if (u.pathname.endsWith('/chat/completions')) {
    const body = opts.body ? JSON.parse(opts.body) : {};
    const model = String(body.model || '');
    const host = u.hostname;
    calls.push({ tag: `${host}|${model}`, host, model, at: Date.now() });
    if (scenario === 'main-slow') {
      if (host === 'llm.onerouter.pro' && /qwen3\.8/.test(model)) return hang(opts.signal);
      if (host === 'llm.onerouter.pro' && /qwen3\.6/.test(model)) return chatOk('Fallback model answer with citation [1].', model);
      return jsonRes({}, 503);
    }
    if (scenario === 'main-down') {
      if (host === 'llm.onerouter.pro' && /qwen3\.8/.test(model)) return jsonRes({}, 503);
      if (host === 'llm.onerouter.pro' && /qwen3\.6/.test(model)) return chatOk('Second model answered after a 503 [1].', model);
      return jsonRes({}, 503);
    }
    if (scenario === 'main-fast') {
      if (host === 'llm.onerouter.pro' && /qwen3\.8/.test(model)) return chatOk('Main model answer [1].', model);
      return jsonRes({}, 503);
    }
    if (scenario === 'keyless-main') {
      if (host === 'blockrun.ai' && model === 'nvidia/nemotron-3.5-lightning') return chatOk('Independent main model answer [1].', model);
      return jsonRes({}, 503);
    }
    if (scenario === 'keyless-fallback') {
      if (host === 'blockrun.ai') return jsonRes({}, 503);
      if (host === 'oai.endpoints.kepler.ai.cloud.ovh.net') return jsonRes({}, 429);
      if (host === 'ai-gateway.kilo.ai' && model === 'nvidia/nemotron-3.5-lightning:free') return chatOk('Free fallback model answer [1].', model);
      return jsonRes({}, 503);
    }
    if (scenario === 'keyless-kilo-down') {
      if (host === 'oai.endpoints.kepler.ai.cloud.ovh.net') return jsonRes({}, 429);
      if (host === 'ai-gateway.kilo.ai') return jsonRes({}, 503);
      if (host === 'blockrun.ai' && model === 'nvidia/nemotron-3-ultra-550b') return chatOk('BlockRun fallback answered while Kilo was down [1].', model);
      return jsonRes({}, 503);
    }
    if (scenario === 'key-free-backup') {
      if (host === 'llm.onerouter.pro') return jsonRes({}, 503);
      if (host === 'blockrun.ai' && model === 'nvidia/nemotron-3.5-lightning') return chatOk('Key-free backup answered [1].', model);
      return jsonRes({}, 503);
    }
    if (scenario === 'keyed-both-slow') {
      if (host === 'llm.onerouter.pro') return hang(opts.signal);
      if (host === 'blockrun.ai' && model === 'nvidia/nemotron-3.5-lightning') return chatOk('Free backup answered slow keyed models [1].', model);
      return jsonRes({}, 503);
    }
    if (scenario === 'ovh-cooldown') {
      if (host === 'blockrun.ai') return jsonRes({}, 503);
      if (host === 'oai.endpoints.kepler.ai.cloud.ovh.net') return jsonRes({}, 429);
      if (host === 'ai-gateway.kilo.ai' && model === 'nvidia/nemotron-3.5-lightning:free') return chatOk('Kilo answered after OVH cooldown [1].', model);
      return jsonRes({}, 503);
    }
    return jsonRes({}, 503);
  }
  return new Response('', { status: 404 });
};

const auth = { currentPerson: async () => ({ email: 'owner@example.com', role: 'admin', status: 'hired', twoFactor: false }) };
const req = () => new Request('http://127.0.0.1/api/atlas', {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie: 'tsf_sid=test' },
  body: JSON.stringify({ question: 'Alberta roof ventilation best practices', mode: 'research', role: 'admin', route: 'today', assistants: ['web', 'maps', 'memory'], memory: [], history: [] }),
});

async function ask(env, label) {
  const started = Date.now();
  const res = await handleAtlasAi({ request: req(), env, auth });
  const data = await res.json();
  const ms = Date.now() - started;
  assert.equal(res.status, 200, `${label} did not return 200`);
  console.log(`ok · ${label} · ${ms}ms · ${data.model}`);
  return { data, ms };
}

try {
  const nonOvhBases = new Set(KEYLESS_PROVIDERS.filter((p) => !/kepler\.ai\.cloud\.ovh\.net/.test(p.base)).map((p) => p.base));
  assert.ok(nonOvhBases.size >= 2, 'The free lanes must not depend on one non-OVH provider: ' + [...nonOvhBases].join(', '));
  assert.ok(KEYLESS_PROVIDERS.some((p) => /blockrun\.ai/.test(p.base)), 'BlockRun is missing from the free lanes');
  assert.ok(KEYLESS_PROVIDERS.some((p) => /ai-gateway\.kilo\.ai/.test(p.base)), 'Kilo is missing from the free lanes');
  assert.ok(!KEYLESS_PROVIDERS.some((p) => /pollinations/i.test(p.base + p.id + p.label)), 'Broken Pollinations is still in the free lanes');
  console.log('ok · free lanes have BlockRun, Kilo and updated OVH with no Pollinations lane');

  const noSession = await handleAtlasAi({ request: req(), env: { APP_ORIGIN: '' }, auth: { currentPerson: async () => null } });
  assert.equal(noSession.status, 401, 'Atlas answered without a session');
  console.log('ok · no session is refused');

  scenario = 'main-slow';
  calls.length = 0;
  let got = await ask({ APP_ORIGIN: '', RENO_API_KEY: 'test-key' }, 'slow main model uses the fallback');
  assert.match(got.data.answer, /Fallback model answer/);
  assert.equal(got.data.fallbackUsed, true);
  assert.equal(got.data.model, 'qwen/qwen3.6-35b-a3b');
  assert.equal(got.data.provider, 'keyed');
  assert.ok(got.ms < 5000, `A slow main model blocked the fallback for ${got.ms}ms`);

  scenario = 'main-down';
  calls.length = 0;
  got = await ask({ APP_ORIGIN: '', RENO_API_KEY: 'test-key' }, 'failed main model uses the fallback');
  assert.match(got.data.answer, /Second model answered/);
  assert.equal(got.data.fallbackUsed, true);
  assert.equal(got.data.model, 'qwen/qwen3.6-35b-a3b');
  assert.ok(got.ms < 5000, `An unavailable main model blocked the fallback for ${got.ms}ms`);

  scenario = 'main-fast';
  calls.length = 0;
  got = await ask({ APP_ORIGIN: '', RENO_API_KEY: 'test-key' }, 'fast main model answers first');
  assert.match(got.data.answer, /Main model answer/);
  assert.equal(got.data.fallbackUsed, false);
  assert.equal(got.data.model, 'qwen/qwen3.8-27b-abliterated');
  assert.ok(got.ms < 1500, `The main model was not used first (${got.ms}ms)`);
  await new Promise((resolve) => setTimeout(resolve, 2100));
  assert.equal(calls.length, 1, `Fallback was called after a fast main answer: ${calls.map((call) => call.tag).join(', ')}`);

  scenario = 'keyless-main';
  calls.length = 0;
  got = await ask({ APP_ORIGIN: '' }, 'free main lane uses BlockRun independently of Kilo');
  assert.match(got.data.answer, /Independent main model answer/);
  assert.equal(got.data.fallbackUsed, false);
  assert.equal(got.data.provider, 'blockrun-nemotron');
  assert.equal(got.data.keyless, true);
  assert.ok(got.ms < 1500, `The independent free main lane took ${got.ms}ms`);

  scenario = 'keyless-fallback';
  calls.length = 0;
  got = await ask({ APP_ORIGIN: '' }, 'BlockRun down and OVH limited falls back to Kilo');
  assert.match(got.data.answer, /Free fallback model answer/);
  assert.equal(got.data.fallbackUsed, true);
  assert.equal(got.data.provider, 'kilo-nemotron');
  assert.equal(got.data.keyless, true);
  assert.ok(got.ms < 5000, `The free fallback took ${got.ms}ms`);

  scenario = 'keyless-kilo-down';
  calls.length = 0;
  got = await ask({ APP_ORIGIN: '' }, 'Kilo down and OVH limited falls back to BlockRun');
  assert.match(got.data.answer, /BlockRun fallback answered/);
  assert.equal(got.data.fallbackUsed, true);
  assert.equal(got.data.provider, 'blockrun-ultra');
  assert.equal(got.data.keyless, true);
  assert.ok(got.ms < 5000, `The BlockRun free fallback took ${got.ms}ms`);

  scenario = 'key-free-backup';
  calls.length = 0;
  got = await ask({ APP_ORIGIN: '', RENO_API_KEY: 'test-key' }, 'keyed lanes down never uses the free public backup');
  assert.equal(got.data.model, 'local-atlas');
  assert.equal(got.data.keyless, false, 'A keyed query reported a keyless answer');
  assert.match(got.data.answer, /Balance soffit/, 'The cited digest should still answer when keyed models fail');
  assert.ok(calls.length > 0, 'Keyed models were not tried');
  assert.ok(calls.every((call) => call.host === 'llm.onerouter.pro'), 'A keyed query called a public provider: ' + calls.map((call) => call.tag).join(', '));
  assert.ok(got.ms < 1500, `A failed keyed model waited ${got.ms}ms before returning the digest`);

  scenario = 'keyed-both-slow';
  calls.length = 0;
  got = await ask({ APP_ORIGIN: '', RENO_API_KEY: 'test-key' }, 'slow keyed models never start the free public backup');
  assert.equal(got.data.model, 'local-atlas');
  assert.equal(got.data.keyless, false, 'A keyed query reported a keyless answer');
  assert.ok(calls.length > 0, 'Keyed models were not tried');
  assert.ok(calls.every((call) => call.host === 'llm.onerouter.pro'), 'A slow keyed query called a public provider: ' + calls.map((call) => call.tag).join(', '));
  assert.ok(got.ms >= 10000 && got.ms < 12000, `The keyed model timeout wait was ${got.ms}ms`);

  scenario = 'ovh-cooldown';
  resetKeylessCooldown();
  calls.length = 0;
  got = await ask({ APP_ORIGIN: '' }, 'OVH 429 starts a 60s cooldown');
  assert.match(got.data.answer, /Kilo answered after OVH cooldown/);
  assert.equal(calls.filter((call) => call.host === 'oai.endpoints.kepler.ai.cloud.ovh.net').length, 1, 'OVH should be tried once before the cooldown');
  calls.length = 0;
  got = await ask({ APP_ORIGIN: '' }, 'OVH is skipped during its cooldown');
  assert.match(got.data.answer, /Kilo answered after OVH cooldown/);
  assert.equal(calls.filter((call) => call.host === 'oai.endpoints.kepler.ai.cloud.ovh.net').length, 0, 'OVH was called during its cooldown');
  resetKeylessCooldown();

  scenario = 'all-down';
  calls.length = 0;
  got = await ask({ APP_ORIGIN: '' }, 'all models down keeps the cited digest');
  assert.equal(got.data.model, 'local-atlas');
  assert.equal(got.data.fallbackUsed, false);
  assert.match(got.data.answer, /Balance soffit/);
  assert.ok(got.ms < 6000, `The digest fallback took ${got.ms}ms`);

  console.log('ATLAS FALLBACK CHECKS PASSED');
} finally {
  globalThis.fetch = realFetch;
}
process.exit(0);
