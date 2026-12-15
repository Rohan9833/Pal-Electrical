const multer = require('multer');

// Photos are kept in memory, then stored in MongoDB (or Cloudinary if
// configured) — the local uploads/ folder is only for local use, Vercel's
// filesystem is read-only.
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // client compresses first (~50-150 KB)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES } });
const uploadSingle = (req, res, next) => upload.single('image')(req, res, (err) => {
  if (err) {
    const msg = err.code === 'LIMIT_FILE_SIZE'
      ? 'Image is too large (max 2 MB). Please use a smaller photo.'
      : 'Could not read the uploaded file. Please try again.';
    return res.status(400).json({ error: msg });
  }
  next();
});

module.exports = { uploadSingle, MAX_UPLOAD_BYTES };
