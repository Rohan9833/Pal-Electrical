// Load balancer configuration.
// Change backends here, or override with env:
//   BACKENDS=http://localhost:5001,http://localhost:5002,http://localhost:5003
//   LB_PORT=5000
//   LB_ALGORITHM=round-robin   (or least-connections)
module.exports = {
  port: Number(process.env.LB_PORT || 5000),
  algorithm: process.env.LB_ALGORITHM || 'round-robin',
  healthPath: process.env.LB_HEALTH_PATH || '/api/health',
  healthIntervalMs: Number(process.env.LB_HEALTH_INTERVAL_MS || 5000),
  backends: (process.env.BACKENDS || 'http://localhost:5001,http://localhost:5002,http://localhost:5003')
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean)
    .map((url) => ({ url, healthy: true, activeConnections: 0, totalRequests: 0 })),
};
