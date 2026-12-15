const express = require('express');
const c = require('../controllers/bannerController');

const router = express.Router();
router.get('/', c.listBanners);
router.get('/:id', c.getBanner);

module.exports = router;
