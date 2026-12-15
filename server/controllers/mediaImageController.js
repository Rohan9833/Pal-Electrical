const { MediaImage } = require('../models');
const { wrap, bad } = require('../middleware/error');
const { pageParams } = require('../utils/helpers');

const NAME_RE = /^[A-Za-z0-9 _-]+$/;

function cleanName(raw) {
  const name = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!name) throw bad('Image name is required');
  if (!NAME_RE.test(name)) throw bad('Image name can only have letters, numbers, space, - and _');
  return name;
}
const conflict = (name) => Object.assign(
  new Error(`Image name "${name}" already exists. Use a different name, or rename/delete the old one in Admin > Images.`),
  { status: 409 }
);

// Resolve one product image value: link stays as-is, anything else is a
// library NAME and is replaced by its url. Unknown name = clear 400.
async function resolveImageValue(value) {
  const v = String(value || '').trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v) || v.startsWith('/api/') || v.startsWith('data:') || v.startsWith('/')) return v;
  const found = await MediaImage.findOne({ nameLower: v.toLowerCase() }).lean();
  if (!found) throw bad(`Image name not found: ${v}. Upload it in Admin > Images first, or paste image link.`);
  return found.url;
}
async function resolveImageList(list) {
  const out = [];
  for (const item of (list || []).filter(Boolean)) out.push(await resolveImageValue(item));
  return out;
}

exports.resolveImageValue = resolveImageValue;
exports.resolveImageList = resolveImageList;

exports.listMediaImages = wrap(async (req, res) => {
  const { search = '' } = req.query;
  const { page, limit, skip } = pageParams(req, 60, 200);
  const filter = search.trim()
    ? { name: new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }
    : {};
  const [images, total] = await Promise.all([
    MediaImage.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    MediaImage.countDocuments(filter)
  ]);
  res.json({ images, total, page, limit });
});

exports.createMediaImage = wrap(async (req, res) => {
  const name = cleanName(req.body && req.body.name);
  const url = String((req.body && req.body.url) || '').trim();
  if (!url) throw bad('Image url is required');
  if (await MediaImage.findOne({ nameLower: name.toLowerCase() }).lean()) throw conflict(name);
  try {
    const image = await MediaImage.create({
      name, nameLower: name.toLowerCase(), url,
      storage: String((req.body && req.body.storage) || '')
    });
    res.status(201).json({ image });
  } catch (e) {
    if (e && e.code === 11000) throw conflict(name);
    throw e;
  }
});

exports.renameMediaImage = wrap(async (req, res) => {
  const image = await MediaImage.findById(req.params.id);
  if (!image) return res.status(404).json({ error: 'Image not found' });
  const name = cleanName(req.body && req.body.name);
  const clash = await MediaImage.findOne({ nameLower: name.toLowerCase(), _id: { $ne: image._id } }).lean();
  if (clash) throw conflict(name);
  image.name = name; image.nameLower = name.toLowerCase();
  try { await image.save(); } catch (e) { if (e && e.code === 11000) throw conflict(name); throw e; }
  res.json({ image });
});

exports.deleteMediaImage = wrap(async (req, res) => {
  // Record only: the file stays, so products already using its url keep working.
  await MediaImage.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

exports.resolveMediaImage = wrap(async (req, res) => {
  const name = String(req.query.name || '').trim();
  if (!name) throw bad('Image name is required');
  const found = await MediaImage.findOne({ nameLower: name.toLowerCase() }).lean();
  if (!found) return res.status(404).json({ error: `Image name not found: ${name}. Upload it in Admin > Images first, or paste image link.` });
  res.json({ name: found.name, url: found.url, storage: found.storage || '' });
});
