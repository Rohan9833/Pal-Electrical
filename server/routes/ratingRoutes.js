const express = require('express');
const { optionalAuth } = require('../middleware/auth');
const c = require('../controllers/ratingController');

const router = express.Router();
router.get('/', c.listRatings);
router.post('/', optionalAuth, c.createRating);

module.exports = router;
