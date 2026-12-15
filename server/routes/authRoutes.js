const express = require('express');
const { auth } = require('../middleware/auth');
const c = require('../controllers/authController');

const router = express.Router();
router.post('/register', c.register);
router.post('/login', c.login);
router.post('/google', c.googleLogin);
router.get('/me', auth, c.getMe);
router.put('/me', auth, c.updateMe);
router.post('/me/addresses', auth, c.addAddress);
router.delete('/me/addresses/:addressId', auth, c.deleteAddress);

module.exports = router;
