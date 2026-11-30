const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Middleware requireAuth: Đọc token JWT ở header Authorization: Bearer <token>, giải mã ra req.user
const requireAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Chưa đăng nhập hoặc thiếu token' });
        }

        const token = authHeader.split(' ')[1];
        if (!token) {
            return res.status(401).json({ error: 'Token không hợp lệ' });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({ error: 'JWT_SECRET chưa được cấu hình trên server' });
        }
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Tìm user và loại bỏ passwordHash trước khi gắn vào req.user
        const user = await User.findById(decoded.id).select('-passwordHash');
        if (!user) {
            return res.status(401).json({ error: 'Tài khoản không tồn tại' });
        }

        req.user = user;
        next();
    } catch (error) {
        if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            return res.status(401).json({ error: 'Token không hợp lệ hoặc đã hết hạn' });
        }
        next(error);
    }
};

// Middleware requireRole: Chặn nếu không phải vai trò được phép (ví dụ: 'landlord'), trả về 403
const requireRole = (...roles) => {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({ error: 'Không có quyền truy cập chức năng này' });
        }
        next();
    };
};

module.exports = {
    requireAuth,
    requireRole
};
