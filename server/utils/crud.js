const { wrap, bad } = require('../middleware/error');

// Generic admin CRUD handlers for categories / brands / banners.
// prepare(body, id) validates + returns the fields to save.
function makeCrud(Model, prepare) {
  return {
    list: wrap(async (req, res) => res.json({ items: await Model.find().sort({ sortOrder: 1, name: 1, createdAt: -1 }).lean() })),
    create: wrap(async (req, res) => res.status(201).json({ item: await Model.create(await prepare(req.body || {})) })),
    update: wrap(async (req, res) => {
      const item = await Model.findByIdAndUpdate(req.params.id, await prepare(req.body || {}, req.params.id), { new: true });
      if (!item) return res.status(404).json({ error: 'Not found' });
      res.json({ item });
    }),
    remove: wrap(async (req, res) => { await Model.findByIdAndDelete(req.params.id); res.json({ ok: true }); })
  };
}

module.exports = { makeCrud, bad };
