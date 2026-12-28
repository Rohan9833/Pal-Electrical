// Pal Electrical local load test
// Run backend locally first (http://localhost:5000), then:
// node pal-loadtest-local.mjs
// Optional users count: node pal-loadtest-local.mjs 100

const base = process.env.BASE_URL || 'http://localhost:5000';
const users = Number(process.argv[2] || 50);
const endpoints = [
  '/api/products?page=1&limit=10',
  '/api/categories',
  '/api/banners',
];

async function oneUser(results) {
  for (const ep of endpoints) {
    const start = Date.now();
    try {
      const res = await fetch(base + ep);
      await res.text();
      results.push({
        ep,
        ms: Date.now() - start,
        status: res.status,
        cache: res.headers.get('x-cache') || '-',
      });
    } catch {
      results.push({ ep, ms: Date.now() - start, status: 0, cache: 'ERR' });
    }
  }
}

const results = [];
const startAll = Date.now();
await Promise.all(Array.from({ length: users }, () => oneUser(results)));
const totalSec = (Date.now() - startAll) / 1000;

const times = results.map((r) => r.ms).sort((a, b) => a - b);
const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
const p95 = times[Math.floor(times.length * 0.95)];
const errors = results.filter((r) => r.status !== 200).length;

console.log(`users=${users} requests=${results.length} time=${totalSec.toFixed(1)}s req/s=${(results.length / totalSec).toFixed(1)} avg=${avg}ms p95=${p95}ms max=${times[times.length - 1]}ms errors=${errors}`);

for (const ep of endpoints) {
  const rs = results.filter((r) => r.ep === ep);
  const ts = rs.map((r) => r.ms).sort((a, b) => a - b);
  const epAvg = Math.round(ts.reduce((a, b) => a + b, 0) / ts.length);
  const epP95 = ts[Math.floor(ts.length * 0.95)];
  const cache = [...new Set(rs.map((r) => r.cache))].join(',');
  console.log(`  ${ep} avg=${epAvg}ms p95=${epP95}ms cache=${cache}`);
}
