const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Property = require('../models/Property');
const Room = require('../models/Room');
const { requireAuth, requireRole } = require('../middleware/auth');

const isNonNegativeInteger = (value) =>
    (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
    Number.isSafeInteger(Number(value)) &&
    Number(value) >= 0;

router.use(requireAuth, requireRole('landlord'));

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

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

router.post('/', async (req, res, next) => {
    try {
        const { name, address, electricityRate, waterRate, serviceFee } = req.body;

        if (!name || !address || electricityRate === undefined || waterRate === undefined || serviceFee === undefined) {
            return res.status(400).json({
                error: 'Vui lòng cung cấp đầy đủ: name, address, electricityRate, waterRate, serviceFee'
            });
        }

        if (![electricityRate, waterRate, serviceFee].every(isNonNegativeInteger)) {
            return res.status(400).json({
                error: 'Đơn giá điện, nước và phí dịch vụ phải là số nguyên không âm (>= 0)'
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

        res.status(201).json({
            data: newProperty
        });
    } catch (error) {
        next(error);
    }
});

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
            if (!isNonNegativeInteger(electricityRate)) {
                return res.status(400).json({ error: 'Đơn giá điện phải là số nguyên không âm' });
            }
            property.electricityRate = Number(electricityRate);
        }

        if (waterRate !== undefined) {
            if (!isNonNegativeInteger(waterRate)) {
                return res.status(400).json({ error: 'Đơn giá nước phải là số nguyên không âm' });
            }
            property.waterRate = Number(waterRate);
        }

        if (serviceFee !== undefined) {
            if (!isNonNegativeInteger(serviceFee)) {
                return res.status(400).json({ error: 'Phí dịch vụ phải là số nguyên không âm' });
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

        const rooms = await Room.find({ property: id }).select('_id');
        const roomIds = rooms.map(r => r._id);

        const agreementCollection = mongoose.connection.collection('agreements');
        const countAgreements = await agreementCollection.countDocuments({
            room: { $in: roomIds }
        });

        if (countAgreements > 0) {
            return res.status(409).json({
                error: 'Không thể xóa nhà trọ đã có phòng phát sinh hợp đồng'
            });
        }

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
