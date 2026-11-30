/**
 * Dữ liệu mẫu cho cả nhóm.
 *
 * CHẠY:  node seed.js --yes
 *
 * AN TOÀN VỚI DB DÙNG CHUNG: script KHÔNG xóa cả collection. Nó chỉ xóa và tạo lại
 * dữ liệu mẫu của chính nó (tài khoản có email đuôi @seed.local và mọi thứ gắn với
 * các tài khoản đó). Dữ liệu thật của các thành viên khác không bị đụng tới.
 *
 * Tài khoản demo (mật khẩu chung: Seed@123)
 *   landlord1@seed.local, landlord2@seed.local  (chủ trọ)
 *   tenant1..4@seed.local                       (người thuê)
 */
require('dotenv').config();
const mongoose = require('mongoose');

let bcrypt;
try { bcrypt = require('bcryptjs'); } catch { bcrypt = require('bcrypt'); }

const User = require('./models/User');
const Property = require('./models/Property');
const Room = require('./models/Room');
const Agreement = require('./models/Agreement');
const Bill = require('./models/Bill');
const Inquiry = require('./models/Inquiry');
const MeterReading = require('./models/MeterReading');
const MaintenanceRequest = require('./models/MaintenanceRequest');

const PASSWORD = 'Seed@123';
const MONTHS = ['2026-08', '2026-09', '2026-10'];

// ---- Mô tả dữ liệu mẫu ----
const LANDLORDS = [
    { name: 'Chủ trọ Một', email: 'landlord1@seed.local' },
    { name: 'Chủ trọ Hai', email: 'landlord2@seed.local' }
];
const TENANTS = [
    { name: 'Người thuê 1', email: 'tenant1@seed.local' },
    { name: 'Người thuê 2', email: 'tenant2@seed.local' },
    { name: 'Người thuê 3', email: 'tenant3@seed.local' },
    { name: 'Người thuê 4', email: 'tenant4@seed.local' }
];

const PROPERTIES = [
    { key: 'p1', owner: 'landlord1@seed.local', name: 'Nhà trọ Hoa Sen', address: '12 Nguyễn Trãi, Thanh Xuân, Hà Nội', electricityRate: 3500, waterRate: 15000, serviceFee: 100000 },
    { key: 'p2', owner: 'landlord2@seed.local', name: 'Nhà trọ Bình Minh', address: '45 Lê Văn Việt, Thủ Đức, TP.HCM', electricityRate: 3000, waterRate: 12000, serviceFee: 150000 }
];

const ROOMS = [
    { property: 'p1', name: 'P101', rent: 2500000, area: 18, status: 'occupied', description: 'Phòng tầng 1, có cửa sổ, gần cổng.' },
    { property: 'p1', name: 'P102', rent: 2800000, area: 20, status: 'occupied', description: 'Phòng có ban công nhỏ, thoáng mát.' },
    { property: 'p1', name: 'P201', rent: 3200000, area: 25, status: 'occupied', description: 'Phòng tầng 2, có máy lạnh, vệ sinh riêng.' },
    { property: 'p1', name: 'P202', rent: 3500000, area: 28, status: 'vacant', description: 'Phòng rộng, phù hợp 2 người.' },
    { property: 'p1', name: 'P301', rent: 2200000, area: 15, status: 'vacant', description: 'Phòng nhỏ, giá rẻ cho sinh viên.' },
    { property: 'p1', name: 'P302', rent: 2000000, area: 14, status: 'under_repair', description: 'Đang sửa chữa.' },
    { property: 'p2', name: 'A01', rent: 3000000, area: 22, status: 'occupied', description: 'Phòng mới sơn, có gác lửng.' },
    { property: 'p2', name: 'A02', rent: 3300000, area: 24, status: 'vacant', description: 'Phòng hướng đông, nhiều ánh sáng.' },
    { property: 'p2', name: 'A03', rent: 4000000, area: 30, status: 'vacant', description: 'Phòng lớn, nội thất cơ bản.' },
    { property: 'p2', name: 'B01', rent: 2700000, area: 19, status: 'vacant', description: 'Gần chợ và trạm xe buýt.' }
];


