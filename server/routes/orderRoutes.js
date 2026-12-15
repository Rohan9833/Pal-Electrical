const express = require('express');
const { auth, optionalAuth } = require('../middleware/auth');
const c = require('../controllers/orderController');

const router = express.Router();
router.post('/', optionalAuth, c.createOrder);
router.get('/my', auth, c.myOrders);

module.exports = router;
