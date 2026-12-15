const express = require('express');
const productController = require('../controllers/productController');

// All API routes, mounted at /api in app.js (paths unchanged from before).
const router = express.Router();
router.use('/auth', require('./authRoutes'));
router.use('/', require('./categoryRoutes')); // /categories, /brands
router.use('/banners', require('./bannerRoutes'));
router.use('/products', require('./productRoutes'));
router.get('/search/suggestions', productController.searchSuggestions);
router.use('/orders', require('./orderRoutes'));
router.use('/ratings', require('./ratingRoutes'));
router.use('/admin/bills', require('./billRoutes'));
router.use('/admin/media-images', require('./mediaImageRoutes'));
router.use('/admin', require('./adminRoutes'));
router.use('/', require('./uploadRoutes')); // /admin/upload, /images/:id

module.exports = router;
