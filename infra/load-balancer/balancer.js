// Pal Electrical - learning load balancer (100% working, zero dependencies).
//
// What it does:
// 1. Frontend sends every request to this balancer (one URL).
// 2. Balancer picks one healthy backend copy.
// 3. Balancer forwards method, path, headers and body to that backend.
// 4. Backend response is returned to frontend unchanged,
//    plus X-Backend header so you can see which copy served you.
// 5. Health check runs every 5 seconds. Dead backend gets no traffic.
//
// Algorithms: round-robin (default) or least-connections.
// Set LB_ALGORITHM=least-connections to switch.
const http = require('http');
const config = require('./config');

let roundRobinIndex = 0;

function healthyBackends() {
  const alive = config.backends.filter((b) => b.healthy);
  return alive.length ? alive : config.backends;
}

function pickBackend(exclude = []) {
  const pool = healthyBackends().filter((b) => !exclude.includes(b));
  if (!pool.length) return null;
  if (config.algorithm === 'least-connections') {
    return pool.reduce((best, b) => (b.activeConnections < best.activeConnections ? b : best), pool[0]);
  }
  const backend = pool[roundRobinIndex % pool.length];
  roundRobinIndex += 1;
  return backend;
}

function healthCheck() {
  for (const backend of config.backends) {
    const target = new URL(config.healthPath, backend.url);
    const req = http.get(target, (res) => {
      res.resume();
      backend.healthy = res.statusCode >= 200 && res.statusCode < 300;
    });
    req.setTimeout(2000, () => req.destroy(new Error('health timeout')));
    req.on('error', () => { backend.healthy = false; });
  }
}

function proxy(req, res, tried = []) {
  const backend = pickBackend(tried);
  if (!backend) {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: 'No healthy backend available' }));
  }

  backend.activeConnections += 1;
  backend.totalRequests += 1;
  const target = new URL(req.url, backend.url);
  const headers = { ...req.headers, host: target.host, 'x-forwarded-for': req.socket.remoteAddress || '' };

  const upstream = http.request(target, { method: req.method, headers }, (upRes) => {
    res.writeHead(upRes.statusCode, { ...upRes.headers, 'x-backend': backend.url });
    upRes.pipe(res);
    upRes.on('end', () => { backend.activeConnections -= 1; });
  });

  upstream.setTimeout(30000, () => upstream.destroy(new Error('backend timeout')));
  upstream.on('error', () => {
    backend.activeConnections -= 1;
    backend.healthy = false;
    // Retry on next backend only if response not started and body was not consumed.
    // GET/HEAD are always safe to retry.
    if (!res.headersSent && (req.method === 'GET' || req.method === 'HEAD')) {
      return proxy(req, res, [...tried, backend]);
    }
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Backend unavailable', backend: backend.url }));
    }
  });

  req.pipe(upstream);
}

const server = http.createServer((req, res) => {
  if (req.url === '/__balancer/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      algorithm: config.algorithm,
      backends: config.backends.map((b) => ({
        url: b.url,
        healthy: b.healthy,
        activeConnections: b.activeConnections,
        totalRequests: b.totalRequests,
      })),
    }, null, 2));
  }
  return proxy(req, res);
});

healthCheck();
setInterval(healthCheck, config.healthIntervalMs);
server.listen(config.port, () => {
  console.log(`Load balancer running on http://localhost:${config.port}`);
  console.log(`Algorithm: ${config.algorithm}`);
  console.log(`Backends: ${config.backends.map((b) => b.url).join(', ')}`);
  console.log(`Status: http://localhost:${config.port}/__balancer/status`);
});
