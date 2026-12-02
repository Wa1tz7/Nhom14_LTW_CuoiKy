const mongoose = require('mongoose');
const Property = require('../models/Property');

// Middleware kiểm tra quyền sở hữu nhà trọ (Property.owner = req.user._id)
// Dùng để bảo vệ các thao tác của chủ trọ, đảm bảo chủ trọ này không can thiệp nhà/phòng của chủ trọ khác.
const checkPropertyOwner = async (req, res, next) => {
    try {
        // Lấy propertyId từ params (:propertyId hoặc :id) hoặc từ body (khi tạo phòng)
        const propertyId = req.params.propertyId || req.params.id || req.body.property;

        if (!propertyId) {
            return res.status(400).json({ error: 'Thiếu mã nhà trọ (property ID)' });
        }

        // Kiểm tra ObjectId hợp lệ tránh lỗi CastError chưa xử lý
        if (!mongoose.Types.ObjectId.isValid(propertyId)) {
            return res.status(400).json({ error: 'Định dạng ID nhà trọ không hợp lệ' });
        }

        const property = await Property.findById(propertyId);
        if (!property) {
            return res.status(404).json({ error: 'Không tìm thấy nhà trọ' });
        }

        // So sánh Property.owner với ID của user đang đăng nhập
        if (property.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Bạn không có quyền quản lý nhà trọ này' });
        }

        // Gắn property tìm được vào req để controller phía sau có thể tái sử dụng mà không cần query lại
        req.property = property;
        next();
    } catch (error) {
        next(error);
    }
};

module.exports = {
    checkPropertyOwner
};
