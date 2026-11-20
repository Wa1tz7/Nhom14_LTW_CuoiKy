
const router = require('express').Router();
const mongoose = require('mongoose');

const MeterReading = require('../models/MeterReading');
const Agreement = require('../models/Agreement');
const Room = require('../models/Room');
const Property = require('../models/Property');
const Bill = require('../models/Bill');

const { requireAuth, requireRole } = require('../middleware/auth');

const fail = (res, status, message) =>
    res.status(status).json({ error: message });

const isId = value =>
    typeof value === 'string' &&
    mongoose.Types.ObjectId.isValid(value);

const validMonth = month =>
    typeof month === 'string' &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(month);

const validNumber = value =>
    Number.isSafeInteger(value) && value >= 0;

const getUserId = req => req.user?._id || req.user?.id;

const monthBounds = month => {
    const [year, number] = month.split('-').map(Number);
    return {
        start: new Date(Date.UTC(year, number - 1, 1)),
        end: new Date(Date.UTC(year, number, 1))
    };
};

router.use(requireAuth, requireRole('landlord'));

router.post('/bulk', async (req, res, next) => {
    try {
        const { month, readings } = req.body;

        if (!validMonth(month)) {
            return fail(res, 400, 'Tháng phải có dạng YYYY-MM');
        }

        if (!Array.isArray(readings) || readings.length === 0) {
            return fail(res, 400, 'Danh sách readings không hợp lệ');
        }

        if (readings.length > 100) {
            return fail(res, 400, 'Tối đa 100 phòng mỗi lần nhập');
        }

        const results = [];
        const seen = new Set();
        const bounds = monthBounds(month);

        for (let index = 0; index < readings.length; index++) {
            const item = readings[index];
            const roomId = item?.roomId ?? null;

            try {
                if (!item || typeof item !== 'object' || Array.isArray(item)) {
                    throw { status: 400, message: 'Dòng không hợp lệ' };
                }

                const {
                    electricityOld,
                    electricityNew,
                    waterOld,
                    waterNew
                } = item;

                if (!isId(roomId)) {
                    throw { status: 400, message: 'roomId không hợp lệ' };
                }

                const key = roomId.toLowerCase();

                if (seen.has(key)) {
                    throw { status: 409, message: 'Phòng bị lặp trong danh sách' };
                }

                seen.add(key);

                if (![electricityOld, electricityNew, waterOld, waterNew]
                    .every(validNumber)) {
                    throw {
                        status: 400,
                        message: 'Chỉ số phải là số nguyên không âm'
                    };
                }

                if (electricityNew < electricityOld) {
                    throw {
                        status: 400,
                        message: 'Chỉ số điện mới nhỏ hơn chỉ số cũ'
                    };
                }

                if (waterNew < waterOld) {
                    throw {
                        status: 400,
                        message: 'Chỉ số nước mới nhỏ hơn chỉ số cũ'
                    };
                }

                const room = await Room.findById(roomId)
                    .populate('property', 'owner');

                if (!room) {
                    throw { status: 404, message: 'Không tìm thấy phòng' };
                }

                if (!room.property) {
                    throw { status: 409, message: 'Phòng thiếu thông tin nhà trọ' };
                }

                if (String(room.property.owner) !== String(getUserId(req))) {
                    throw { status: 403, message: 'Bạn không sở hữu phòng này' };
                }

                const agreement = await Agreement.findOne({
                    room: room._id,
                    startDate: { $lt: bounds.end },
                    $or: [
                        { endDate: null },
                        { endDate: { $gte: bounds.start } }
                    ]
                }).sort({ startDate: -1 });

                if (!agreement) {
                    throw {
                        status: 409,
                        message: 'Không có hợp đồng trong tháng này'
                    };
                }

                const hasBill = await Bill.exists({
                    room: room._id,
                    month
                });

                if (hasBill) {
                    throw {
                        status: 409,
                        message: 'Tháng này đã có hóa đơn'
                    };
                }

                const exists = await MeterReading.exists({
                    room: room._id,
                    month
                });

                if (exists) {
                    throw {
                        status: 409,
                        message: 'Phòng đã có chỉ số tháng này'
                    };
                }

                const previous = await MeterReading.findOne({
                    room: room._id,
                    month: { $lt: month },
                    createdAt: { $gte: agreement.createdAt }
                }).sort({ month: -1 });

                const expectedElectricityOld = previous
                    ? previous.electricityNew
                    : agreement.initialElectricity;

                const expectedWaterOld = previous
                    ? previous.waterNew
                    : agreement.initialWater;

                if (electricityOld !== expectedElectricityOld) {
                    throw {
                        status: 400,
                        message: `Chỉ số điện cũ phải bằng ${expectedElectricityOld}`
                    };
                }

                if (waterOld !== expectedWaterOld) {
                    throw {
                        status: 400,
                        message: `Chỉ số nước cũ phải bằng ${expectedWaterOld}`
                    };
                }

                const reading = await MeterReading.create({
                    room: room._id,
                    month,
                    electricityOld,
                    electricityNew,
                    waterOld,
                    waterNew
                });

                results.push({
                    index,
                    roomId,
                    success: true,
                    status: 201,
                    data: reading
                });

            } catch (error) {
                const status = error.code === 11000
                    ? 409
                    : Number.isInteger(error.status)
                        ? error.status
                        : 500;

                results.push({
                    index,
                    roomId,
                    success: false,
                    status,
                    error: error.code === 11000
                        ? 'Phòng đã có chỉ số tháng này'
                        : status === 500
                            ? 'Lỗi hệ thống'
                            : error.message
                });
            }
        }

        const successCount = results.filter(r => r.success).length;

        return res.status(200).json({
            month,
            successCount,
            failedCount: results.length - successCount,
            results
        });

    } catch (error) {
        next(error);
    }
});

