const mongoose = require("mongoose");
const env = require("./env");

// ---- Retryable DB connection (hotel-project lesson: never crash-loop) ----
// Idempotent: concurrent callers share one in-flight connect, and only one
// retry timer is ever pending (serverless cold instances flap otherwise).
let dbState = "disconnected";
let connecting = null;
let retryTimer = null;
function connectDB() {
  if (!env.MONGO_URI) {
    dbState = "no-uri";
    console.warn("MONGO_URI not set");
    return Promise.resolve(false);
  }
  if (mongoose.connection.readyState === 1) {
    dbState = "connected";
    return Promise.resolve(true);
  }
  if (connecting) return connecting;
  connecting = mongoose
    .connect(env.MONGO_URI, {
      serverSelectionTimeoutMS: 15000,
      maxPoolSize: 10,
      minPoolSize: 0,
      maxIdleTimeMS: 60000,
    })
    .then(() => {
      dbState = "connected";
      console.log("MongoDB connected");
      return true;
    })
    .catch((err) => {
      dbState = "error";
      console.error("MongoDB connection failed, retrying in 10s:", err.message);
      if (!retryTimer)
        retryTimer = setTimeout(() => {
          retryTimer = null;
          connectDB();
        }, 10000);
      return false;
    })
    .finally(() => {
      connecting = null;
    });
  return connecting;
}
// Actively wait for a live connection (used on cold serverless instances
// where the boot-time connect has not finished yet).
async function ensureDB(timeoutMs = 45000) {
  if (!env.MONGO_URI) return false;
  const deadline = Date.now() + timeoutMs;
  while (mongoose.connection.readyState !== 1 && Date.now() < deadline) {
    await connectDB();
    if (mongoose.connection.readyState === 1) break;
    await new Promise((r) => setTimeout(r, 2000));
  }
  return mongoose.connection.readyState === 1;
}
mongoose.connection.on("connected", () => {
  dbState = "connected";
});
mongoose.connection.on("disconnected", () => {
  if (dbState === "connected") dbState = "disconnected";
});
connectDB();

module.exports = { connectDB, ensureDB, getDbState: () => dbState };
