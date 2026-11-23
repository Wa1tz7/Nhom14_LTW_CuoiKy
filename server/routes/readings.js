
const router = require('express').Router();

const { requireAuth, requireRole } = require('../middleware/auth');

const {
    createBulkReadings,
    getReadings,
    getReadingById,
    deleteReading
} = require('../controllers/readingsController');

router.use(requireAuth, requireRole('landlord'));

router.post('/bulk', createBulkReadings);
router.get('/', getReadings);
router.get('/:id', getReadingById);
router.delete('/:id', deleteReading);

module.exports = router;
