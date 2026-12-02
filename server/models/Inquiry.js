const mongoose = require('mongoose');

const inquirySchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, match: /^(0|\+84)\d{9}$/ },
    email: { type: String, trim: true, lowercase: true, default: '' },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null }
}, {
    timestamps: true
});

inquirySchema.index({ room: 1, createdAt: -1 });

module.exports = mongoose.model('Inquiry', inquirySchema);
