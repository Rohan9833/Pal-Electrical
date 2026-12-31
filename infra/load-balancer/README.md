# Pal Electrical Load Balancer (Learning)

This folder teaches load balancing with the real Pal backend.
Production Pal on Vercel already has a built-in load balancer.
This setup is for learning and for future own-server deployment.

## How it works

```text
Frontend / App
  VITE_API_URL=http://localhost:5000
        |
        v
Load Balancer (port 5000)
  picks one healthy backend
     /      |      \
    v       v       v
Backend   Backend   Backend
5001      5002      5003
     \      |      /
      same MongoDB + Redis
```

Frontend sends requests only to the load balancer.
Balancer forwards each request to one backend copy.
All backend copies are identical and stateless:
login uses JWT, cart is on the phone, data is in MongoDB/Redis.
So any copy can serve any user. No sticky session needed.

## Files

- `balancer.js` - the load balancer. Zero dependencies, plain Node http proxy.
- `config.js` - backend list, port, algorithm, health check settings.
- `start-local.js` - starts 3 backend copies + balancer together.
- `nginx.conf` - production-style Nginx version of the same idea.

## Run it

From repo root (Windows, Linux, or Codespaces):

```bash
node infra/load-balancer/start-local.js
```

Backend copies use `server/.env` like normal local backend,
so MongoDB connection must work locally first.

Then test:

```bash
curl http://localhost:5000/api/health
curl http://localhost:5000/api/products?page=1&limit=10
curl http://localhost:5000/__balancer/status
```

Open health URL many times. Response header `X-Backend`
rotates 5001, 5002, 5003, 5001...

Frontend change is only env:

```text
VITE_API_URL=http://localhost:5000
```

No frontend code change. Rebuild/redeploy frontend after env change
because Vite bakes env at build time.

## Algorithms

Default round-robin: 5001, 5002, 5003, repeat.

Least-connections: send to backend with fewest active requests.

```bash
LB_ALGORITHM=least-connections node infra/load-balancer/balancer.js
```

## Health check

Every 5 seconds balancer calls `GET /api/health` on each backend.
Failed backend gets no traffic until it passes again.
Status page shows healthy, active connections, total requests:

```text
http://localhost:5000/__balancer/status
```

Try it: stop one backend copy, wait 5 seconds, check status.
Requests keep working through the other two copies.

## Important limits

- More backends do not fix database bottleneck.
  All copies share same MongoDB and Redis.
- Rate limiter is per backend copy in memory.
  3 copies means effective limit is about 3x.
  Production needs shared rate limit store, example Redis.
- In-memory cache, if added later, is per copy and can differ.
  Shared cache like Redis avoids mismatch.
- This Node balancer is for learning.
  Production use Nginx, HAProxy, Cloudflare, AWS ALB, or Vercel built-in.
