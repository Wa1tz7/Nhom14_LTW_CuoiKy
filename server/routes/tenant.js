const express = require('express');
const router = express.Router();
const Agreement = require('../models/Agreement');
const Bill = require('../models/Bill');
const { requireAuth, requireRole } = require('../middleware/auth');
const ownsBill = require('../middleware/ownsBill');

const getCurrentUserId = (req) => req.user?._id || req.user?.id;
// Lấy thông tin phòng hiện tại của tenant dựa trên hợp đồng đang có hiệu lực.
router.get('/room', requireAuth, requireRole('tenant'), async (req, res, next) => {
  try {
    const activeAgreement = await Agreement.findOne({
      tenant: getCurrentUserId(req),
      status: 'active'
    }).populate({
      path: 'room',
      populate: {
        path: 'property',
        select: 'name address electricityRate waterRate serviceFee'
      }
    });
    if (!activeAgreement || !activeAgreement.room) {
      return res.status(200).json({ data: null });
    }
    return res.status(200).json({ data: activeAgreement.room });
  } catch (err) {
    return next(err);
  }
});
//Lấy thông tin hợp đồng hiện tại của tenant.
router.get('/agreement', requireAuth, requireRole('tenant'), async (req, res, next) => {
  try {
    const activeAgreement = await Agreement.findOne({
      tenant: getCurrentUserId(req),
      status: 'active'
    })
      .populate('room', 'name rent area status')
      .populate('tenant', 'name email');
    if (!activeAgreement) {
      return res.status(200).json({ data: null });
    }
    return res.status(200).json({ data: activeAgreement });
  } catch (err) {
    return next(err);
  }
});
// Lấy danh sách hóa đơn của tenant.
router.get('/bills', requireAuth, requireRole('tenant'), async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
    const skip = (page - 1) * limit;
    const agreements = await Agreement.find({ tenant: getCurrentUserId(req) }).select('_id');
    const agreementIds = agreements.map((a) => a._id);
    const filter = { agreement: { $in: agreementIds } };
    if (req.query.status && ['unpaid', 'paid'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.month) {
      filter.month = req.query.month;
    }
    const [bills, total] = await Promise.all([
      Bill.find(filter)
        .populate('room', 'name')
        .sort({ month: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Bill.countDocuments(filter)
    ]);
    return res.status(200).json({ data: bills, page, limit, total });
  } catch (err) {
    return next(err);
  }
});
// Lấy chi tiết hóa đơn theo ID, kiểm tra quyền sở hữu trước khi trả dữ liệu.
router.get('/bills/:id', requireAuth, requireRole('tenant'), ownsBill, async (req, res, next) => {
  try {
    const billDetail = await Bill.findById(req.bill._id)
      .populate('room', 'name rent area')
      .populate('agreement', 'startDate endDate status monthlyRent');
    return res.status(200).json({ data: billDetail });
  } catch (err) {
    return next(err);
  }
});
module.exports = router;