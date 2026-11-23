import React, { useState, useCallback } from 'react';
import useFetch from '../../hooks/useFetch';
import apiClient from '../../services/apiClient';
import { exportBillPdf } from '../../utils/exportBillPdf';

const formatMoney = (value) => `${Number(value || 0).toLocaleString('vi-VN')} đ`;

const TenantBillsPage = () => {
  const [statusFilter, setStatusFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [selectedBillId, setSelectedBillId] = useState(null);
  const [billDetail, setBillDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const fetchBills = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (monthFilter) params.set('month', monthFilter);

    const query = params.toString();
    const res = await apiClient(`/tenant/bills${query ? `?${query}` : ''}`);
    return Array.isArray(res?.data) ? res.data : [];
  }, [statusFilter, monthFilter]);

  const { data: bills, loading, error, refetch } = useFetch(fetchBills, {
    initialData: []
  });

  const handleSelectBill = async (billId) => {
    setSelectedBillId(billId);
    setDetailLoading(true);
    setDetailError('');
    try {
      const res = await apiClient(`/tenant/bills/${billId}`);
      setBillDetail(res?.data || null);
    } catch (err) {
      setDetailError(err?.data?.error || err?.message || 'Không tải được chi tiết hóa đơn');
      setBillDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <section>
      <header>
        <h2>Hóa đơn của tôi</h2>
        <div>
          <label>
            Tháng:
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
            />
          </label>

          <label>
            Trạng thái:
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Tất cả</option>
              <option value="unpaid">Chưa thanh toán (unpaid)</option>
              <option value="paid">Đã thanh toán (paid)</option>
            </select>
          </label>

          <button type="button" onClick={refetch}>
            Làm mới
          </button>
        </div>
      </header>

      {loading && <p>Đang tải danh sách hóa đơn...</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {!loading && !error && bills.length === 0 && (
        <p>Chưa có hóa đơn nào phù hợp.</p>
      )}

      {!loading && bills.length > 0 && (
        <ul>
          {bills.map((bill) => (
            <li key={bill._id}>
              <strong>Kỳ: {bill.month}</strong> — Phòng: {bill.room?.name || ''} —{' '}
              Tổng: <strong>{formatMoney(bill.totalAmount)}</strong> —{' '}
              Trạng thái: <span>{bill.status}</span>{' '}
              <button type="button" onClick={() => handleSelectBill(bill._id)}>
                Xem chi tiết
              </button>{' '}
              <button type="button" onClick={() => exportBillPdf(bill)}>
                Xuất PDF
              </button>
            </li>
          ))}
        </ul>
      )}

      {selectedBillId && (
        <article>
          <h3>Chi tiết hóa đơn</h3>
          {detailLoading && <p>Đang tải chi tiết...</p>}
          {detailError && <p style={{ color: 'red' }}>{detailError}</p>}

          {!detailLoading && billDetail && (
            <div>
              <p>
                Kỳ hóa đơn: <strong>{billDetail.month}</strong> | Trạng thái:{' '}
                <strong>{billDetail.status}</strong>
              </p>
              <p>Tiền phòng: {formatMoney(billDetail.rentAmount)}</p>
              <p>
                Tiền điện: {billDetail.electricity?.old} → {billDetail.electricity?.new}{' '}
                (Dùng: {billDetail.electricity?.usage}, Đơn giá:{' '}
                {formatMoney(billDetail.electricity?.rate)}) ={' '}
                <strong>{formatMoney(billDetail.electricity?.amount)}</strong>
              </p>
              <p>
                Tiền nước: {billDetail.water?.old} → {billDetail.water?.new}{' '}
                (Dùng: {billDetail.water?.usage}, Đơn giá:{' '}
                {formatMoney(billDetail.water?.rate)}) ={' '}
                <strong>{formatMoney(billDetail.water?.amount)}</strong>
              </p>
              <p>Phí dịch vụ: {formatMoney(billDetail.serviceAmount)}</p>
              <p>
                <strong>Tổng thanh toán: {formatMoney(billDetail.totalAmount)}</strong>
              </p>
              {billDetail.paidAt && (
                <p>
                  Ngày thanh toán:{' '}
                  {new Date(billDetail.paidAt).toLocaleDateString('vi-VN')}
                </p>
              )}
              <button type="button" onClick={() => exportBillPdf(billDetail)}>
                Xuất PDF hóa đơn này
              </button>
            </div>
          )}
        </article>
      )}
    </section>
  );
};

export default TenantBillsPage;