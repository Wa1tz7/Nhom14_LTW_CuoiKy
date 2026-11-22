const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Property = require('../models/Property');
const Room = require('../models/Room');
const { requireAuth, requireRole } = require('../middleware/auth');

// Tất cả các route /properties đều yêu cầu đăng nhập và phải có vai trò landlord
router.use(requireAuth, requireRole('landlord'));

// Helper kiểm tra ObjectId hợp lệ
const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

// @route   GET /api/properties
// @desc    Lấy danh sách tất cả nhà trọ của chính chủ trọ đang đăng nhập
// @access  Private (Landlord)
router.get('/', async (req, res, next) => {
    try {
        // Phân quyền: Lọc theo owner = req.user._id ở backend
        const properties = await Property.find({ owner: req.user._id }).sort({ createdAt: -1 });

        // Quy ước response danh sách: { data: [...] }
        res.status(200).json({
            data: properties
        });
    } catch (error) {
        next(error);
    }
});

// @route   GET /api/properties/:id
// @desc    Xem chi tiết 1 nhà trọ
// @access  Private (Landlord)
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

        // Phân quyền: Kiểm tra Property.owner = người đăng nhập
        if (property.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Bạn không có quyền truy cập nhà trọ này' });
        }

        // Quy ước response chi tiết: { data: {...} }
        res.status(200).json({
            data: property
        });
    } catch (error) {
        next(error);
    }
});

// @route   POST /api/properties
// @desc    Tạo mới một nhà trọ
// @access  Private (Landlord)
router.post('/', async (req, res, next) => {
    try {
        const { name, address, electricityRate, waterRate, serviceFee } = req.body;

        // Validate dữ liệu đầu vào bắt buộc
        if (!name || !address || electricityRate === undefined || waterRate === undefined || serviceFee === undefined) {
            return res.status(400).json({ 
                error: 'Vui lòng cung cấp đầy đủ: tên nhà, địa chỉ, đơn giá điện, đơn giá nước và phí dịch vụ' 
            });
        }

        // Validate số nguyên/số không âm >= 0
        if (Number(electricityRate) < 0 || Number(waterRate) < 0 || Number(serviceFee) < 0) {
            return res.status(400).json({ 
                error: 'Đơn giá điện, nước và phí dịch vụ phải là số không âm (>= 0)' 
            });
        }

        // Tạo mới với owner là chính user đang đăng nhập
        const newProperty = await Property.create({
            name: name.trim(),
            address: address.trim(),
            owner: req.user._id,
            electricityRate: Number(electricityRate),
            waterRate: Number(waterRate),
            serviceFee: Number(serviceFee)
        });

        // Quy ước response tạo mới: HTTP 201 và { data: {...} }
        res.status(201).json({
            data: newProperty
        });
    } catch (error) {
        next(error);
    }
});

// @route   PATCH /api/properties/:id
// @desc    Cập nhật thông tin nhà trọ / đơn giá
// @access  Private (Landlord)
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

        // Phân quyền: Kiểm tra đúng chủ sở hữu
        if (property.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Bạn không có quyền chỉnh sửa nhà trọ này' });
        }

        const { name, address, electricityRate, waterRate, serviceFee } = req.body;

        // Cập nhật các trường nếu có truyền lên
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

// @route   DELETE /api/properties/:id
// @desc    Xóa nhà trọ (Chỉ cho phép xóa khi nhà chưa có hợp đồng nào phát sinh)
// @access  Private (Landlord)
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

        // Phân quyền: Kiểm tra đúng chủ sở hữu
        if (property.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Bạn không có quyền xóa nhà trọ này' });
        }

        // Lấy tất cả các phòng thuộc nhà trọ này
        const rooms = await Room.find({ property: id }).select('_id');
        const roomIds = rooms.map(r => r._id);

        // Quy ước xóa dữ liệu: "Không xóa Property/Room đã có hợp đồng"
        // Kiểm tra an toàn xem có hợp đồng liên kết với các phòng này trong DB không
        const agreementCollection = mongoose.connection.collection('agreements');
        const countAgreements = await agreementCollection.countDocuments({
            room: { $in: roomIds }
        });

        if (countAgreements > 0) {
            return res.status(409).json({ 
                error: 'Không thể xóa nhà trọ đã có phòng phát sinh hợp đồng' 
            });
        }

        // Nếu chưa có hợp đồng, xóa tất cả các phòng thuộc nhà và xóa nhà trọ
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
