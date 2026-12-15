const express = require('express');
const { admin } = require('../middleware/auth');
const c = require('../controllers/adminController');
const products = require('../controllers/productController');
const categories = require('../controllers/categoryController');
const banners = require('../controllers/bannerController');
const ratings = require('../controllers/ratingController');

// Mounted at /api/admin — every route here is admin-only.
const router = express.Router();
router.use(...admin);

router.get('/dashboard', c.dashboard);
router.get('/alerts', c.alerts);
router.post('/orders/:id/acknowledge', c.acknowledgeOrder);
router.get('/orders', c.listOrders);
router.post('/orders/:id/status', c.updateOrderStatus);
router.delete('/orders/:id', c.deleteOrder);
router.get('/sales', c.salesReport);
router.get('/orders/:id', c.getOrder);

router.get('/products', products.adminListProducts);
router.post('/products', products.adminCreateProduct);
router.put('/products/:id', products.adminUpdateProduct);
router.post('/products/:id/variants', products.adminAddVariant);
router.put('/products/:id/variants/:variantId', products.adminUpdateVariant);
router.delete('/products/:id/variants/:variantId', products.adminDeleteVariant);
router.delete('/products/:id', products.adminDeleteProduct);
router.post('/products/:id/duplicate', products.adminDuplicateProduct);
router.post('/products/bulk-price', products.adminBulkPrice);
router.post('/products/bulk-import', products.adminBulkImport);

router.get('/categories', categories.adminListCategories);
router.post('/categories', categories.adminCreateCategory);
router.put('/categories/:id', categories.adminUpdateCategory);
router.delete('/categories/:id', categories.adminDeleteCategory);

router.get('/brands', categories.adminListBrands);
router.post('/brands', categories.adminCreateBrand);
router.put('/brands/:id', categories.adminUpdateBrand);
router.delete('/brands/:id', categories.adminDeleteBrand);

router.get('/banners', banners.adminListBanners);
router.post('/banners', banners.adminCreateBanner);
router.put('/banners/:id', banners.adminUpdateBanner);
router.delete('/banners/:id', banners.adminDeleteBanner);
router.post('/banners/:id/end', banners.adminEndBanner);

router.get('/customers', c.listCustomers);
router.put('/customers/:id', c.updateCustomer);
router.post('/customers/:id/reset-password', c.resetCustomerPassword);
router.post('/customers/:id/login-as', c.loginAsCustomer);

router.get('/ratings', ratings.adminListRatings);
router.delete('/ratings/:id', ratings.adminDeleteRating);

module.exports = router;
