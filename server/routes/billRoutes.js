const express = require('express');
const { admin } = require('../middleware/auth');
const c = require('../controllers/billController');

// Mounted at /api/admin/bills — next-invoice-no must stay before /:id.
const router = express.Router();
router.get('/next-invoice-no', ...admin, c.nextInvoiceNumber);
router.get('/', ...admin, c.listBills);
router.get('/:id', ...admin, c.getBill);
router.post('/', ...admin, c.createBill);
router.put('/:id', ...admin, c.updateBill);
router.delete('/:id', ...admin, c.deleteBill);

module.exports = router;
