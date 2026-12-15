const express = require('express');
const { admin } = require('../middleware/auth');
const c = require('../controllers/mediaImageController');

// Mounted at /api/admin/media-images — resolve must stay before /:id.
const router = express.Router();
router.get('/resolve', ...admin, c.resolveMediaImage);
router.get('/', ...admin, c.listMediaImages);
router.post('/', ...admin, c.createMediaImage);
router.put('/:id', ...admin, c.renameMediaImage);
router.delete('/:id', ...admin, c.deleteMediaImage);

module.exports = router;
