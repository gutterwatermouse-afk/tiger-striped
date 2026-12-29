// Atlas source ranking checks: official codes and manufacturer manuals come
// first, and each source carries its date and confidence. No network is used.
//
//   node scripts/test-atlas-sources.mjs
import assert from 'node:assert/strict';
import { handleAtlasAi } from '../shared/atlas-ai.js';

const realFetch = globalThis.fetch;
const jsonRes = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
const htmlRes = (html) => new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });

let modelPrompt = '';
const searxQueries = [];
globalThis.fetch = async (url, opts = {}) => {
  const u = new URL(String(url));
  if (u.hostname === 'searxng.world') {
    const q = u.searchParams.get('q') || '';
    searxQueries.push(q);
    if (/site:alberta\.ca\b/.test(q)) {
      return jsonRes({
        results: [
          {
            title: 'Alberta Building Code ventilation requirements',
            url: 'https://www.alberta.ca/building-code-attic-ventilation',
            content: 'Official building code ventilation requirements for roofs and attics.',
          },
          { title: 'Basement', url: 'https://en.wikipedia.org/wiki/Basement', content: 'Unrelated page from another site.' },
        ],
      });
    }
    if (/site:calgary\.ca\b/.test(q)) {
      return jsonRes({
        results: [
          {
            title: 'Roofing permit requirements',
            url: 'https://www.calgary.ca/permits/roofing',
            content: 'Official roofing permit requirements for Calgary homes.',
          },
        ],
      });
    }
    if (/site:gaf\.com\b/.test(q)) {
      return jsonRes({
        results: [
          {
            title: 'Roof Ventilation Installation Manual',
            url: 'https://www.gaf.com/en-ca/documents/roof-ventilation-installation-manual',
            content: 'Manufacturer installation manual for ridge vents. Published March 12, 2024.',
          },
        ],
      });
    }
    if (/site:iko\.com\b/.test(q)) {
      return jsonRes({
        results: [
          {
            title: 'IKO Cambridge shingles',
            url: 'https://www.iko.com/products/cambridge',
            content: 'IKO Cambridge laminated shingles for house roofs.',
          },
        ],
      });
    }
    return jsonRes({
      results: [
        {
          title: 'Attic ventilation guide: building code tips for homeowners',
          url: 'https://www.roofblog.ca/attic-ventilation-guide',
          content: 'Attic ventilation guide with building code tips and a ventilation checklist. Updated January 5, 2025.',
        },
        {
          title: 'Attic ventilation checklist',
          url: 'https://www.example.org/attic-checklist',
          content: 'Attic ventilation checklist for homeowners.',
        },
      ],
    });
  }
  if (u.hostname === 'en.wikipedia.org') return jsonRes({ query: { pages: {} } });
  if (u.hostname === 'api.duckduckgo.com') return jsonRes({ RelatedTopics: [] });
  if (u.pathname.endsWith('/chat/completions')) {
    const body = opts.body ? JSON.parse(opts.body) : {};
    modelPrompt = String(body.messages?.[0]?.content || '');
    return jsonRes({ model: 'qwen/qwen3.8-27b-abliterated', choices: [{ message: { content: 'Official code first [1], manufacturer manual second [2], general web last [3].' } }] });
  }
  if (u.hostname === 'www.alberta.ca' || u.hostname === 'alberta.ca') {
    return htmlRes(`<html><head><meta property="article:modified_time" content="2024-11-20T10:00:00Z"></head><body><p>Alberta Building Code ventilation requirements explain how roofs and attics must move air safely in cold weather. Follow the official code when planning a roof.</p></body></html>`);
  }
  if (u.hostname === 'www.gaf.com' || u.hostname === 'gaf.com') {
    return htmlRes(`<html><head><meta name="datePublished" content="2024-03-12"></head><body><p>This roof ventilation installation manual covers ridge vents, soffit vents and the step-by-step installation for a house roof.</p></body></html>`);
  }
  if (u.hostname === 'www.roofblog.ca' || u.hostname === 'roofblog.ca') {
    return htmlRes(`<html><head><time datetime="2025-01-05">January 5, 2025</time></head><body><p>This attic ventilation guide gives building code tips and a simple checklist for homeowners who want a drier, cooler roof.</p></body></html>`);
  }
  return new Response('', { status: 404 });
};

const auth = { currentPerson: async () => ({ email: 'owner@example.com', role: 'admin', status: 'hired', twoFactor: false }) };
const req = (question = 'Alberta attic ventilation building code installation manual') => new Request('http://127.0.0.1/api/atlas', {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie: 'tsf_sid=test' },
  body: JSON.stringify({ question, mode: 'research', role: 'admin', route: 'today', assistants: ['web', 'memory'], memory: [], history: [] }),
});

