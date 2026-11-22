const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Property = require('../models/Property');
const Room = require('../models/Room');
const { requireAuth, requireRole } = require('../middleware/auth');

// Bảo vệ toàn bộ router: Chỉ Landlord đã đăng nhập mới được truy cập
router.use(requireAuth, requireRole('landlord'));

// Hàm phụ trợ kiểm tra ObjectId hợp lệ
const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

// 1. GET /api/properties
// Lấy danh sách nhà trọ thuộc sở hữu của chủ trọ đang đăng nhập
router.get('/', async (req, res, next) => {
    try {
        const properties = await Property.find({ owner: req.user._id }).sort({ createdAt: -1 });

        res.status(200).json({
            data: properties
        });
    } catch (error) {
        next(error);
    }
});

// 2. GET /api/properties/:id
// Xem chi tiết 1 nhà trọ (kiểm tra đúng chủ sở hữu)
router.get('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({ error: 'Định dạng ID nhà trọ không hợp lệ' });
        }

        const property = await Property.findById(id);

        if (!property) {
            return res.status(404).json({ error: 'Không tìm thấy nhà trọ' });
        }

        // Kiểm tra quyền sở hữu: Property.owner phải là người đăng nhập
        if (property.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Bạn không có quyền truy cập nhà trọ này' });
        }

        res.status(200).json({
            data: property
        });
    } catch (error) {
        next(error);
    }
});

// 3. POST /api/properties
// Tạo mới một nhà trọ
router.post('/', async (req, res, next) => {
    try {
        const { name, address, electricityRate, waterRate, serviceFee } = req.body;

        if (!name || !address || electricityRate === undefined || waterRate === undefined || serviceFee === undefined) {
            return res.status(400).json({ 
                error: 'Vui lòng cung cấp đầy đủ: name, address, electricityRate, waterRate, serviceFee' 
            });
        }

        if (Number(electricityRate) < 0 || Number(waterRate) < 0 || Number(serviceFee) < 0) {
            return res.status(400).json({ 
                error: 'Đơn giá điện, nước và phí dịch vụ phải là số không âm (>= 0)' 
            });
        }

        const newProperty = await Property.create({
            name: name.trim(),
            address: address.trim(),
            owner: req.user._id,
            electricityRate: Number(electricityRate),
            waterRate: Number(waterRate),
            serviceFee: Number(serviceFee)
        });

        // Response tạo mới theo quy ước: 201 Created và { data: {...} }
        res.status(201).json({
            data: newProperty
        });
    } catch (error) {
        next(error);
    }
});

// 4. PATCH /api/properties/:id
// Cập nhật thông tin nhà trọ / đơn giá
router.patch('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({ error: 'Định dạng ID nhà trọ không hợp lệ' });
        }

        const property = await Property.findById(id);

        if (!property) {
            return res.status(404).json({ error: 'Không tìm thấy nhà trọ' });
        }

        if (property.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Bạn không có quyền chỉnh sửa nhà trọ này' });
        }

        const { name, address, electricityRate, waterRate, serviceFee } = req.body;

        if (name !== undefined) property.name = name.trim();
        if (address !== undefined) property.address = address.trim();

        if (electricityRate !== undefined) {
            if (Number(electricityRate) < 0) {
                return res.status(400).json({ error: 'Đơn giá điện phải >= 0' });
            }
            property.electricityRate = Number(electricityRate);
        }

        if (waterRate !== undefined) {
            if (Number(waterRate) < 0) {
                return res.status(400).json({ error: 'Đơn giá nước phải >= 0' });
            }
            property.waterRate = Number(waterRate);
        }

        if (serviceFee !== undefined) {
            if (Number(serviceFee) < 0) {
                return res.status(400).json({ error: 'Phí dịch vụ phải >= 0' });
            }
            property.serviceFee = Number(serviceFee);
        }

        const updatedProperty = await property.save();

        res.status(200).json({
            data: updatedProperty
        });
    } catch (error) {
        next(error);
    }
});

// 5. DELETE /api/properties/:id
// Xóa nhà trọ (Quy ước: Không xóa Property đã có hợp đồng)
router.delete('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({ error: 'Định dạng ID nhà trọ không hợp lệ' });
        }

        const property = await Property.findById(id);

        if (!property) {
            return res.status(404).json({ error: 'Không tìm thấy nhà trọ' });
        }

        if (property.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Bạn không có quyền xóa nhà trọ này' });
        }

        // Lấy danh sách các phòng thuộc nhà trọ này
        const rooms = await Room.find({ property: id }).select('_id');
        const roomIds = rooms.map(r => r._id);

        // Kiểm tra xem đã có hợp đồng nào liên kết với các phòng này chưa
        const agreementCollection = mongoose.connection.collection('agreements');
        const countAgreements = await agreementCollection.countDocuments({
            room: { $in: roomIds }
        });

        if (countAgreements > 0) {
            return res.status(409).json({ 
                error: 'Không thể xóa nhà trọ đã có phòng phát sinh hợp đồng' 
            });
        }

        // Xóa các phòng thuộc nhà và xóa nhà trọ
        await Room.deleteMany({ property: id });
        await Property.findByIdAndDelete(id);

        res.status(200).json({
            data: { message: 'Đã xóa nhà trọ thành công' }
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
