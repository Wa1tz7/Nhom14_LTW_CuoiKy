const mongoose = require('mongoose');

const Bill = require('../models/Bill');
const Agreement = require('../models/Agreement');
const MeterReading = require('../models/MeterReading');
const Room = require('../models/Room');
const Property = require('../models/Property');

const { calculateBill } = require('../services/billService');

const fail = (res, status, message) =>
    res.status(status).json({ error: message });

const isId = value =>
    typeof value === 'string' &&
    mongoose.Types.ObjectId.isValid(value);

const validMonth = month =>
    typeof month === 'string' &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(month) &&
    Number(month.slice(0, 4)) >= 1;

const getUserId = req =>
    req.user?._id || req.user?.id;

const monthBounds = month => {
    const [year, number] = month.split('-').map(Number);

    return {
        start: new Date(Date.UTC(year, number - 1, 1)),
        end: new Date(Date.UTC(year, number, 1))
    };
};

const generateBill = async (req, res, next) => {
    try {
        const { agreementId, month } = req.body;

        if (!isId(agreementId) || !validMonth(month)) {
            return fail(
                res,
                400,
                'agreementId hoặc month không hợp lệ'
            );
        }

        const agreement = await Agreement.findById(agreementId);

        if (!agreement) {
            return fail(res, 404, 'Không tìm thấy hợp đồng');
        }

        const room = await Room.findById(agreement.room);

        if (!room) {
            return fail(res, 404, 'Không tìm thấy phòng');
        }

        const property = await Property.findById(room.property);

        if (!property) {
            return fail(res, 404, 'Không tìm thấy nhà trọ');
        }

        if (
            String(property.owner) !==
            String(getUserId(req))
        ) {
            return fail(
                res,
                403,
                'Bạn không có quyền quản lý phòng này'
            );
        }

        const bounds = monthBounds(month);

        if (
            agreement.startDate >= bounds.end ||
            (
                agreement.endDate &&
                agreement.endDate < bounds.start
            )
        ) {
            return fail(
                res,
                409,
                'Tháng không thuộc thời gian hợp đồng'
            );
        }

        const agreementsInMonth = await Agreement.find({
            room: room._id,
            startDate: { $lt: bounds.end },
            $or: [
                { endDate: null },
                { endDate: { $gte: bounds.start } }
            ]
        })
            .select('_id')
            .limit(2);

        if (agreementsInMonth.length !== 1) {
            return fail(
                res,
                409,
                'Phòng có nhiều hợp đồng trong tháng, chưa thể tạo hóa đơn tự động'
            );
        }

        if (
            String(agreementsInMonth[0]._id) !==
            String(agreement._id)
        ) {
            return fail(
                res,
                409,
                'Hợp đồng không khớp với kỳ hóa đơn'
            );
        }

        const existingBill = await Bill.exists({
            room: room._id,
            month
        });

        if (existingBill) {
            return fail(
                res,
                409,
                'Phòng đã có hóa đơn tháng này'
            );
        }

        const reading = await MeterReading.findOne({
            room: room._id,
            month
        });

        if (!reading) {
            return fail(
                res,
                404,
                'Chưa có chỉ số điện nước tháng này'
            );
        }

        let amounts;

        try {
            amounts = calculateBill({
                monthlyRent: agreement.monthlyRent,
                electricityOld: reading.electricityOld,
                electricityNew: reading.electricityNew,
                electricityRate: property.electricityRate,
                waterOld: reading.waterOld,
                waterNew: reading.waterNew,
                waterRate: property.waterRate,
                serviceFee: property.serviceFee
            });
        } catch (error) {
            return fail(res, 400, error.message);
        }

        const bill = await Bill.create({
            room: room._id,
            agreement: agreement._id,
            month,
            ...amounts,
            status: 'unpaid'
        });

        return res.status(201).json({
            message: 'Tạo hóa đơn thành công',
            data: bill
        });

    } catch (error) {
        if (error.code === 11000) {
            return fail(
                res,
                409,
                'Phòng đã có hóa đơn tháng này'
            );
        }

        next(error);
    }
};

