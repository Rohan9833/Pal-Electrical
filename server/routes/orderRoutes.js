const express = require('express');
const { auth, optionalAuth } = require('../middleware/auth');
const c = require('../controllers/orderController');

const router = express.Router();
router.post('/', optionalAuth, c.createOrder);
router.get('/my', auth, c.myOrders);
router.post('/guest-status', optionalAuth, c.guestOrderStatus);
router.post('/bill', optionalAuth, c.customerBill);

module.exports = router;
