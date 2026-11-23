

const errorHandler = (err, req, res, next) => {
    // 1. Mongoose bad ObjectId / CastError
    if (err.name === 'CastError') {
        return res.status(400).json({
            error: `Định dạng ID không hợp lệ: ${err.value}`
        });
    }

    // 2. Mongoose duplicate key error (mã lỗi E11000)
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue || {})[0] || 'dữ liệu';
        return res.status(409).json({
            error: `Dữ liệu '${field}' đã tồn tại trong hệ thống (xung đột dữ liệu)`
        });
    }

    // 3. Mongoose Validation Error (thiếu trường bắt buộc, giá trị không hợp lệ)
    if (err.name === 'ValidationError') {
        const messages = Object.values(err.errors).map(val => val.message);
        return res.status(400).json({
            error: messages.join(', ')
        });
    }

    // 4. Lỗi có gán statusCode cụ thể hoặc lỗi hệ thống 500
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({
        error: err.message || 'Lỗi máy chủ nội bộ'
    });
};

module.exports = errorHandler;
