const express = require('express');
const c = require('../controllers/categoryController');

const router = express.Router();
router.get('/categories', c.listCategories);
router.get('/brands', c.listBrands);

module.exports = router;
