const express = require('express');
const Property = require('../models/Property');
const Room = require('../models/Room');
const Inquiry = require('../models/Inquiry');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireRole('landlord'));

router.get('/', async (req, res, next) => {
    try {
        const properties = await Property.find({ owner: req.user._id }).select('_id');
        const rooms = await Room.find({ property: { $in: properties.map((p) => p._id) } }).select('_id');

        const query = { room: { $in: rooms.map((r) => r._id) } };

        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

        const [inquiries, total] = await Promise.all([
            Inquiry.find(query)
                .populate({ path: 'room', select: 'name property', populate: { path: 'property', select: 'name' } })
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            Inquiry.countDocuments(query)
        ]);

        res.status(200).json({ data: inquiries, page, limit, total });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
