/** Utility cho các trang landlord của A. Không thay đổi cấu trúc API chung. */
export const idOf = (value) => {
  if (value && typeof value === 'object') return String(value._id || '');
  return String(value || '');
};

export const propertyIdOfRoom = (room) => idOf(room?.property);
export const propertyNameOfRoom = (room) =>
  room?.property && typeof room.property === 'object'
    ? room.property.name || ''
    : '';

export const formatVnd = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toLocaleString('vi-VN')}đ` : '—';
};

export const roomDescription = (room) => {
  const house = propertyNameOfRoom(room) || 'Chưa rõ nhà trọ';
  return `${house} · ${room?.name || 'Phòng'} · ${formatVnd(room?.rent)}/tháng`;
};

export const currentLocalDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export const currentLocalMonth = () => currentLocalDate().slice(0, 7);

export const validMonth = (value) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

export const agreementCoversMonth = (agreement, month) => {
  if (!validMonth(month)) return false;
  const [year, numericMonth] = month.split('-').map(Number);
  const monthStart = `${month}-01`;
  const nextMonthStart = new Date(Date.UTC(year, numericMonth, 1)).toISOString().slice(0, 10);
  const start = String(agreement?.startDate || '').slice(0, 10);
  const end = String(agreement?.endDate || '').slice(0, 10);
  return Boolean(start && start < nextMonthStart && (!end || end >= monthStart));
};

/** Chỉ gọi các API có phân trang, không lấy một trang rồi tưởng là toàn bộ. */
export const getAllLandlordPages = async (apiClient, endpoint) => {
  const items = [];
  for (let page = 1; page <= 200; page += 1) {
    const separator = endpoint.includes('?') ? '&' : '?';
    const result = await apiClient(`${endpoint}${separator}page=${page}&limit=100`);
    if (!Array.isArray(result?.data)) throw new Error('API trả về danh sách không hợp lệ');
    items.push(...result.data);
    const pages = Number(result.totalPages);
    const total = Number(result.total);
    if (Number.isInteger(pages) && pages >= 0 && page >= pages) return items;
    if (Number.isFinite(total) && items.length >= total) return items;
    if (result.data.length < 100) return items;
  }
  throw new Error('Danh sách quá dài, cần thêm điều kiện lọc hoặc phân trang.');
};
