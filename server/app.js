const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
require('dotenv').config();

if (!process.env.JWT_SECRET?.trim()) {
    console.error('JWT_SECRET chưa được cấu hình trong biến môi trường (.env). Server sẽ dừng.');
    process.exit(1);
}

const connectDB = require('./config/db');
const errorHandler = require('./middleware/error');

const app = express();

connectDB();

app.use(
    helmet({
        crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
);
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
    '/uploads',
    (req, res, next) => {
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        next();
    },
    express.static(path.join(__dirname, 'uploads'))
);

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/properties', require('./routes/properties'));
app.use('/api/rooms', require('./routes/rooms'));
app.use('/api/agreements', require('./routes/agreements'));
app.use('/api/readings', require('./routes/readings'));
app.use('/api/bills', require('./routes/bill'));
app.use('/api/tenant', require('./routes/tenant'));
app.use('/api/maintenance', require('./routes/maintenance'));
app.use('/api/public', require('./routes/public'));
app.use('/api/inquiries', require('./routes/inquiries'));
app.use('/api/dashboard', require('./routes/dashboard'));

app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'OK', message: 'API Server is running smoothly' });
});

app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API không tồn tại' });
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

module.exports = app;