const express = require('express');
const mongoose = require('mongoose');
const Property = require('../models/Property');
const Room = require('../models/Room');
const Bill = require('../models/Bill');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireRole('landlord'));

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

const ROOM_COLL = Room.collection.name;
const PROPERTY_COLL = Property.collection.name;

function billsOfOwner(ownerId, firstMatch) {
    return [
        { $match: firstMatch },
        { $lookup: { from: ROOM_COLL, localField: 'room', foreignField: '_id', as: 'roomDoc' } },
        { $unwind: '$roomDoc' },
        { $lookup: { from: PROPERTY_COLL, localField: 'roomDoc.property', foreignField: '_id', as: 'propertyDoc' } },
        { $unwind: '$propertyDoc' },
        { $match: { 'propertyDoc.owner': ownerId } }
    ];
}

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

router.get('/vacant', async (req, res, next) => {
    try {
        const properties = await Property.find({ owner: req.user._id }).select('_id');
        const rooms = await Room.find({
            property: { $in: properties.map((p) => p._id) },
            status: 'vacant'
        })
            .populate('property', 'name')
            .sort({ property: 1, name: 1 })
            .lean();

        res.status(200).json({ data: { total: rooms.length, rooms } });
    } catch (error) {
        next(error);
    }
});

router.get('/outstanding', async (req, res, next) => {
    try {
        const rows = await Bill.aggregate([
            ...billsOfOwner(toObjectId(req.user._id), { status: 'unpaid' }),
            {
                $group: {
                    _id: '$room',
                    roomName: { $first: '$roomDoc.name' },
                    propertyName: { $first: '$propertyDoc.name' },
                    totalDebt: { $sum: '$totalAmount' },
                    billCount: { $sum: 1 },
                    months: { $push: '$month' }
                }
            },
            { $sort: { totalDebt: -1, roomName: 1 } },
            { $project: { _id: 0, room: '$_id', roomName: 1, propertyName: 1, totalDebt: 1, billCount: 1, months: 1 } }
        ]);

        res.status(200).json({ data: rows, total: rows.length });
    } catch (error) {
        next(error);
    }
});

router.get('/revenue', async (req, res, next) => {
    try {
        const { month } = req.query;
        if (month !== undefined && (typeof month !== 'string' || !MONTH_RE.test(month))) {
            return res.status(400).json({ error: 'month phải có dạng YYYY-MM' });
        }

        const firstMatch = { status: 'paid' };
        if (month) firstMatch.month = month;

        const rows = await Bill.aggregate([
            ...billsOfOwner(toObjectId(req.user._id), firstMatch),
            { $group: { _id: '$month', revenue: { $sum: '$totalAmount' }, billCount: { $sum: 1 } } },
            { $sort: { _id: 1 } },
            { $project: { _id: 0, month: '$_id', revenue: 1, billCount: 1 } }
        ]);

        if (month) {
            return res.status(200).json({ data: rows[0] || { month, revenue: 0, billCount: 0 } });
        }
        res.status(200).json({ data: rows });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
