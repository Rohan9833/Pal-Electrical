// Starts 3 copies of the real Pal backend (ports 5001, 5002, 5003)
// plus the load balancer (port 5000). Works on Windows, Linux, Codespaces.
//
// Run from repo root:
//   node infra/load-balancer/start-local.js
//
// Then frontend env:
//   VITE_API_URL=http://localhost:5000
//
// Backend copies use server/.env same as normal local backend.
const { spawn } = require('child_process');
const path = require('path');

const repoRoot = path.join(__dirname, '..', '..');
const serverDir = path.join(repoRoot, 'server');
const children = [];

function start(name, command, args, options) {
  const child = spawn(command, args, { stdio: 'inherit', ...options });
  child.on('exit', (code) => console.log(`[${name}] exited with code ${code}`));
  children.push(child);
  return child;
}

for (const port of [5001, 5002, 5003]) {
  start(`backend-${port}`, process.execPath, ['server.js'], {
    cwd: serverDir,
    env: { ...process.env, PORT: String(port) },
  });
}

setTimeout(() => {
  start('load-balancer', process.execPath, [path.join(__dirname, 'balancer.js')], {
    cwd: __dirname,
    env: { ...process.env, LB_PORT: '5000' },
  });
  console.log('');
  console.log('Frontend should use: VITE_API_URL=http://localhost:5000');
  console.log('Test: open http://localhost:5000/api/health again and again');
  console.log('Check X-Backend response header to see rotation.');
  console.log('Status: http://localhost:5000/__balancer/status');
}, 1500);

process.on('SIGINT', () => {
  for (const child of children) child.kill();
  process.exit(0);
});
