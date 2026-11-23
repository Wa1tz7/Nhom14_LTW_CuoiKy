const mongoose = require('mongoose');

const propertySchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    address: {
        type: String,
        required: true,
        trim: true
    },
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    electricityRate: {
        type: Number,
        required: true,
        min: 0,
        validate: Number.isSafeInteger
    },
    waterRate: {
        type: Number,
        required: true,
        min: 0,
        validate: Number.isSafeInteger
    },
    serviceFee: {
        type: Number,
        required: true,
        min: 0,
        validate: Number.isSafeInteger
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Property', propertySchema);
