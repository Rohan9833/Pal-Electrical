// Entry point only — app setup lives in app.js, DB connection in config/db.js.
// Vercel builds this file (see vercel.json); locally: npm start / npm run dev.
const app = require('./app');
const env = require('./config/env');

if (require.main === module) {
  app.listen(env.PORT, () => console.log(`Pal Electrical API running on port ${env.PORT}`));
}
module.exports = app;
