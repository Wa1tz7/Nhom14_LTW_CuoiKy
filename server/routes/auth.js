const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs'); // băm & so sánh mk 
const jwt = require('jsonwebtoken'); // xác thực token 
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

// Hàm tạo JWT token
const generateToken = (userId, role) => {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET chưa được cấu hình trong biến môi trường (.env)');
    }
    return jwt.sign(
        { id: userId, role },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
    );
};

// 1. POST /api/auth/register (Tạo tài khoản tenant, dùng bcrypt hash pass)
router.post('/register', async (req, res, next) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ error: 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu' });
        }

        const normalizedEmail = email.toLowerCase().trim();

        // Kiểm tra email trùng lặp
        const existingUser = await User.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res.status(409).json({ error: 'Email này đã được sử dụng' });
        }

        // Hash mật khẩu bằng bcrypt
        const salt = await bcrypt.genSalt(10); // tạo chuôix ngẫu nhiên  độ phức tạp 10 
        const passwordHash = await bcrypt.hash(password, salt); // trộn salt với pass băm 

        // Quy ước: Đăng ký công khai chỉ tạo tenant
        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            passwordHash,
            role: 'tenant'
        });

        const token = generateToken(user._id, user.role); // tả về client data && token truy cập 

        res.status(201).json({
            data: {
                user: {
                    _id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    createdAt: user.createdAt
                },
                token
            }
        });
    } catch (error) {
        next(error);
    }
});

// 2. POST /api/auth/login (So khớp pass, tạo và trả về JWT token)
router.post('/login', async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Vui lòng nhập email và mật khẩu' });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const user = await User.findOne({ email: normalizedEmail });
        if (!user) {
            return res.status(401).json({ error: 'Email hoặc mật khẩu không chính xác' });
        }

        // So khớp mật khẩu với passwordHash trong DB
        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
            return res.status(401).json({ error: 'Email hoặc mật khẩu không chính xác' });
        }

        const token = generateToken(user._id, user.role);

        // Không bao giờ trả passwordHash ra ngoài API
        res.status(200).json({
            data: {
                user: {
                    _id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role
                },
                token
            }
        });
    } catch (error) {
        next(error);
    }
});

router.get('/me', requireAuth, async (req, res) => {
    res.status(200).json({
        data: {
            user: req.user
        }
    });
});

module.exports = router;
