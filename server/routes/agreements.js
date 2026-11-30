
const router = require('express').Router();

const { requireAuth, requireRole } = require('../middleware/auth');

const {
    createAgreement,
    getAgreements,
    endAgreement
} = require('../controllers/agreementsController');

router.use(requireAuth, requireRole('landlord'));

router.post('/', createAgreement);

router.get('/', getAgreements);

router.patch('/:id/end', endAgreement);

module.exports = router;
