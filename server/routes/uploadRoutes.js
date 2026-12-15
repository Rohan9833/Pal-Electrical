const express = require('express');
const { admin } = require('../middleware/auth');
const { uploadSingle } = require('../middleware/upload');
const c = require('../controllers/uploadController');

const router = express.Router();
// Mounted at /api — admin upload + public image serving.
router.post('/admin/upload', ...admin, uploadSingle, c.uploadImage);
router.post('/admin/upload-signature', ...admin, c.uploadSignature);
router.get('/images/:id', c.serveImage);

module.exports = router;
