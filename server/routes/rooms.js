const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Room = require('../models/Room');
const Property = require('../models/Property');
const { requireAuth, requireRole } = require('../middleware/auth');

const isNonNegativeInteger = (value) =>
    (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
    Number.isSafeInteger(Number(value)) &&
    Number(value) >= 0;

// Toàn bộ route /rooms của chủ trọ yêu cầu đăng nhập và có role landlord
router.use(requireAuth, requireRole('landlord'));

// Helper kiểm tra ObjectId hợp lệ
const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

// 1. GET /api/rooms
// Danh sách phòng thuộc các nhà trọ của chủ trọ đang đăng nhập
// Hỗ trợ lọc (property, status) và phân trang (page, limit) ở server
router.get('/', async (req, res, next) => {
    try {
        // Lấy danh sách ID các nhà trọ do chủ trọ này sở hữu
        const userProperties = await Property.find({ owner: req.user._id }).select('_id');
        const propertyIds = userProperties.map(p => p._id);

        // Khởi tạo điều kiện truy vấn (luôn giới hạn trong các nhà của chính mình)
        const query = { property: { $in: propertyIds } };

        // Lọc theo nhà trọ cụ thể nếu có truyền query param
        if (req.query.property) {
            if (!isValidObjectId(req.query.property)) {
                return res.status(400).json({ error: 'Định dạng ID nhà trọ không hợp lệ' });
            }
            // Đảm bảo nhà trọ này nằm trong danh sách sở hữu của chủ trọ
            const isOwned = propertyIds.some(id => id.toString() === req.query.property);
            if (!isOwned) {
                return res.status(403).json({ error: 'Bạn không sở hữu nhà trọ này' });
            }
            query.property = req.query.property;
        }

        // Lọc theo trạng thái phòng (vacant | occupied | under_repair)
        if (req.query.status) {
            query.status = req.query.status;
        }

        // Phân trang
        const page = parseInt(req.query.page, 10) || 1;
        const limit = parseInt(req.query.limit, 10) || 10;
        const skip = (page - 1) * limit;

        const [rooms, total] = await Promise.all([
            Room.find(query)
                .populate('property', 'name address')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            Room.countDocuments(query)
        ]);

        // Quy ước response danh sách có phân trang: { data: [], page, limit, total }
        res.status(200).json({
            data: rooms,
            page,
            limit,
            total
        });
    } catch (error) {
        next(error);
    }
});

// 2. GET /api/rooms/:id
// Xem chi tiết một phòng
router.get('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({ error: 'Định dạng ID phòng không hợp lệ' });
        }

        const room = await Room.findById(id).populate('property');

        if (!room) {
            return res.status(404).json({ error: 'Không tìm thấy phòng' });
        }

        // Phân quyền: Kiểm tra Property.owner = người đăng nhập
        if (room.property.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Bạn không có quyền truy cập phòng này' });
        }

        res.status(200).json({
            data: room
        });
    } catch (error) {
        next(error);
    }
});

// 3. POST /api/rooms
// Thêm phòng mới vào một nhà trọ
router.post('/', async (req, res, next) => {
    try {
        const { name, property, rent, area, status, description } = req.body;

        if (!name || !property || rent === undefined || area === undefined) {
            return res.status(400).json({
                error: 'Vui lòng cung cấp đầy đủ: name (tên phòng), property (nhà trọ), rent (giá thuê), area (diện tích)'
            });
        }

        if (status === 'occupied') {
            return res.status(400).json({
                error: 'Không thể tạo phòng với trạng thái occupied. Trạng thái này được cập nhật tự động khi lập hợp đồng.'
            });
        }

        if (status !== undefined && !['vacant', 'under_repair'].includes(status)) {
            return res.status(400).json({ error: 'Trạng thái phòng không hợp lệ' });
        }

        if (!isValidObjectId(property)) {
            return res.status(400).json({ error: 'Định dạng ID nhà trọ không hợp lệ' });
        }

        // Kiểm tra quyền sở hữu nhà trọ này
        const targetProperty = await Property.findById(property);
        if (!targetProperty) {
            return res.status(404).json({ error: 'Không tìm thấy nhà trọ' });
        }

        if (targetProperty.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Bạn không sở hữu nhà trọ này để thêm phòng' });
        }

        if (!isNonNegativeInteger(rent)) {
            return res.status(400).json({ error: 'Giá thuê phải là số nguyên không âm' });
        }

        if (Number(area) <= 0) {
            return res.status(400).json({ error: 'Diện tích phải > 0' });
        }

        // Kiểm tra trùng tên phòng trong cùng 1 nhà trọ
        const existingRoom = await Room.findOne({ property, name: name.trim() });
        if (existingRoom) {
            return res.status(409).json({ error: `Phòng '${name.trim()}' đã tồn tại trong nhà trọ này` });
        }

        const newRoom = await Room.create({
            name: name.trim(),
            property,
            rent: Number(rent),
            area: Number(area),
            status: status ?? 'vacant',
            description: description ? description.trim() : ''
        });

        // Response tạo mới theo quy ước: 201 Created và { data: {...} }
        res.status(201).json({
            data: newRoom
        });
    } catch (error) {
        next(error);
    }
});

