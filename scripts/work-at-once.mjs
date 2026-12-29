// After sign-in: how many people can read the office at the same moment?
const BASE = 'https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page';
const ACCOUNTS = Array.from({ length: 5 }, (_, i) => `test.sales${i + 1}@tigerstriped.ca`);
const jars = [];
const signIn = async (email) => {
  const jar = new Map();
  const res = await fetch(`${BASE}/api/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'TestAccess2026' }),
  });
  for (const line of res.headers.getSetCookie()) {
    const [pair] = line.split(';');
    const at = pair.indexOf('=');
    jar.set(pair.slice(0, at), pair.slice(at + 1));
  }
  return { ok: res.status === 200, cookie: [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ') };
};
const read = async (cookie) => {
  const began = Date.now();
  try {
    const res = await fetch(`${BASE}/api/state?lean=1`, { headers: { cookie } });
    await res.text();
    return { ms: Date.now() - began, status: res.status };
  } catch (err) { return { ms: Date.now() - began, status: 0 }; }
};
for (const email of ACCOUNTS) {
  const s = await signIn(email);
  if (s.ok) jars.push(s.cookie);
  await new Promise((r) => setTimeout(r, 1200));
}
console.log(`signed in ${jars.length} sessions first`);
const burst = async (n, label) => {
  const out = await Promise.all(Array.from({ length: n }, (_, i) => read(jars[i % jars.length])));
  const ok = out.filter((r) => r.status === 200).length;
  const times = out.map((r) => r.ms).sort((a, b) => a - b);
  console.log(`${label}: ${ok}/${n} read the office · middle ${times[Math.floor(n / 2)]} ms · slowest ${times[n - 1]} ms${ok < n ? ' · ' + [...new Set(out.filter((r) => r.status !== 200).map((r) => r.status))].join(',') : ''}`);
};
await burst(10, '10 reading at once');
await new Promise((r) => setTimeout(r, 2000));
await burst(20, '20 reading at once');
await new Promise((r) => setTimeout(r, 2000));
await burst(30, '30 reading at once');
