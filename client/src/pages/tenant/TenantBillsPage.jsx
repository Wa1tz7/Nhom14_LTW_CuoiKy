import React, { useState, useCallback } from 'react';
import useFetch from '../../hooks/useFetch';
import apiClient from '../../services/apiClient';
import { exportBillPdf } from '../../utils/exportBillPdf';

const formatMoney = (value) => `${Number(value || 0).toLocaleString('vi-VN')} đ`;

const STATUS_META = {
  unpaid: { label: 'Chưa thanh toán (unpaid)', badgeClass: 'badge-orange' },
  paid: { label: 'Đã thanh toán (paid)', badgeClass: 'badge-green' }
};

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

  const handleResetFilters = () => {
    setMonthFilter('');
    setStatusFilter('');
  };

  return (
    <section>
      <h2 className="page-title">Hóa đơn của tôi</h2>
      <p className="page-sub">
        Lọc hóa đơn theo tháng hoặc trạng thái thanh toán và xem chi tiết từng kỳ.
      </p>

      <div
        className="filter-bar"
        style={{ gridTemplateColumns: 'repeat(2, minmax(180px, 1fr)) auto auto' }}
      >
        <div className="field">
          <label htmlFor="bill-month-filter">Tháng</label>
          <input
            id="bill-month-filter"
            type="month"
            className="control"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="bill-status-filter">Trạng thái</label>
          <select
            id="bill-status-filter"
            className="control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Tất cả</option>
            <option value="unpaid">Chưa thanh toán (unpaid)</option>
            <option value="paid">Đã thanh toán (paid)</option>
          </select>
        </div>

        <button type="button" className="btn btn-outline" onClick={handleResetFilters}>
          Xóa lọc
        </button>

        <button type="button" className="btn" onClick={refetch}>
          Làm mới
        </button>
      </div>

      {loading && (
        <div className="spinner-wrap">
          <span className="spinner" />
          <span>Đang tải danh sách hóa đơn...</span>
        </div>
      )}

      {error && (
        <div className="error-box">
          <span>{error}</span>
          <button type="button" className="btn btn-outline" onClick={refetch}>
            Thử lại
          </button>
        </div>
      )}

      {!loading && !error && bills.length === 0 && (
        <div className="empty-state">Chưa có hóa đơn nào phù hợp.</div>
      )}

      {!loading && !error && bills.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Kỳ</th>
                <th>Phòng</th>
                <th>Tổng tiền</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {bills.map((bill) => {
                const statusInfo = STATUS_META[bill.status] || {
                  label: bill.status,
                  badgeClass: 'badge-gray'
                };
                return (
                  <tr key={bill._id}>
                    <td>
                      <strong>{bill.month}</strong>
                    </td>
                    <td>{bill.room?.name || '—'}</td>
                    <td>
                      <strong>{formatMoney(bill.totalAmount)}</strong>
                    </td>
                    <td>
                      <span className={`badge ${statusInfo.badgeClass}`}>
                        {statusInfo.label}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => handleSelectBill(bill._id)}
                        >
                          Xem chi tiết
                        </button>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => exportBillPdf(bill)}
                        >
                          Xuất PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedBillId && (
        <article
          style={{
            background: 'var(--theme-surface)',
            border: '1px solid var(--theme-border)',
            borderRadius: 10,
            padding: 20,
            marginTop: 20,
            maxWidth: 720
          }}
        >
          <h3 style={{ margin: '0 0 12px' }}>Chi tiết hóa đơn</h3>

          {detailLoading && (
            <div className="spinner-wrap">
              <span className="spinner" />
              <span>Đang tải chi tiết...</span>
            </div>
          )}

          {detailError && <div className="error-box">{detailError}</div>}

          {!detailLoading && billDetail && (
            <div style={{ display: 'grid', gap: 10 }}>
              <div className="detail-row">
                <span>Kỳ hóa đơn</span>
                <strong>{billDetail.month}</strong>
              </div>
              <div className="detail-row">
                <span>Trạng thái</span>
                <span
                  className={`badge ${
                    STATUS_META[billDetail.status]?.badgeClass || 'badge-gray'
                  }`}
                >
                  {STATUS_META[billDetail.status]?.label || billDetail.status}
                </span>
              </div>
              <div className="detail-row">
                <span>Tiền phòng</span>
                <span>{formatMoney(billDetail.rentAmount)}</span>
              </div>
              <div className="detail-row">
                <span>Tiền điện</span>
                <span>
                  {billDetail.electricity?.old} → {billDetail.electricity?.new} (Dùng:{' '}
                  {billDetail.electricity?.usage}, Đơn giá:{' '}
                  {formatMoney(billDetail.electricity?.rate)}) ={' '}
                  <strong>{formatMoney(billDetail.electricity?.amount)}</strong>
                </span>
              </div>
              <div className="detail-row">
                <span>Tiền nước</span>
                <span>
                  {billDetail.water?.old} → {billDetail.water?.new} (Dùng:{' '}
                  {billDetail.water?.usage}, Đơn giá:{' '}
                  {formatMoney(billDetail.water?.rate)}) ={' '}
                  <strong>{formatMoney(billDetail.water?.amount)}</strong>
                </span>
              </div>
              <div className="detail-row">
                <span>Phí dịch vụ</span>
                <span>{formatMoney(billDetail.serviceAmount)}</span>
              </div>
              <div className="detail-row">
                <span>
                  <strong>Tổng thanh toán</strong>
                </span>
                <strong style={{ color: 'var(--theme-link)', fontSize: 17 }}>
                  {formatMoney(billDetail.totalAmount)}
                </strong>
              </div>
              {billDetail.paidAt && (
                <div className="detail-row">
                  <span>Ngày thanh toán</span>
                  <span>{new Date(billDetail.paidAt).toLocaleDateString('vi-VN')}</span>
                </div>
              )}

              <div style={{ marginTop: 6 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => exportBillPdf(billDetail)}
                >
                  Xuất PDF hóa đơn này
                </button>
              </div>
            </div>
          )}
        </article>
      )}
    </section>
  );
};

export default TenantBillsPage;