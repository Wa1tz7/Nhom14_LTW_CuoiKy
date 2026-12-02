/**
 * Đổi tên tenant mẫu thành họ tên đầy đủ; giữ nguyên _id, passwordHash và mọi tham chiếu.
 * Chạy tại server/:
 *   node scripts/renameDemoTenants.js           # chỉ xem trước
 *   node scripts/renameDemoTenants.js --apply   # ghi thật (CHỈ database demo)
 *
 * Email bắt đầu 'demo.' cũng được đổi sang 'nguoi.thue.' để không còn chữ demo
 * khi tìm người thuê trên giao diện. Email đăng nhập của các tenant đó sẽ thay đổi.
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');

const NAME_MAP = new Map([
  ['Người thuê 1', 'Nguyễn Minh Anh'],
  ['Người thuê 2', 'Trần Quốc Bảo'],
  ['Người thuê 3', 'Lê Hoàng Phúc'],
  ['Người thuê 4', 'Phạm Ngọc Hà'],
  ['Người thuê demo Minh Anh', 'Nguyễn Minh Anh'],
  ['Người thuê demo Quang Huy', 'Trần Quang Huy'],
  ['Người thuê demo Ngọc Hà', 'Lê Ngọc Hà'],
  ['Người thuê demo Thanh Tùng', 'Phạm Thanh Tùng'],
  ['Người thuê demo Phương Linh', 'Vũ Phương Linh'],
  ['Người thuê demo Đức Anh', 'Đỗ Đức Anh'],
  ['Người thuê demo Thu Trang', 'Bùi Thu Trang'],
  ['Người thuê demo Gia Bảo', 'Hoàng Gia Bảo']
]);
const FULL_NAMES = [
  'Nguyễn Minh Anh', 'Trần Quốc Bảo', 'Lê Hoàng Phúc', 'Phạm Ngọc Hà',
  'Đỗ Thành Nam', 'Vũ Khánh Linh', 'Bùi Đức Huy', 'Hoàng Thùy Dương',
  'Nguyễn Thanh Tùng', 'Trần Quang Huy', 'Lê Ngọc Hà', 'Phạm Thanh Tùng',
  'Vũ Phương Linh', 'Đỗ Đức Anh', 'Bùi Thu Trang', 'Hoàng Gia Bảo',
  'Nguyễn Thảo Vy', 'Lê Quang Minh', 'Trần Thị Thu Hằng', 'Phạm Tuấn Kiệt',
  'Vũ Mai Phương', 'Ngô Nhật Huy', 'Đặng Khánh Ngọc', 'Phan Đức Long'
];

const isSampleTenant = (user) =>
  /^Người thuê demo(?:\s|$)/i.test(user.name || '') ||
  (/^Người thuê\s+\d+$/i.test(user.name || '') && /^tenant\d+@seed\.local$/i.test(user.email || '')) ||
  /^demo\.[0-9a-f]{8}\.[0-9a-f]{8}@example\.test$/i.test(user.email || '');

const cleanedEmail = (email) => /^demo\./i.test(email)
  ? email.replace(/^demo\./i, 'nguoi.thue.')
  : email;

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('Thiếu MONGODB_URI trong server/.env');
  const apply = process.argv.includes('--apply');
  await mongoose.connect(process.env.MONGODB_URI);
  const database = mongoose.connection.name;
  console.log(`Đang kết nối database: ${database}`);
  if (database !== 'demo') throw new Error('Chỉ cho phép xử lý database demo; không ghi vào database khác.');

  const users = (await User.find({ role: 'tenant' }).select('_id name email').sort({ _id: 1 })).filter(isSampleTenant);
  if (!users.length) { console.log('Không còn tài khoản tenant nào có tên/email demo hoặc tên mẫu “Người thuê N”.'); return; }
  const plan = users.map((user, index) => ({
    id: user._id,
    oldName: user.name,
    newName: NAME_MAP.get(user.name) || FULL_NAMES[index % FULL_NAMES.length],
    oldEmail: user.email,
    newEmail: cleanedEmail(user.email)
  }));

  // Bảo vệ unique email trước khi cập nhật hàng loạt.
  const targetEmails = plan.map((item) => item.newEmail);
  if (new Set(targetEmails).size !== targetEmails.length) {
    throw new Error('Các email dự kiến bị trùng. Không cập nhật.');
  }
  const collisions = await User.find({ email: { $in: targetEmails }, _id: { $nin: plan.map((item) => item.id) } }).select('email');
  if (collisions.length) {
    throw new Error(`Email mới đã được sử dụng: ${collisions.map((user) => user.email).join(', ')}`);
  }
  for (const [index, item] of plan.entries()) {
    console.log(`${index + 1}. ${item.oldName} <${item.oldEmail}> -> ${item.newName} <${item.newEmail}>`);
  }
  console.log(`\nTìm thấy ${plan.length} tenant sẽ được cập nhật. Không xóa user/Agreement/Bill/MeterReading.`);
  if (!apply) {
    console.log('CHỈ XEM TRƯỚC. Nếu đúng, chạy: node scripts/renameDemoTenants.js --apply');
    return;
  }
  const response = await User.bulkWrite(plan.map((item) => ({
    updateOne: {
      filter: { _id: item.id, role: 'tenant', email: item.oldEmail },
      update: { $set: { name: item.newName, email: item.newEmail } }
    }
  })), { ordered: true });
  console.log(`Đã đổi ${response.modifiedCount} tài khoản. _id và mật khẩu giữ nguyên.`);
  console.log('LƯU Ý: Tenant có email đổi từ demo.* sang nguoi.thue.* phải dùng email MỚI để đăng nhập.');
  console.log('Không chạy lại script import CŨ tạo email demo.*; dùng bản cập nhật nếu muốn bổ sung dữ liệu.');
}
main().catch((error) => {
  console.error('LỖI:', error.message);
  process.exitCode = 1;
}).finally(async () => mongoose.disconnect());
