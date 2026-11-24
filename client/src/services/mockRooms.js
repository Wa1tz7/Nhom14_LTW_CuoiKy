// Dữ liệu mẫu cho trang công khai. Dạng khớp GET /api/public/rooms (chỉ phòng vacant, kèm nhà, không có thông tin chủ trọ)
const prop1 = { name: 'Nhà trọ Hoa Sen', address: '12 Nguyễn Trãi, Thanh Xuân, Hà Nội' }
const prop2 = { name: 'Nhà trọ Bình Minh', address: '45 Lê Văn Việt, Thủ Đức, TP.HCM' }

export const MOCK_ROOMS = [
  { _id: 'r1', name: 'P101', rent: 2500000, area: 18, status: 'vacant', description: 'Phòng tầng 1, có cửa sổ, gần cổng.', property: prop1 },
  { _id: 'r2', name: 'P102', rent: 2800000, area: 20, status: 'vacant', description: 'Phòng có ban công nhỏ, thoáng mát.', property: prop1 },
  { _id: 'r3', name: 'P201', rent: 3200000, area: 25, status: 'vacant', description: 'Phòng tầng 2, có máy lạnh, nhà vệ sinh riêng.', property: prop1 },
  { _id: 'r4', name: 'P202', rent: 3500000, area: 28, status: 'vacant', description: 'Phòng rộng, phù hợp 2 người.', property: prop1 },
  { _id: 'r5', name: 'P301', rent: 2200000, area: 15, status: 'vacant', description: 'Phòng nhỏ, giá rẻ cho sinh viên.', property: prop1 },
  { _id: 'r6', name: 'A01', rent: 3000000, area: 22, status: 'vacant', description: 'Phòng mới sơn, có gác lửng.', property: prop2 },
  { _id: 'r7', name: 'A02', rent: 3300000, area: 24, status: 'vacant', description: 'Phòng hướng đông, nhiều ánh sáng.', property: prop2 },
  { _id: 'r8', name: 'A03', rent: 4000000, area: 30, status: 'vacant', description: 'Phòng lớn, full nội thất cơ bản.', property: prop2 },
  { _id: 'r9', name: 'B01', rent: 2700000, area: 19, status: 'vacant', description: 'Gần chợ và trạm xe buýt.', property: prop2 },
  { _id: 'r10', name: 'B02', rent: 3600000, area: 27, status: 'vacant', description: 'Phòng góc, 2 cửa sổ.', property: prop2 },
  { _id: 'r11', name: 'B03', rent: 4500000, area: 35, status: 'vacant', description: 'Phòng studio, bếp riêng.', property: prop2 },
  { _id: 'r12', name: 'C01', rent: 2000000, area: 14, status: 'vacant', description: 'Phòng nhỏ tiết kiệm.', property: prop1 },
]