const ACTIVE_AGREEMENTS = [
    { room: 'P101', tenant: 'tenant1@seed.local', initE: 100, initW: 10, e: [50, 60, 55], w: [5, 6, 5], paid: [true, true, false] },
    { room: 'P102', tenant: 'tenant2@seed.local', initE: 200, initW: 20, e: [80, 70, 90], w: [7, 6, 8], paid: [true, false, false] },
    { room: 'P201', tenant: 'tenant3@seed.local', initE: 300, initW: 30, e: [100, 110, 95], w: [8, 9, 7], paid: [true, true, true] },
    { room: 'A01', tenant: 'tenant4@seed.local', initE: 50, initW: 5, e: [40, 45, 50], w: [4, 4, 5], paid: [true, true, false] }
];

function invoiceTotal(rent, eUse, eRate, wUse, wRate, service) {
    return rent + eUse * eRate + wUse * wRate + service;
}

async function cleanOldSeed() {
    const users = await User.find({ email: /@seed\.local$/ }).select('_id');
    const userIds = users.map((u) => u._id);
    const props = await Property.find({ owner: { $in: userIds } }).select('_id');
    const propIds = props.map((p) => p._id);
    const rooms = await Room.find({ property: { $in: propIds } }).select('_id');
    const roomIds = rooms.map((r) => r._id);

    await MaintenanceRequest.deleteMany({ room: { $in: roomIds } });
    await MeterReading.deleteMany({ room: { $in: roomIds } });
    await Bill.deleteMany({ room: { $in: roomIds } });
    await Agreement.deleteMany({ room: { $in: roomIds } });
    await Inquiry.deleteMany({ room: { $in: roomIds } });
    await Room.deleteMany({ _id: { $in: roomIds } });
    await Property.deleteMany({ _id: { $in: propIds } });
    await User.deleteMany({ _id: { $in: userIds } });
}

