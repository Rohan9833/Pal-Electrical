// Environment values (no secrets in code — set these in server/.env locally
// and in Vercel project env vars in production).
module.exports = {
  get PORT() { return process.env.PORT || 5000; },
  get JWT_SECRET() { return process.env.JWT_SECRET || 'dev-only-change-me'; },
  get MONGO_URI() { return process.env.MONGO_URI; },
  get CLIENT_URL() { return process.env.CLIENT_URL; },
  get GOOGLE_CLIENT_ID() { return process.env.GOOGLE_CLIENT_ID; },
  get CLOUDINARY_CLOUD_NAME() { return process.env.CLOUDINARY_CLOUD_NAME; },
  get CLOUDINARY_API_KEY() { return process.env.CLOUDINARY_API_KEY; },
  get CLOUDINARY_API_SECRET() { return process.env.CLOUDINARY_API_SECRET; }
};
