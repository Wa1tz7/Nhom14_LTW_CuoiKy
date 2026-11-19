const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const MaintenanceRequest = require('../models/MaintenanceRequest');
const Agreement = require('../models/Agreement');
const Property = require('../models/Property');
const Room = require('../models/Room');
const { requireAuth, requireRole } = require('../middleware/auth');
//Cấu hình Multer lưu ảnh vào server/uploads/
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../uploads'));
    },
    filename: (req, file, cb) => {
        const randomName = crypto.randomBytes(16).toString('hex');
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `${randomName}${ext}`);
    }
});
const fileFilter = (req, file, cb) => {
    if (file.mimetype === 'image/jpeg' || file.mimetype === 'image/png') {
        cb(null, true);
    } else {
        const err = new Error('Chỉ chấp nhận file ảnh định dạng JPG hoặc PNG');
        err.status = 400;
        cb(err, false);
    }
};
const upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 } 
});

//Tenant gửi yêu cầu bảo trì kèm ảnh
router.post(
    '/',
    requireAuth,
    requireRole('tenant'),
    upload.array('images', 5),
    async (req, res, next) => {
        try {
            const { description } = req.body;
            if (!description || !description.trim()) {
                return res.status(400).json({ error: 'Vui lòng nhập mô tả sự cố' });
            }
            const activeAgreement = await Agreement.findOne({
                tenant: req.user._id,
                status: 'active'
            });
            if (!activeAgreement) {
                return res.status(403).json({ error: 'Bạn chưa có hợp đồng thuê phòng hiệu lực' });
            }
            const imagePaths = req.files
                ? req.files.map(file => `/uploads/${file.filename}`)
                : [];
            const request = await MaintenanceRequest.create({
                room: activeAgreement.room,
                tenant: req.user._id,
                description: description.trim(),
                imagePaths,
                status: 'new'
            });
            return res.status(201).json({ data: request });
        } catch (err) {
            next(err);
        }
    }
);

//Tenant xem của mình; Landlord xem của nhà mình
router.get('/', requireAuth, async (req, res, next) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
        const skip = (page - 1) * limit;
        let filter = {};
        if (req.user.role === 'tenant') {
            filter.tenant = req.user._id;
        } else if (req.user.role === 'landlord') {
            const ownedProperties = await Property.find({ owner: req.user._id }).select('_id');
            const propertyIds = ownedProperties.map(p => p._id);
            const ownedRooms = await Room.find({ property: { $in: propertyIds } }).select('_id');
            const roomIds = ownedRooms.map(r => r._id);
            filter.room = { $in: roomIds };
        } else {
            return res.status(403).json({ error: 'Không có quyền truy cập' });
        }
        const [items, total] = await Promise.all([
            MaintenanceRequest.find(filter)
                .populate('room', 'name property')
                .populate('tenant', 'name email')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            MaintenanceRequest.countDocuments(filter)
        ]);
        return res.status(200).json({ data: items, page, limit, total });
    } catch (err) {
        next(err);
    }
});
//Landlord cập nhật trạng thái
router.patch(
    '/:id/status',
    requireAuth,
    requireRole('landlord'),
    async (req, res, next) => {
        try {
            const { id } = req.params;
            const { status: nextStatus } = req.body;
            if (!mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({ error: 'ID yêu cầu bảo trì không hợp lệ' });
            }
            const validStatuses = ['new', 'in_progress', 'completed'];
            if (!validStatuses.includes(nextStatus)) {
                return res.status(400).json({ error: 'Trạng thái cập nhật không hợp lệ' });
            }
            const maintenance = await MaintenanceRequest.findById(id).populate({
                path: 'room',
                populate: { path: 'property', select: 'owner' }
            });
            if (!maintenance) {
                return res.status(404).json({ error: 'Không tìm thấy yêu cầu bảo trì' });
            }
            const ownerId = maintenance.room?.property?.owner?.toString();
            if (ownerId !== req.user._id.toString()) {
                return res.status(403).json({ error: 'Bạn không có quyền xử lý yêu cầu của nhà trọ khác' });
            }
            const allowedTransitions = {
                new: 'in_progress',
                in_progress: 'completed'
            };
            if (allowedTransitions[maintenance.status] !== nextStatus) {
                return res.status(409).json({
                    error: `Không thể chuyển trạng thái từ '${maintenance.status}' sang '${nextStatus}'`
                });
            }
            maintenance.status = nextStatus;
            await maintenance.save();
            return res.status(200).json({ data: maintenance });
        } catch (err) {
            next(err);
        }
    }
);
module.exports = router;