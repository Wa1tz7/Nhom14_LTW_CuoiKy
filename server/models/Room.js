const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    property: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Property',
        required: true
    },
    rent: {
        type: Number,
        required: true,
        min: 0
    },
    area: {
        type: Number,
        required: true,
        min: 0.1
    },
    status: {
        type: String,
        enum: ['vacant', 'occupied', 'under_repair'],
        default: 'vacant'
    },
    description: {
        type: String,
        trim: true,
        default: ''
    }
}, {
    timestamps: true
});

// Trong cùng 1 nhà trọ (property), tên/số phòng không được trùng nhau
roomSchema.index({ property: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Room', roomSchema);
