// Redis cache (Upstash). If env vars are missing or Redis is down,
// every function quietly does nothing and the app uses MongoDB as before.
const { Redis } = require("@upstash/redis");

const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

const HOME_KEY = "pal:home:first10";
const BANNER_KEY = "pal:banner";
const CATEGORY_KEY = "pal:categories";

async function getHomeCache() {
  if (!redis) return null;
  try {
    console.log("from redis")
    return await redis.get(HOME_KEY);
  } catch {
    return null;
  }
}
async function setHomeCache(data) {
  if (!redis) return;
    console.log("from redis")
  try {
    await redis.set(HOME_KEY, data, { ex: 60 * 60 * 24 * 30 });
  } catch {
    /* cache optional */
  }
}
async function clearHomeCache() {
  if (!redis) return;
    console.log("from redis")
  try {
    await redis.del(HOME_KEY);
  } catch {
    /* cache optional */
  }
}
async function getBannerCache() {
  if (!redis) return null;
  try {
    return await redis.get(BANNER_KEY);
  } catch {
    return null;
  }
}
async function setBannerCache(data) {
  if (!redis) return;
  try{
    return await redis.set(BANNER_KEY,data,{ ex: 60 * 60 * 24 * 30 })
  }catch{}
}
async function clearBannerCache(){
  if (!redis) return;
  try{
    await redis.del(BANNER_KEY);
  }catch{}
}
async function getCategoryCache() {
  if (!redis) return null;
  try {
    return await redis.get(CATEGORY_KEY);
  } catch {
    return null;
  }
}
async function setCategoryCache(data) {
  if (!redis) return;
  try {
    await redis.set(CATEGORY_KEY, data, { ex: 60 * 60 * 24 * 30 });
  } catch {}
}
async function clearCategoryCache() {
  if (!redis) return;
  try {
    await redis.del(CATEGORY_KEY);
  } catch {}
}
module.exports = {
   getHomeCache, setHomeCache, clearHomeCache ,
   getBannerCache, setBannerCache, clearBannerCache,
   getCategoryCache, setCategoryCache, clearCategoryCache,
};
