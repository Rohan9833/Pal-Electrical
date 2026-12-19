// Redis cache (Upstash). If env vars are missing or Redis is down,
// every function quietly does nothing and the app uses MongoDB as before.
const { Redis } = require('@upstash/redis');

const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Redis({ url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN })
  : null;

const HOME_KEY = 'pal:home:first10';

async function getHomeCache() {
  if (!redis) return null;
  try { return await redis.get(HOME_KEY); } catch { return null; }
}

async function setHomeCache(data) {
  if (!redis) return;
  try { await redis.set(HOME_KEY, data, { ex: 300 }); } catch { /* cache optional */ }
}

async function clearHomeCache() {
  if (!redis) return;
  try { await redis.del(HOME_KEY); } catch { /* cache optional */ }
}

module.exports = { getHomeCache, setHomeCache, clearHomeCache };