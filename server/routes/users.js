const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { requireAuth, requireRole } = require('../middleware/auth');

// @route   GET /api/users/tenants/search?email=
// @desc    Chủ trọ tìm kiếm người thuê (tenant) theo email để lập hợp đồng
// @access  Private (Chỉ Landlord đã đăng nhập)
router.get('/tenants/search', requireAuth, requireRole('landlord'), async (req, res, next) => {
    try {
        const { email } = req.query;

        // Bắt buộc phải có email trong query param
        if (!email || email.trim() === '') {
            return res.status(400).json({ error: 'Vui lòng cung cấp email cần tìm kiếm' });
        }

        const searchEmail = email.toLowerCase().trim();

        // Thoát các ký tự đặc biệt của regex theo quy tắc bảo mật (chống ReDoS / regex injection)
        const escapedEmail = searchEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        // Tìm kiếm các user:
        // - Vai trò: role = 'tenant'
        // - Email khớp chính xác hoặc khớp tiền tố
        const tenants = await User.find({
            role: 'tenant',
            email: { $regex: `^${escapedEmail}`, $options: 'i' }
        })
        .select('_id name email') // Quy ước: Chỉ trả id, name, email
        .limit(10); // Giới hạn số lượng kết quả

        // Response theo đúng quy ước danh sách: { data: [...] }
        res.status(200).json({
            data: tenants
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
