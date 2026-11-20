const mongoose = require('mongoose');

const isNonNegInt = {
    validator: Number.isInteger,
    message: '{PATH} phải là số nguyên'
};

const agreementSchema = new mongoose.Schema({
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date },                       
    status: { type: String, enum: ['active', 'ended'], default: 'active' },
    monthlyRent: { type: Number, required: true, min: 0 },  
    initialElectricity: { type: Number, required: true, min: 0, validate: isNonNegInt },
    initialWater: { type: Number, required: true, min: 0, validate: isNonNegInt }
}, { timestamps: true });

agreementSchema.index(
    { room: 1 },
    { unique: true, partialFilterExpression: { status: 'active' } }
);
agreementSchema.index({ tenant: 1, status: 1 });

module.exports = mongoose.model('Agreement', agreementSchema);