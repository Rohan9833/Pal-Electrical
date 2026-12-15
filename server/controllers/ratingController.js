const { Rating } = require('../models');
const { wrap, bad } = require('../middleware/error');
const { pageParams } = require('../utils/helpers');

exports.listRatings = wrap(async (req, res) => {
  const { page, limit, skip } = pageParams(req, 20);
  const [ratings, total, agg] = await Promise.all([
    Rating.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Rating.countDocuments(),
    Rating.aggregate([{ $group: { _id: null, avg: { $avg: '$stars' }, count: { $sum: 1 } } }])
  ]);
  res.json({ ratings, total, page, limit, average: agg[0] ? Math.round(agg[0].avg * 10) / 10 : 0, count: agg[0] ? agg[0].count : 0 });
});

exports.createRating = wrap(async (req, res) => {
  const { name = 'Customer', stars, comment = '' } = req.body || {};
  if (!stars || stars < 1 || stars > 5) throw bad('Please select stars');
  const rating = await Rating.create({ name: String(name).trim() || 'Customer', stars: Number(stars), comment: String(comment).trim(), customer: req.auth ? req.auth.id : null });
  res.status(201).json({ rating });
});

exports.adminListRatings = wrap(async (req, res) => {
  const { page, limit, skip } = pageParams(req, 30);
  const [ratings, total] = await Promise.all([Rating.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Rating.countDocuments()]);
  res.json({ ratings, total, page, limit });
});

exports.adminDeleteRating = wrap(async (req, res) => {
  await Rating.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});
