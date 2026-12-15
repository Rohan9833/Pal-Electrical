// wrap: async handler -> JSON error response. bad: 400 error helper.
const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((err) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});
const bad = (msg) => Object.assign(new Error(msg), { status: 400 });

module.exports = { wrap, bad };