// 4. PATCH /api/rooms/:id
// Cập nhật thông tin phòng, đổi trạng thái
router.patch('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({ error: 'Định dạng ID phòng không hợp lệ' });
        }

        const room = await Room.findById(id).populate('property');

        if (!room) {
            return res.status(404).json({ error: 'Không tìm thấy phòng' });
        }

        // Kiểm tra quyền sở hữu nhà chứa phòng này
        if (room.property.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Bạn không có quyền chỉnh sửa phòng này' });
        }

        const { name, rent, area, status, description } = req.body;

        // Nếu đổi tên phòng, kiểm tra xem có bị trùng trong cùng nhà trọ không
        if (name && name.trim() !== room.name) {
            const duplicate = await Room.findOne({ property: room.property._id, name: name.trim() });
            if (duplicate) {
                return res.status(409).json({ error: `Phòng '${name.trim()}' đã tồn tại trong nhà trọ này` });
            }
            room.name = name.trim();
        }

        if (rent !== undefined) {
            if (!isNonNegativeInteger(rent)) {
                return res.status(400).json({ error: 'Giá thuê phải là số nguyên không âm' });
            }
            room.rent = Number(rent);
        }

        if (area !== undefined) {
            if (Number(area) <= 0) {
                return res.status(400).json({ error: 'Diện tích phải > 0' });
            }
            room.area = Number(area);
        }

        if (description !== undefined) {
            room.description = description.trim();
        }

        // Luật nghiệp vụ trạng thái phòng:
        // - Trạng thái occupied do Hợp đồng tự động kích hoạt khi tạo, không cho phép đổi thủ công.
        // - Không cho phép chủ trọ tự ý chuyển trạng thái sang occupied hoặc đổi occupied sang vacant thủ công.
        // - Phòng đang có hợp đồng active không được chuyển sang under_repair (B kiểm tra ở PATCH /rooms).
        if (status && status !== room.status) {
            if (status === 'occupied') {
                return res.status(400).json({
                    error: 'Không được tự ý đổi phòng sang trạng thái đang thuê (occupied). Trạng thái này được cập nhật tự động khi lập hợp đồng.'
                });
            }

            if (room.status === 'occupied' && status === 'vacant') {
                return res.status(400).json({
                    error: 'Không được tự ý đổi phòng từ đang thuê (occupied) sang còn trống (vacant). Vui lòng kết thúc hợp đồng để chuyển trạng thái.'
                });
            }

            if (status === 'under_repair') {
                const agreementCollection = mongoose.connection.collection('agreements');
                const activeAgreement = await agreementCollection.findOne({
                    room: room._id,
                    status: 'active'
                });

                if (activeAgreement) {
                    return res.status(409).json({
                        error: 'Phòng đang có hợp đồng active, không thể chuyển sang trạng thái đang sửa chữa (under_repair)'
                    });
                }
            }

            // Chỉ cho phép chuyển đổi hợp lệ giữa vacant và under_repair
            if (!['vacant', 'under_repair'].includes(status)) {
                return res.status(400).json({ error: 'Trạng thái phòng cập nhật không hợp lệ' });
            }

            room.status = status;
        }

        const updatedRoom = await room.save();

        res.status(200).json({
            data: updatedRoom
        });
    } catch (error) {
        next(error);
    }
});

// 5. DELETE /api/rooms/:id
// Xóa phòng (Quy ước: Không xóa Phòng đã có hợp đồng)
router.delete('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({ error: 'Định dạng ID phòng không hợp lệ' });
        }

        const room = await Room.findById(id).populate('property');

        if (!room) {
            return res.status(404).json({ error: 'Không tìm thấy phòng' });
        }

        // Kiểm tra quyền sở hữu
        if (room.property.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Bạn không có quyền xóa phòng này' });
        }

        // Quy ước: Không xóa Property/Room đã có hợp đồng
        const agreementCollection = mongoose.connection.collection('agreements');
        const countAgreements = await agreementCollection.countDocuments({
            room: room._id
        });

        if (countAgreements > 0) {
            return res.status(409).json({
                error: 'Không thể xóa phòng đã từng phát sinh hợp đồng'
            });
        }

        await Room.findByIdAndDelete(id);

        res.status(200).json({
            data: { message: 'Đã xóa phòng thành công' }
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