const getBills = async (req, res, next) => {
    try {
        const userId = getUserId(req);
        const role = req.user.role;

        const page = Number(req.query.page ?? 1);
        const limit = Number(req.query.limit ?? 10);
        const { month, status } = req.query;

        if (
            !Number.isSafeInteger(page) ||
            page < 1 ||
            !Number.isSafeInteger(limit) ||
            limit < 1 ||
            limit > 100
        ) {
            return fail(
                res,
                400,
                'Phân trang không hợp lệ'
            );
        }

        if (month !== undefined && !validMonth(month)) {
            return fail(res, 400, 'Tháng không hợp lệ');
        }

        if (
            status !== undefined &&
            !['paid', 'unpaid'].includes(status)
        ) {
            return fail(res, 400, 'Trạng thái không hợp lệ');
        }

        const filter = {};

        if (role === 'landlord') {
            const propertyIds = await Property.find({
                owner: userId
            }).distinct('_id');

            const roomIds = await Room.find({
                property: { $in: propertyIds }
            }).distinct('_id');

            filter.room = { $in: roomIds };

        } else if (role === 'tenant') {
            const agreementIds = await Agreement.find({
                tenant: userId
            }).distinct('_id');

            filter.agreement = { $in: agreementIds };

        } else {
            return fail(
                res,
                403,
                'Bạn không có quyền xem hóa đơn'
            );
        }

        if (month) {
            filter.month = month;
        }

        if (status) {
            filter.status = status;
        }

        const [data, total] = await Promise.all([
            Bill.find(filter)
                .sort({
                    month: -1,
                    createdAt: -1
                })
                .skip((page - 1) * limit)
                .limit(limit)
                .populate('room', 'name')
                .populate(
                    'agreement',
                    'tenant startDate endDate'
                ),

            Bill.countDocuments(filter)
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
};

const getBillById = async (req, res, next) => {
    try {
        if (!isId(req.params.id)) {
            return fail(
                res,
                400,
                'ID hóa đơn không hợp lệ'
            );
        }

        const bill = await Bill.findById(req.params.id)
            .populate({
                path: 'room',
                select: 'name property',
                populate: {
                    path: 'property',
                    select: 'owner name'
                }
            })
            .populate('agreement', 'tenant');

        if (!bill) {
            return fail(
                res,
                404,
                'Không tìm thấy hóa đơn'
            );
        }

        if (!bill.room?.property || !bill.agreement) {
            return fail(
                res,
                409,
                'Dữ liệu hóa đơn không hợp lệ'
            );
        }

        const userId = String(getUserId(req));

        const isOwner =
            req.user.role === 'landlord' &&
            String(bill.room.property.owner) === userId;

        const isTenant =
            req.user.role === 'tenant' &&
            String(bill.agreement.tenant) === userId;

        if (!isOwner && !isTenant) {
            return fail(
                res,
                403,
                'Bạn không có quyền xem hóa đơn'
            );
        }

        return res.json({ data: bill });

    } catch (error) {
        next(error);
    }
};

const payBill = async (req, res, next) => {
    try {
        if (!isId(req.params.id)) {
            return fail(
                res,
                400,
                'ID hóa đơn không hợp lệ'
            );
        }

        const bill = await Bill.findById(req.params.id)
            .populate({
                path: 'room',
                select: 'property',
                populate: {
                    path: 'property',
                    select: 'owner'
                }
            });

        if (!bill) {
            return fail(
                res,
                404,
                'Không tìm thấy hóa đơn'
            );
        }

        if (!bill.room?.property) {
            return fail(
                res,
                409,
                'Dữ liệu phòng không hợp lệ'
            );
        }

        if (
            String(bill.room.property.owner) !==
            String(getUserId(req))
        ) {
            return fail(
                res,
                403,
                'Bạn không có quyền thanh toán hóa đơn'
            );
        }

        const updated = await Bill.findOneAndUpdate(
            {
                _id: bill._id,
                status: 'unpaid'
            },
            {
                $set: {
                    status: 'paid',
                    paidAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!updated) {
            return fail(
                res,
                409,
                'Hóa đơn đã thanh toán'
            );
        }

        return res.json({
            message: 'Đánh dấu đã thanh toán thành công',
            data: updated
        });

    } catch (error) {
        next(error);
    }
};

const deleteBill = async (req, res, next) => {
    try {
        if (!isId(req.params.id)) {
            return fail(
                res,
                400,
                'ID hóa đơn không hợp lệ'
            );
        }

        const bill = await Bill.findById(req.params.id)
            .populate({
                path: 'room',
                select: 'property',
                populate: {
                    path: 'property',
                    select: 'owner'
                }
            });

        if (!bill) {
            return fail(
                res,
                404,
                'Không tìm thấy hóa đơn'
            );
        }

        if (!bill.room?.property) {
            return fail(
                res,
                409,
                'Dữ liệu phòng không hợp lệ'
            );
        }

        if (
            String(bill.room.property.owner) !==
            String(getUserId(req))
        ) {
            return fail(
                res,
                403,
                'Bạn không có quyền xóa hóa đơn'
            );
        }

        const deleted = await Bill.findOneAndDelete({
            _id: bill._id,
            status: 'unpaid'
        });

        if (!deleted) {
            return fail(
                res,
                409,
                'Không thể xóa hóa đơn đã thanh toán'
            );
        }

        return res.json({
            message: 'Xóa hóa đơn thành công'
        });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    generateBill,
    getBills,
    getBillById,
    payBill,
    deleteBill
};