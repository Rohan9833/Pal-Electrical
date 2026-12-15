const express = require('express');
const c = require('../controllers/productController');

const router = express.Router();
router.get('/', c.listProducts);
router.get('/:slug', c.getProduct);

module.exports = router;
