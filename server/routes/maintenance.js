const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const path = require('path');

const MaintenanceRequest = require('../models/MaintenanceRequest');
const Agreement = require('../models/Agreement');
const Property = require('../models/Property');
const Room = require('../models/Room');
const { requireAuth, requireRole } = require('../middleware/auth');
const { uploadMaintenanceImages, cleanupFiles } = require('../middleware/upload');

const getUserId = (req) => req.user?._id || req.user?.id;
const VALID_STATUSES = ['new', 'in_progress', 'completed'];

const resolveUploadedFiles = (req) => {
  if (Array.isArray(req.files) && req.files.length > 0) {
    return req.files;
  }
  if (Array.isArray(req.imagePaths) && req.imagePaths.length > 0) {
    return req.imagePaths.map((imgPath) => ({
      path: path.join(__dirname, '..', String(imgPath).replace(/^\/+/, ''))
    }));
  }
  return [];
};

// POST /api/maintenance - Tenant gửi yêu cầu bảo trì kèm ảnh từ hợp đồng active
router.post(
  '/',
  requireAuth,
  requireRole('tenant'),
  uploadMaintenanceImages,
  async (req, res, next) => {
    const uploadedDiskFiles = resolveUploadedFiles(req);

    try {
      const userId = getUserId(req);
      const { description } = req.body;

      if (!description || !description.trim()) {
        cleanupFiles(uploadedDiskFiles);
        return res.status(400).json({ error: 'Vui lòng nhập mô tả sự cố' });
      }

      // Server tự lấy room từ hợp đồng active của tenant, không tin roomId từ client
      const activeAgreement = await Agreement.findOne({
        tenant: userId,
        status: 'active'
      });

      if (!activeAgreement) {
        cleanupFiles(uploadedDiskFiles);
        return res.status(403).json({ error: 'Bạn chưa có hợp đồng thuê phòng hiệu lực' });
      }

      const imagePaths = Array.isArray(req.imagePaths) ? req.imagePaths : [];

      const request = await MaintenanceRequest.create({
        room: activeAgreement.room,
        tenant: userId,
        description: description.trim(),
        imagePaths,
        status: 'new'
      });

      return res.status(201).json({ data: request });
    } catch (err) {
      cleanupFiles(uploadedDiskFiles);
      return next(err);
    }
  }
);

// GET /api/maintenance/my - Tenant lấy danh sách yêu cầu bảo trì của chính mình
router.get('/my', requireAuth, requireRole('tenant'), async (req, res, next) => {
  try {
    const userId = getUserId(req);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 50));
    const skip = (page - 1) * limit;

    const filter = { tenant: userId };

    if (req.query.status !== undefined && req.query.status !== '') {
      if (!VALID_STATUSES.includes(req.query.status)) {
        return res.status(400).json({ error: 'Trạng thái lọc không hợp lệ' });
      }
      filter.status = req.query.status;
    }

    const [items, total] = await Promise.all([
      MaintenanceRequest.find(filter)
        .populate('room', 'name property')
        .populate('tenant', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      MaintenanceRequest.countDocuments(filter)
    ]);

    return res.status(200).json({ data: items, page, limit, total });
  } catch (err) {
    return next(err);
  }
});

// GET /api/maintenance - Tenant xem của mình; Landlord xem của nhà mình
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const userId = getUserId(req);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const filter = {};

    if (req.user.role === 'tenant') {
      filter.tenant = userId;
    } else if (req.user.role === 'landlord') {
      const ownedProperties = await Property.find({ owner: userId }).select('_id');
      const propertyIds = ownedProperties.map((p) => p._id);

      const ownedRooms = await Room.find({ property: { $in: propertyIds } }).select('_id');
      const roomIds = ownedRooms.map((r) => r._id);

      filter.room = { $in: roomIds };
    } else {
      return res.status(403).json({ error: 'Không có quyền truy cập' });
    }

    if (req.query.status !== undefined && req.query.status !== '') {
      if (!VALID_STATUSES.includes(req.query.status)) {
        return res.status(400).json({ error: 'Trạng thái lọc không hợp lệ' });
      }
      filter.status = req.query.status;
    }

    const [items, total] = await Promise.all([
      MaintenanceRequest.find(filter)
        .populate('room', 'name property')
        .populate('tenant', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      MaintenanceRequest.countDocuments(filter)
    ]);

    return res.status(200).json({ data: items, page, limit, total });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/maintenance/:id/status - Landlord cập nhật trạng thái tuần tự new -> in_progress -> completed
router.patch(
  '/:id/status',
  requireAuth,
  requireRole('landlord'),
  async (req, res, next) => {
    try {
      const userId = getUserId(req);
      const { id } = req.params;
      const { status: nextStatus } = req.body;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'ID yêu cầu bảo trì không hợp lệ' });
      }

      if (!VALID_STATUSES.includes(nextStatus)) {
        return res.status(400).json({ error: 'Trạng thái cập nhật không hợp lệ' });
      }

      const maintenance = await MaintenanceRequest.findById(id).populate({
        path: 'room',
        populate: { path: 'property', select: 'owner' }
      });

      if (!maintenance) {
        return res.status(404).json({ error: 'Không tìm thấy yêu cầu bảo trì' });
      }

      const ownerId = maintenance.room?.property?.owner?.toString();
      if (!ownerId || ownerId !== String(userId)) {
        return res.status(403).json({ error: 'Bạn không có quyền xử lý yêu cầu của nhà trọ khác' });
      }

      const allowedTransitions = {
        new: 'in_progress',
        in_progress: 'completed'
      };

      if (allowedTransitions[maintenance.status] !== nextStatus) {
        return res.status(409).json({
          error: `Không thể chuyển trạng thái từ '${maintenance.status}' sang '${nextStatus}'`
        });
      }

      maintenance.status = nextStatus;
      await maintenance.save();

      return res.status(200).json({ data: maintenance });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;