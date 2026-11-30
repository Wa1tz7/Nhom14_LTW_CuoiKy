// Gom nhãn + màu cho mọi trạng thái đã chốt trong dự án
const MAP = {
  vacant: { label: 'Còn trống', tone: 'green' },
  occupied: { label: 'Đang thuê', tone: 'blue' },
  under_repair: { label: 'Đang sửa chữa', tone: 'orange' },
  active: { label: 'Còn hiệu lực', tone: 'green' },
  ended: { label: 'Đã kết thúc', tone: 'gray' },
  unpaid: { label: 'Chưa thanh toán', tone: 'red' },
  paid: { label: 'Đã thanh toán', tone: 'green' },
  new: { label: 'Mới', tone: 'blue' },
  in_progress: { label: 'Đang xử lý', tone: 'orange' },
  completed: { label: 'Hoàn thành', tone: 'green' },
}

export default function StatusBadge({ status }) {
  const item = MAP[status] || { label: status, tone: 'gray' }
  return <span className={`badge badge-${item.tone}`}>{item.label}</span>
}
