const mongoose = require('mongoose');

const usageSchema = new mongoose.Schema({
    old: { type: Number, required: true, min: 0 },
    new: { type: Number, required: true, min: 0 },
    usage: { type: Number, required: true, min: 0 },
    rate: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 }
}, { _id: false });

const billSchema = new mongoose.Schema({
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    agreement: { type: mongoose.Schema.Types.ObjectId, ref: 'Agreement', required: true },
    month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    rentAmount: { type: Number, required: true, min: 0 },
    electricity: { type: usageSchema, required: true },
    water: { type: usageSchema, required: true },
    serviceAmount: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['unpaid', 'paid'], default: 'unpaid' },
    paidAt: { type: Date }
}, { timestamps: true });

billSchema.index({ room: 1, month: 1 }, { unique: true });
billSchema.index({ agreement: 1 });

module.exports = mongoose.model('Bill', billSchema);