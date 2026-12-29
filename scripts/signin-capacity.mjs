// How many people can sign in at the same moment on the live site, measured,
// not guessed. Each burst fires n sign-ins at once and counts the answers.
const BASE = 'https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page';
const ACCOUNTS = Array.from({ length: 5 }, (_, i) => `test.sales${i + 1}@tigerstriped.ca`);
const PASSWORD = 'TestAccess2026';

const login = async (i) => {
  const began = Date.now();
  try {
    const res = await fetch(`${BASE}/api/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: ACCOUNTS[i % ACCOUNTS.length], password: PASSWORD }),
    });
    const text = await res.text();
    return { ms: Date.now() - began, status: res.status, body: text.slice(0, 80) };
  } catch (err) {
    return { ms: Date.now() - began, status: 0, body: String(err.message).slice(0, 80) };
  }
};

const burst = async (n) => {
  const out = await Promise.all(Array.from({ length: n }, (_, i) => login(i)));
  return {
    n,
    ok: out.filter((r) => r.status === 200).length,
    refused: out.filter((r) => r.status === 502 || r.status === 503 || r.status === 0).length,
    middle: out.map((r) => r.ms).sort((a, b) => a - b)[Math.floor(n / 2)],
    worst: Math.max(...out.map((r) => r.ms)),
    other: out.filter((r) => r.status !== 200 && r.status !== 502 && r.status !== 503).map((r) => r.status),
  };
};

const sizes = [1, 2, 3, 4, 5, 6, 8];
const results = [];
for (const n of sizes) {
  for (let round = 1; round <= 3; round += 1) {
    const r = await burst(n);
    results.push(r);
    console.log(`${n} at once (run ${round}): ${r.ok}/${n} got in · middle ${r.middle} ms · slowest ${r.worst} ms${r.other.length ? ' · other ' + r.other.join(',') : ''}`);
    await new Promise((res) => setTimeout(res, 2500));
  }
}
const all = {};
for (const r of results) {
  all[r.n] = all[r.n] || { tried: 0, got: 0, clean: 0 };
  all[r.n].tried += r.n;
  all[r.n].got += r.ok;
  if (r.ok === r.n) all[r.n].clean += 1;
}
console.log('\nsize | got in | runs where all got in');
for (const n of sizes) console.log(`${String(n).padStart(4)} | ${String(all[n].got).padStart(3)}/${String(all[n].tried).padEnd(2)} | ${all[n].clean} of 3`);
