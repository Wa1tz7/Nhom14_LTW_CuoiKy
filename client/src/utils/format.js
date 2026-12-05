export const formatVND = (n) => `${new Intl.NumberFormat('vi-VN').format(Number(n) || 0)} ₫`
export const formatArea = (n) => `${Number(n) || 0} m²`
