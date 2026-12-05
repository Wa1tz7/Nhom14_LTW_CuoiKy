
const router = require('express').Router();

const { requireAuth, requireRole } = require('../middleware/auth');

const {
    bulkCreateReadings,
    getReadings,
    getReadingById,
    deleteReading
} = require('../controllers/readingsController');

router.use(requireAuth, requireRole('landlord'));

router.post('/bulk', bulkCreateReadings);
router.get('/', getReadings);
router.get('/:id', getReadingById);
router.delete('/:id', deleteReading);

module.exports = router;
