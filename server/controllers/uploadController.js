const mongoose = require('mongoose');
const { Image } = require('../models');
const env = require('../config/env');
const { wrap, bad } = require('../middleware/error');

// Photo upload works BOTH ways: Cloudinary is primary; if it fails for any
// reason (free-plan limit reached, account disabled, network, bad keys) the
// photo automatically falls back to MongoDB, so the upload still succeeds.
// (The uploads/ folder cannot be the fallback — Vercel's filesystem is
// read-only, which caused the old EROFS error.)
exports.uploadImage = wrap(async (req, res) => {
  if (!req.file) throw bad('No image file received');
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = env;
  if (CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET) {
    try {
      const cloudinary = require('cloudinary').v2;
      cloudinary.config({ cloud_name: CLOUDINARY_CLOUD_NAME, api_key: CLOUDINARY_API_KEY, api_secret: CLOUDINARY_API_SECRET });
      const result = await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream({ folder: 'pal-electrical' }, (err, r) => (err ? reject(err) : resolve(r))).end(req.file.buffer);
      });
      if (result && result.secure_url) return res.json({ url: result.secure_url, storage: 'cloudinary' });
      throw new Error('Cloudinary returned no URL');
    } catch (err) {
      // Fall through to MongoDB below — never fail the upload for this.
      console.error('Cloudinary upload failed, falling back to MongoDB:', err.message);
    }
  }
  try {
    const img = await Image.create({
      data: req.file.buffer,
      contentType: req.file.mimetype || 'image/jpeg',
      filename: req.file.originalname || 'image.jpg',
      size: req.file.size
    });
    // Relative URL: client uploadImage() prefixes it with the API base,
    // so the stored product/banner URL is absolute and works everywhere.
    res.json({ url: `/api/images/${img._id}`, storage: 'mongodb' });
  } catch (err) {
    console.error('Mongo image save failed:', err.message);
    throw Object.assign(new Error('Image upload failed. Please try again.'), { status: 500 });
  }
});

// Signed direct-to-Cloudinary upload (banner videos): the browser uploads
// straight to Cloudinary so big videos never pass through Vercel's ~4.5 MB
// serverless body limit. The API secret stays on the server — only a
// one-time signature for {timestamp, folder} is returned.
exports.uploadSignature = wrap(async (req, res) => {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return res.json({ configured: false });
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'pal-electrical';
  const cloudinary = require('cloudinary').v2;
  const signature = cloudinary.utils.api_sign_request({ timestamp, folder }, CLOUDINARY_API_SECRET);
  res.json({ configured: true, cloudName: CLOUDINARY_CLOUD_NAME, apiKey: CLOUDINARY_API_KEY, timestamp, signature, folder });
});

exports.serveImage = wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Image not found' });
  }
  const img = await Image.findById(req.params.id).lean();
  if (!img || !img.data) return res.status(404).json({ error: 'Image not found' });
  // .lean() returns data as BSON Binary, not a Node Buffer (its .length is a
  // function, which breaks Content-Length) — convert to a real Buffer first.
  const raw = img.data;
  let buf;
  if (Buffer.isBuffer(raw)) buf = raw;
  else if (ArrayBuffer.isView(raw)) buf = Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength);
  else if (raw.buffer) buf = Buffer.from(raw.buffer).subarray(0, typeof raw.position === 'number' ? raw.position : undefined);
  else buf = Buffer.from(raw);
  if (!buf.length) return res.status(404).json({ error: 'Image not found' });
  res.set({
    'Content-Type': img.contentType || 'image/jpeg',
    'Content-Length': buf.length,
    'Cache-Control': 'public, max-age=31536000, immutable'
  });
  res.send(buf);
});
