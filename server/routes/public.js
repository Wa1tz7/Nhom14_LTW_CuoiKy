const express = require('express');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const Room = require('../models/Room');
const Inquiry = require('../models/Inquiry');

const router = express.Router();


const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);
const PHONE_RE = /^(0|\+84)\d{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseNumber(value) {
    if (value === undefined || value === '') return undefined;
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : NaN;
}

const PUBLIC_ROOM_FIELDS = 'name rent area status description property';
const PUBLIC_PROPERTY_FIELDS = 'name address';

router.get('/rooms', async (req, res, next) => {
    try {
        const minRent = parseNumber(req.query.minRent);
        const maxRent = parseNumber(req.query.maxRent);
        const minArea = parseNumber(req.query.minArea);
        const maxArea = parseNumber(req.query.maxArea);

        if ([minRent, maxRent, minArea, maxArea].some(Number.isNaN)) {
            return res.status(400).json({ error: 'Bộ lọc giá và diện tích phải là số không âm' });
        }
        if (minRent !== undefined && maxRent !== undefined && minRent > maxRent) {
            return res.status(400).json({ error: 'Giá từ không được lớn hơn giá đến' });
        }
        if (minArea !== undefined && maxArea !== undefined && minArea > maxArea) {
            return res.status(400).json({ error: 'Diện tích từ không được lớn hơn diện tích đến' });
        }

      
        const query = { status: 'vacant' };
        if (minRent !== undefined || maxRent !== undefined) {
            query.rent = {};
            if (minRent !== undefined) query.rent.$gte = minRent;
            if (maxRent !== undefined) query.rent.$lte = maxRent;
        }
        if (minArea !== undefined || maxArea !== undefined) {
            query.area = {};
            if (minArea !== undefined) query.area.$gte = minArea;
            if (maxArea !== undefined) query.area.$lte = maxArea;
        }

        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

        const [rooms, total] = await Promise.all([
            Room.find(query)
                .select(PUBLIC_ROOM_FIELDS)
                .populate('property', PUBLIC_PROPERTY_FIELDS)
                .sort({ rent: 1, _id: 1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Room.countDocuments(query)
        ]);

        res.status(200).json({ data: rooms, page, limit, total });
    } catch (error) {
        next(error);
    }
});

router.get('/rooms/:id', async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!isValidObjectId(id)) {
            return res.status(400).json({ error: 'Định dạng ID phòng không hợp lệ' });
        }

        const room = await Room.findOne({ _id: id, status: 'vacant' })
            .select(PUBLIC_ROOM_FIELDS)
            .populate('property', PUBLIC_PROPERTY_FIELDS)
            .lean();

        if (!room) {
            return res.status(404).json({ error: 'Không tìm thấy phòng' });
        }

        res.status(200).json({ data: room });
    } catch (error) {
        next(error);
    }
});

const inquiryLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.INQUIRY_RATE_LIMIT) || 5, // tối đa 5 lần / 15 phút / IP
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Bạn gửi quá nhiều lần, vui lòng thử lại sau ít phút' }
});

const asText = (v) => (typeof v === 'string' ? v.trim() : '');

router.post('/inquiries', inquiryLimiter, async (req, res, next) => {
    try {
        const body = req.body || {};
        const name = asText(body.name);
        const phone = asText(body.phone);
        const email = asText(body.email);
        const message = asText(body.message);

        const errors = [];
        if (!name) errors.push('Vui lòng nhập họ tên');
        else if (name.length > 100) errors.push('Họ tên tối đa 100 ký tự');
        if (!PHONE_RE.test(phone)) errors.push('Số điện thoại không hợp lệ');
        if (email && !EMAIL_RE.test(email)) errors.push('Email không hợp lệ');
        if (!message) errors.push('Vui lòng nhập nội dung');
        else if (message.length > 1000) errors.push('Nội dung tối đa 1000 ký tự');

        let room = null;
        if (body.room !== undefined && body.room !== null && body.room !== '') {
            if (typeof body.room !== 'string' || !isValidObjectId(body.room)) {
                errors.push('Định dạng ID phòng không hợp lệ');
            } else {
                room = body.room;
            }
        }

        if (errors.length) {
            return res.status(400).json({ error: errors.join('; ') });
        }

        if (room && !(await Room.exists({ _id: room }))) {
            return res.status(404).json({ error: 'Không tìm thấy phòng' });
        }

        const inquiry = await Inquiry.create({ name, phone, email, message, room });
        res.status(201).json({ data: inquiry });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
