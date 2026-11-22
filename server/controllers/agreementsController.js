
const mongoose = require('mongoose');

const Agreement = require('../models/Agreement');
const Room = require('../models/Room');
const Property = require('../models/Property');
const User = require('../models/User');

const fail = (res, status, message) => {
    return res.status(status).json({ error: message });
};

const isId = (value) => {
    return typeof value === 'string' &&
        mongoose.Types.ObjectId.isValid(value);
};

const isNonNegativeInteger = (value) => {
    return Number.isSafeInteger(value) && value >= 0;
};

const getUserId = (req) => {
    return req.user?._id || req.user?.id;
};

class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const handleError = (error, res, next) => {
    if (error instanceof ApiError) {
        return fail(res, error.status, error.message);
    }

    if (error.code === 11000) {
        return fail(
            res,
            409,
            'Phòng đã có hợp đồng đang hoạt động'
        );
    }

    return next(error);
};

const createAgreement = async (req, res, next) => {
    const {
        roomId,
        tenantId,
        startDate,
        initialElectricity,
        initialWater
    } = req.body;

    if (!isId(roomId) || !isId(tenantId)) {
        return fail(
            res,
            400,
            'roomId hoặc tenantId không hợp lệ'
        );
    }

    if (
        typeof startDate !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(startDate)
    ) {
        return fail(
            res,
            400,
            'startDate phải có dạng YYYY-MM-DD'
        );
    }

    const start = new Date(`${startDate}T00:00:00.000Z`);

    if (
        Number.isNaN(start.getTime()) ||
        start.toISOString().slice(0, 10) !== startDate
    ) {
        return fail(res, 400, 'startDate không hợp lệ');
    }

    if (
        !isNonNegativeInteger(initialElectricity) ||
        !isNonNegativeInteger(initialWater)
    ) {
        return fail(
            res,
            400,
            'Chỉ số điện nước đầu kỳ phải là số nguyên không âm'
        );
    }

    const session = await mongoose.startSession().catch((error) => {
        next(error);
        return null;
    });

    if (!session) return;

    try {
        let agreement;

        await session.withTransaction(async () => {
            const room = await Room.findById(roomId)
                .session(session)
                .populate({
                    path: 'property',
                    select: 'owner'
                });

            if (!room) {
                throw new ApiError(
                    404,
                    'Không tìm thấy phòng'
                );
            }

            if (!room.property) {
                throw new ApiError(
                    409,
                    'Phòng chưa có nhà trọ hợp lệ'
                );
            }

            if (
                String(room.property.owner) !==
                String(getUserId(req))
            ) {
                throw new ApiError(
                    403,
                    'Phòng không thuộc nhà trọ của bạn'
                );
            }

            const tenant = await User.findById(tenantId)
                .select('role')
                .session(session);

            if (!tenant || tenant.role !== 'tenant') {
                throw new ApiError(
                    400,
                    'Người thuê không tồn tại hoặc không có vai trò tenant'
                );
            }

            if (room.status !== 'vacant') {
                throw new ApiError(
                    409,
                    'Phòng hiện không còn trống'
                );
            }

            const existing = await Agreement.findOne({
                room: room._id,
                status: 'active'
            }).session(session);

            if (existing) {
                throw new ApiError(
                    409,
                    'Phòng đã có hợp đồng đang hoạt động'
                );
            }

            const updatedRoom = await Room.findOneAndUpdate(
                {
                    _id: room._id,
                    status: 'vacant'
                },
                {
                    $set: {
                        status: 'occupied'
                    }
                },
                {
                    new: true,
                    runValidators: true,
                    session
                }
            );

            if (!updatedRoom) {
                throw new ApiError(
                    409,
                    'Phòng hiện không còn trống'
                );
            }

            [agreement] = await Agreement.create(
                [{
                    room: room._id,
                    tenant: tenant._id,
                    startDate: start,
                    status: 'active',
                    monthlyRent: room.rent,
                    initialElectricity,
                    initialWater
                }],
                { session }
            );
        });

        return res.status(201).json({
            message: 'Tạo hợp đồng thành công',
            data: agreement
        });

    } catch (error) {
        return handleError(error, res, next);
    } finally {
        await session.endSession();
    }
};

