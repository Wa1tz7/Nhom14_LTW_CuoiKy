const mongoose = require('mongoose');

const maintenanceRequestSchema = new mongoose.Schema({
    room: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Room',
        required: true
    },
    tenant: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    description: {
        type: String,
        required: true,
        trim: true
    },
    imagePaths: {
        type: [String],
        default: []
    },
    status: {
        type: String,
        enum: ['new', 'in_progress', 'completed'],
        default: 'new'
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('MaintenanceRequest', maintenanceRequestSchema);