async function main() {
    if (!process.argv.includes('--yes')) {
        console.log('Script sẽ tạo dữ liệu mẫu (tài khoản @seed.local) trong DB đang cấu hình ở .env.');
        console.log('Dữ liệu seed cũ sẽ bị xóa và tạo lại. Dữ liệu khác không bị đụng tới.');
        console.log('Chạy lại với:  node seed.js --yes');
        return;
    }
    if (!process.env.MONGODB_URI) {
        console.error('Thiếu MONGODB_URI trong .env');
        process.exit(1);
    }

    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Đã kết nối:', mongoose.connection.name || '(db mặc định)');

    await cleanOldSeed();

    const passwordHash = await bcrypt.hash(PASSWORD, 10);
    const users = await User.insertMany([
        ...LANDLORDS.map((u) => ({ ...u, passwordHash, role: 'landlord' })),
        ...TENANTS.map((u) => ({ ...u, passwordHash, role: 'tenant' }))
    ]);
    const userByEmail = Object.fromEntries(users.map((u) => [u.email, u]));

    const props = await Property.insertMany(
        PROPERTIES.map(({ key, owner, ...rest }) => ({ ...rest, owner: userByEmail[owner]._id }))
    );
    const propByKey = Object.fromEntries(PROPERTIES.map((p, i) => [p.key, props[i]]));

    const rooms = await Room.insertMany(
        ROOMS.map(({ property, ...rest }) => ({ ...rest, property: propByKey[property]._id }))
    );
    const roomByName = Object.fromEntries(rooms.map((r) => [r.name, r]));
    const propOfRoom = Object.fromEntries(ROOMS.map((r) => [r.name, PROPERTIES.find((p) => p.key === r.property)]));

    const agreementDocs = ACTIVE_AGREEMENTS.map((a) => ({
        room: roomByName[a.room]._id,
        tenant: userByEmail[a.tenant]._id,
        startDate: new Date('2026-07-01'),
        status: 'active',
        monthlyRent: ROOMS.find((r) => r.name === a.room).rent,
        initialElectricity: a.initE,
        initialWater: a.initW
    }));
    agreementDocs.push({
        room: roomByName.P202._id,
        tenant: userByEmail['tenant4@seed.local']._id,
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-06-30'),
        status: 'ended',
        monthlyRent: 3500000,
        initialElectricity: 0,
        initialWater: 0
    });
    const agreements = await Agreement.insertMany(agreementDocs);

    const billDocs = [];
    const readingDocs = [];
    const expectedRevenue = {}; // [landlord][month]
    const expectedDebt = {};    // [room]
    ACTIVE_AGREEMENTS.forEach((a, idx) => {
        const prop = propOfRoom[a.room];
        const owner = prop.owner;
        const rent = ROOMS.find((r) => r.name === a.room).rent;
        let eOld = a.initE;
        let wOld = a.initW;
        MONTHS.forEach((month, i) => {
            const eNew = eOld + a.e[i];
            const wNew = wOld + a.w[i];
            const total = invoiceTotal(rent, a.e[i], prop.electricityRate, a.w[i], prop.waterRate, prop.serviceFee);
            const [y, m] = month.split('-').map(Number);
            readingDocs.push({
                room: roomByName[a.room]._id,
                month,
                electricityOld: eOld,
                electricityNew: eNew,
                waterOld: wOld,
                waterNew: wNew
            });
            billDocs.push({
                room: roomByName[a.room]._id,
                agreement: agreements[idx]._id,
                month,
                rentAmount: rent,
                electricity: { old: eOld, new: eNew, usage: a.e[i], rate: prop.electricityRate, amount: a.e[i] * prop.electricityRate },
                water: { old: wOld, new: wNew, usage: a.w[i], rate: prop.waterRate, amount: a.w[i] * prop.waterRate },
                serviceAmount: prop.serviceFee,
                totalAmount: total,
                status: a.paid[i] ? 'paid' : 'unpaid',
                ...(a.paid[i] ? { paidAt: new Date(Date.UTC(y, m, 5)) } : {})
            });
            if (a.paid[i]) {
                expectedRevenue[owner] = expectedRevenue[owner] || {};
                expectedRevenue[owner][month] = (expectedRevenue[owner][month] || 0) + total;
            } else {
                expectedDebt[a.room] = (expectedDebt[a.room] || 0) + total;
            }
            eOld = eNew;
            wOld = wNew;
        });
    });
    await MeterReading.insertMany(readingDocs);
    await Bill.insertMany(billDocs);

    await MaintenanceRequest.insertMany([
        { room: roomByName.P101._id, tenant: userByEmail['tenant1@seed.local']._id, description: 'Vòi nước nhà vệ sinh bị rò rỉ', status: 'new' },
        { room: roomByName.P102._id, tenant: userByEmail['tenant2@seed.local']._id, description: 'Đèn trần chập chờn, cần kiểm tra', status: 'in_progress' },
        { room: roomByName.A01._id, tenant: userByEmail['tenant4@seed.local']._id, description: 'Khóa cửa bị kẹt, đã được sửa', status: 'completed' }
    ]);

    console.log(`Đã tạo ${readingDocs.length} chỉ số điện nước, ${billDocs.length} hóa đơn và 3 yêu cầu bảo trì.`);

    await Inquiry.insertMany([
        { name: 'Nguyễn Văn An', phone: '0912345678', email: 'an@example.com', message: 'Phòng P202 còn trống không ạ?', room: roomByName.P202._id },
        { name: 'Trần Thị Bình', phone: '0987654321', message: 'Cho mình xem phòng A02 vào cuối tuần.', room: roomByName.A02._id },
        { name: 'Lê Hoàng Cường', phone: '+84901234567', email: 'cuong@example.com', message: 'Mình cần phòng giá dưới 2.5 triệu.', room: roomByName.P301._id }
    ]);

    const vacantCount = (key) => ROOMS.filter((r) => r.property === key && r.status === 'vacant').length;
    console.log('\nĐã tạo dữ liệu mẫu. Mật khẩu chung:', PASSWORD);
    console.log('\n=== SỐ LIỆU KỲ VỌNG (đối chiếu với /api/dashboard) ===');
    PROPERTIES.forEach((p) => {
        console.log(`\n${p.owner}  (${p.name})`);
        console.log('  phòng trống (vacant):', vacantCount(p.key));
        console.log('  doanh thu theo tháng (hóa đơn paid):', JSON.stringify(expectedRevenue[p.owner] || {}));
        const debts = ACTIVE_AGREEMENTS
            .filter((a) => propOfRoom[a.room].key === p.key && expectedDebt[a.room])
            .map((a) => `${a.room}: ${expectedDebt[a.room]}`);
        console.log('  phòng còn nợ:', debts.join(' | ') || '(không)');
    });
}

main()
    .catch((err) => {
        console.error('Seed lỗi:', err.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
