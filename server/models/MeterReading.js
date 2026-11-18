const mongoose = require('mongoose');

const intField = {
    type: Number,
    required: true,
    min: 0,
    validate: { validator: Number.isInteger, message: '{PATH} phải là số nguyên' }
};

const meterReadingSchema = new mongoose.Schema({
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    month: {
        type: String,
        required: true,
        match: [/^\d{4}-(0[1-9]|1[0-2])$/, 'month phải có dạng YYYY-MM']
    },
    electricityOld: intField,
    electricityNew: intField,
    waterOld: intField,
    waterNew: intField
}, { timestamps: true });

meterReadingSchema.pre('validate', function () {
    if (this.electricityNew < this.electricityOld) {
        this.invalidate('electricityNew', 'Chỉ số điện mới không được nhỏ hơn số cũ');
    }
    if (this.waterNew < this.waterOld) {
        this.invalidate('waterNew', 'Chỉ số nước mới không được nhỏ hơn số cũ');
    }
});

meterReadingSchema.index({ room: 1, month: 1 }, { unique: true });

module.exports = mongoose.model('MeterReading', meterReadingSchema);