const mongoose = require('mongoose');
const Bill = require('../models/Bill');
const ownsBill = async (req, res, next) => {
    try {
        const billId = req.params.id;
        if (!mongoose.Types.ObjectId.isValid(billId)) {
            return res.status(400).json({ error: 'ID hóa đơn không hợp lệ' });
        }
        const bill = await Bill.findById(billId).populate({
            path: 'agreement',
            select: 'tenant room status monthlyRent'
        });
        if (!bill) {
            return res.status(404).json({ error: 'Không tìm thấy hóa đơn' });
        }
        const currentUserId = req.user?._id?.toString() || req.user?.id?.toString();
        const billTenantId = bill.agreement?.tenant?.toString();
        if (!billTenantId || billTenantId !== currentUserId) {
            return res.status(403).json({ error: 'Bạn không có quyền xem hóa đơn này' });
        }
        req.bill = bill;
        return next();
    } catch (err) {
        return next(err);
    }
};
module.exports = ownsBill;