router.get('/', async (req, res, next) => {
    try {
        const page = Number(req.query.page ?? 1);
        const limit = Number(req.query.limit ?? 10);
        const { month, roomId } = req.query;

        if (
            !Number.isSafeInteger(page) || page < 1 ||
            !Number.isSafeInteger(limit) || limit < 1 || limit > 100
        ) {
            return fail(res, 400, 'Phân trang không hợp lệ');
        }

        if (month !== undefined && !validMonth(month)) {
            return fail(res, 400, 'Tháng không hợp lệ');
        }

        if (roomId !== undefined && !isId(roomId)) {
            return fail(res, 400, 'roomId không hợp lệ');
        }

        const propertyIds = await Property.find({
            owner: getUserId(req)
        }).distinct('_id');

        const roomFilter = {
            property: { $in: propertyIds }
        };

        if (roomId) {
            roomFilter._id = roomId;
        }

        const roomIds = await Room.find(roomFilter).distinct('_id');

        const filter = {
            room: { $in: roomIds }
        };

        if (month) {
            filter.month = month;
        }

        const [data, total] = await Promise.all([
            MeterReading.find(filter)
                .sort({ month: -1, createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .populate('room', 'name'),
            MeterReading.countDocuments(filter)
        ]);

        return res.json({
            data,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit)
        });

    } catch (error) {
        next(error);
    }
});

router.get('/:id', async (req, res, next) => {
    try {
        if (!isId(req.params.id)) {
            return fail(res, 400, 'ID không hợp lệ');
        }

        const reading = await MeterReading.findById(req.params.id)
            .populate({
                path: 'room',
                select: 'name property',
                populate: {
                    path: 'property',
                    select: 'owner name'
                }
            });

        if (!reading) {
            return fail(res, 404, 'Không tìm thấy chỉ số');
        }

        if (!reading.room?.property) {
            return fail(res, 409, 'Dữ liệu phòng không hợp lệ');
        }

        if (
            String(reading.room.property.owner) !==
            String(getUserId(req))
        ) {
            return fail(res, 403, 'Bạn không có quyền xem');
        }

        return res.json({ data: reading });

    } catch (error) {
        next(error);
    }
});

module.exports = router;