const getAgreements = async (req, res, next) => {
    try {
        const page = Number(req.query.page ?? 1);
        const limit = Number(req.query.limit ?? 10);
        const { status, roomId } = req.query;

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
                'page hoặc limit không hợp lệ'
            );
        }

        if (
            status !== undefined &&
            !['active', 'ended'].includes(status)
        ) {
            return fail(
                res,
                400,
                'status không hợp lệ'
            );
        }

        if (roomId !== undefined && !isId(roomId)) {
            return fail(
                res,
                400,
                'roomId không hợp lệ'
            );
        }

        const propertyIds = await Property.find({
            owner: getUserId(req)
        }).distinct('_id');

        const roomFilter = {
            property: { $in: propertyIds }
        };

        if (roomId !== undefined) {
            roomFilter._id = roomId;
        }

        const roomIds = await Room.find(roomFilter)
            .distinct('_id');

        const filter = {
            room: { $in: roomIds }
        };

        if (status !== undefined) {
            filter.status = status;
        }

        const [data, total] = await Promise.all([
            Agreement.find(filter)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .populate('room', 'name status')
                .populate('tenant', 'name email'),

            Agreement.countDocuments(filter)
        ]);

        return res.status(200).json({
            data,
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        });

    } catch (error) {
        return next(error);
    }
};

const endAgreement = async (req, res, next) => {
    const { id } = req.params;

    if (!isId(id)) {
        return fail(
            res,
            400,
            'ID hợp đồng không hợp lệ'
        );
    }

    const session = await mongoose.startSession().catch((error) => {
        next(error);
        return null;
    });

    if (!session) return;

    try {
        let ended;

        await session.withTransaction(async () => {
            const agreement = await Agreement.findById(id)
                .session(session)
                .populate({
                    path: 'room',
                    select: 'property status',
                    populate: {
                        path: 'property',
                        select: 'owner'
                    }
                });

            if (!agreement) {
                throw new ApiError(
                    404,
                    'Không tìm thấy hợp đồng'
                );
            }

            if (
                !agreement.room ||
                !agreement.room.property
            ) {
                throw new ApiError(
                    409,
                    'Dữ liệu phòng hoặc nhà trọ không hợp lệ'
                );
            }

            if (
                String(agreement.room.property.owner) !==
                String(getUserId(req))
            ) {
                throw new ApiError(
                    403,
                    'Bạn không có quyền kết thúc hợp đồng này'
                );
            }

            if (agreement.status !== 'active') {
                throw new ApiError(
                    409,
                    'Hợp đồng đã kết thúc'
                );
            }

            if (agreement.room.status !== 'occupied') {
                throw new ApiError(
                    409,
                    'Trạng thái phòng không khớp với hợp đồng'
                );
            }

            ended = await Agreement.findOneAndUpdate(
                {
                    _id: id,
                    status: 'active'
                },
                {
                    $set: {
                        status: 'ended',
                        endDate: new Date()
                    }
                },
                {
                    new: true,
                    runValidators: true,
                    session
                }
            );

            if (!ended) {
                throw new ApiError(
                    409,
                    'Hợp đồng đã kết thúc'
                );
            }

            const result = await Room.updateOne(
                {
                    _id: agreement.room._id,
                    status: 'occupied'
                },
                {
                    $set: {
                        status: 'vacant'
                    }
                },
                {
                    session,
                    runValidators: true
                }
            );

            if (result.modifiedCount !== 1) {
                throw new ApiError(
                    409,
                    'Không thể cập nhật trạng thái phòng'
                );
            }
        });

        return res.status(200).json({
            message: 'Kết thúc hợp đồng thành công',
            data: ended
        });

    } catch (error) {
        return handleError(error, res, next);
    } finally {
        await session.endSession();
    }
};

module.exports = {
    createAgreement,
    getAgreements,
    endAgreement
};
