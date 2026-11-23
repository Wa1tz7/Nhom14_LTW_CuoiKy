const router = require('express').Router();

const { requireAuth, requireRole } = require('../middleware/auth');

const {
    generateBill,
    getBills,
    getBillById,
    payBill,
    deleteBill
} = require('../controllers/billsController');

router.use(requireAuth);

router.post('/generate', requireRole('landlord'), generateBill);

router.get('/', getBills);

router.get('/:id', getBillById);

router.patch('/:id/pay', requireRole('landlord'), payBill);

router.delete('/:id', requireRole('landlord'), deleteBill);

module.exports = router;