// Alberta code, permits and manuals: without direct site searches the normal
// index returns only general web pages.
try {
  searxQueries.length = 0;
  const res = await handleAtlasAi({ request: req(), env: { APP_ORIGIN: '', RENO_API_KEY: 'test-key' }, auth });
  const data = await res.json();
  assert.equal(res.status, 200, 'Atlas source test did not return 200');
  assert.ok(searxQueries.some((q) => /\bsite:alberta\.ca\b/.test(q)), 'Atlas did not search alberta.ca directly: ' + searxQueries.join(' | '));
  assert.ok(searxQueries.some((q) => /\bsite:gaf\.com\b/.test(q)), 'Atlas did not search gaf.com directly: ' + searxQueries.join(' | '));
  assert.ok(searxQueries.some((q) => /\bsite:owenscorning\.com\b/.test(q)), 'Atlas did not search a default manufacturer site directly: ' + searxQueries.join(' | '));
  assert.ok(data.sources.every((s) => s.host !== 'en.wikipedia.org'), 'A site search result from another site was kept');
  assert.equal(data.sources.length, 4, `Expected 4 sources, found ${data.sources.length}`);
  assert.equal(data.sources[0].sourceLabel, 'Official code');
  assert.equal(data.sources[0].host, 'alberta.ca');
  assert.equal(data.sources[0].date, '2024-11-20');
  assert.equal(data.sources[0].confidence, 'High');
  assert.equal(data.sources[1].sourceLabel, 'Manufacturer manual');
  assert.equal(data.sources[1].host, 'gaf.com');
  assert.equal(data.sources[1].date, '2024-03-12');
  assert.equal(data.sources[1].confidence, 'High');
  assert.equal(data.sources[2].sourceLabel, 'Web source');
  assert.equal(data.sources[2].date, '2025-01-05');
  assert.equal(data.sources[2].confidence, 'Medium');
  assert.equal(data.sources[3].date, '');
  assert.equal(data.sources[3].confidence, 'Low');
  assert.match(modelPrompt, /Type: Official code \| Date: 2024-11-20 \| Confidence: High/, 'Official code metadata missing from the model prompt');
  assert.match(modelPrompt, /Type: Manufacturer manual \| Date: 2024-03-12 \| Confidence: High/, 'Manual metadata missing from the model prompt');
  assert.match(modelPrompt, /Prefer official codes and manufacturer manuals above general web pages/, 'Official-first instruction missing from the model prompt');

  // A permit question searches the city and province sites directly.
  searxQueries.length = 0;
  const permitRes = await handleAtlasAi({ request: req('Calgary roof permits'), env: { APP_ORIGIN: '', RENO_API_KEY: 'test-key' }, auth });
  const permitData = await permitRes.json();
  assert.equal(permitRes.status, 200, 'Atlas permit test did not return 200');
  assert.ok(searxQueries.some((q) => /\bsite:calgary\.ca\b/.test(q)), 'Atlas did not search calgary.ca for a permit question');
  assert.ok(searxQueries.some((q) => /\bsite:alberta\.ca\b/.test(q)), 'Atlas did not search alberta.ca for a Calgary permit question');
  assert.ok(permitData.sources.some((s) => s.host === 'calgary.ca' && s.sourceLabel === 'Official code'), 'Calgary permit page did not appear as an official code source');

  // A brand-only question searches that brand's site without needing a manual or code cue.
  for (const [question, site, host] of [
    ['GAF Timberline shingles review', 'gaf.com', 'gaf.com'],
    ['IKO Cambridge shingle colours', 'iko.com', 'iko.com'],
  ]) {
    searxQueries.length = 0;
    const brandRes = await handleAtlasAi({ request: req(question), env: { APP_ORIGIN: '', RENO_API_KEY: 'test-key' }, auth });
    const brandData = await brandRes.json();
    assert.equal(brandRes.status, 200, `Atlas brand test failed for ${question}`);
    assert.ok(searxQueries.some((q) => q.includes(`site:${site}`)), `Atlas did not search ${site} when the question named the brand: ` + searxQueries.join(' | '));
    assert.ok(brandData.sources.some((s) => s.host === host), `The ${host} page did not appear in live sources for ${question}`);
    if (site === 'iko.com') {
      assert.ok(brandData.sources.some((s) => s.host === host && s.sourceLabel === 'Manufacturer source'), 'IKO page did not appear as a manufacturer source');
      assert.ok(!searxQueries.some((q) => /\bsite:(?:owenscorning\.com|bpcan\.com)\b/.test(q)), 'A named brand should not search default manufacturer sites');
    }
  }

  // A question with no code, permit, manual or brand cue does not run site searches.
  searxQueries.length = 0;
  const plainRes = await handleAtlasAi({ request: req('attic ventilation guide'), env: { APP_ORIGIN: '', RENO_API_KEY: 'test-key' }, auth });
  assert.equal(plainRes.status, 200, 'Atlas plain search test did not return 200');
  assert.ok(searxQueries.length && searxQueries.every((q) => !/\bsite:/.test(q)), 'A plain question should not run direct site searches');

  console.log('ok · official codes and manuals rank first · each source has a date and confidence');
  console.log('ok · code, permit and manual questions search official and manufacturer sites directly');
  console.log('ok · a named roofing brand searches that manufacturer site directly');
  console.log('ok · model prompt carries source type, date and confidence');
  console.log('ATLAS SOURCE CHECKS PASSED');
} finally {
  globalThis.fetch = realFetch;
}
process.exit(0);
