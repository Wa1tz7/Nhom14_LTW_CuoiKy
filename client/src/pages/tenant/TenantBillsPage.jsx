import React, { useState, useCallback } from 'react';
import useFetch from '../../hooks/useFetch';
import apiClient from '../../services/apiClient';
import '../../assets/tenant-portal.css';

const formatCurrency = (amount) => {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return '—';
  }
  return `${Number(amount).toLocaleString('vi-VN')} đ`;
};

const TenantBillsPage = () => {
  const [monthFilter, setMonthFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedBill, setSelectedBill] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [pdfLoadingId, setPdfLoadingId] = useState(null);
  const [pdfError, setPdfError] = useState('');

  const fetchMyBills = useCallback(async () => {
    const params = new URLSearchParams();
    if (monthFilter.trim()) {
      params.set('month', monthFilter.trim());
    }
    if (statusFilter) {
      params.set('status', statusFilter);
    }
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await apiClient(`/tenant/bills${query}`);
    return Array.isArray(res?.data) ? res.data : [];
  }, [monthFilter, statusFilter]);

  const {
    data: bills,
    loading,
    error,
    refetch
  } = useFetch(fetchMyBills, { initialData: [] });

  const handleViewDetail = async (billId) => {
    setDetailError('');
    setDetailLoading(true);
    try {
      const res = await apiClient(`/tenant/bills/${billId}`);
      setSelectedBill(res?.data || null);
    } catch (err) {
      setDetailError(err?.message || 'Không thể tải chi tiết hóa đơn.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleExportPdf = async (bill) => {
    setPdfError('');
    setPdfLoadingId(bill._id);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/tenant/bills/${bill._id}/pdf`, {
        method: 'GET',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      if (!response.ok) {
        let errMessage = 'Không thể xuất PDF hóa đơn.';
        try {
          const errJson = await response.json();
          if (errJson?.message) errMessage = errJson.message;
        } catch (_) {
          // Bỏ qua lỗi parse JSON
        }
        throw new Error(errMessage);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `hoa-don-${bill.month || bill._id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setPdfError(err?.message || 'Lỗi khi tải file PDF.');
    } finally {
      setPdfLoadingId(null);
    }
  };

  return (
    <section className="tp-page">
      <header className="tp-header">
        <div>
          <span className="tp-eyebrow">KHU VỰC NGƯỜI THUÊ</span>
          <h1 className="tp-title">Hóa đơn của tôi</h1>
          <p className="tp-subtitle">Tra cứu hóa đơn theo tháng/trạng thái, xem chi tiết điện nước và tải PDF.</p>
        </div>

        <button
          type="button"
          className="tp-btn tp-btn--secondary"
          onClick={refetch}
          disabled={loading}
        >
          Làm mới
        </button>
      </header>

      <div className="tp-card">
        <div className="tp-filters">
          <div className="tp-field">
            <label htmlFor="tenant-bill-month">Tháng (YYYY-MM)</label>
            <input
              id="tenant-bill-month"
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
            />
          </div>

          <div className="tp-field">
            <label htmlFor="tenant-bill-status">Trạng thái</label>
            <select
              id="tenant-bill-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Tất cả</option>
              <option value="unpaid">Chưa thanh toán (unpaid)</option>
              <option value="paid">Đã thanh toán (paid)</option>
            </select>
          </div>

          <button
            type="button"
            className="tp-btn tp-btn--secondary"
            onClick={() => {
              setMonthFilter('');
              setStatusFilter('');
            }}
          >
            Xóa lọc
          </button>
        </div>
      </div>

      {pdfError && (
        <div className="tp-alert tp-alert--error" role="alert">
          {pdfError}
        </div>
      )}
      {loading && (
        <div className="tp-card">
          <p className="tp-empty">Đang tải danh sách hóa đơn...</p>
        </div>
      )}
      {error && (
        <div className="tp-alert tp-alert--error" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && bills.length === 0 && (
        <div className="tp-card">
          <p className="tp-empty">Không có hóa đơn nào phù hợp.</p>
        </div>
      )}

      {!loading && bills.length > 0 && (
        <div className="tp-card">
          <h2 className="tp-card-title">Danh sách hóa đơn ({bills.length})</h2>
          <ul className="tp-bill-list">
            {bills.map((bill) => {
              const isPaid = bill.status === 'paid';
              return (
                <li key={bill._id} className="tp-bill-item">
                  <div className="tp-bill-meta">
                    <strong>Kỳ: {bill.month}</strong>
                    <span>Phòng: {bill.room?.name || '—'}</span>
                    <strong>Tổng: {formatCurrency(bill.totalAmount)}</strong>
                    <span
                      className={`tp-badge ${isPaid ? 'tp-badge--paid' : 'tp-badge--unpaid'}`}
                    >
                      {isPaid ? 'Đã thanh toán (paid)' : 'Chưa thanh toán (unpaid)'}
                    </span>
                  </div>

                  <div className="tp-actions">
                    <button
                      type="button"
                      className="tp-btn tp-btn--secondary tp-btn--sm"
                      onClick={() => handleViewDetail(bill._id)}
                    >
                      Xem chi tiết
                    </button>
                    <button
                      type="button"
                      className="tp-btn tp-btn--primary tp-btn--sm"
                      disabled={pdfLoadingId === bill._id}
                      onClick={() => handleExportPdf(bill)}
                    >
                      {pdfLoadingId === bill._id ? 'Đang xuất PDF...' : 'Xuất PDF'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {detailLoading && (
            <div className="tp-detail-box">
              <p className="tp-empty">Đang tải chi tiết hóa đơn...</p>
            </div>
          )}
          {detailError && (
            <div className="tp-alert tp-alert--error tp-detail-box" role="alert">
              {detailError}
            </div>
          )}

          {selectedBill && !detailLoading && (
            <div className="tp-detail-box">
              <h3 className="tp-card-title">Chi tiết hóa đơn kỳ {selectedBill.month}</h3>
              <dl className="tp-info-list">
                <div className="tp-info-row">
                  <dt className="tp-info-label">Phòng</dt>
                  <dd className="tp-info-value">{selectedBill.room?.name || '—'}</dd>
                </div>
                <div className="tp-info-row">
                  <dt className="tp-info-label">Trạng thái</dt>
                  <dd className="tp-info-value">{selectedBill.status}</dd>
                </div>
                <div className="tp-info-row">
                  <dt className="tp-info-label">Tiền phòng</dt>
                  <dd className="tp-info-value">{formatCurrency(selectedBill.rentAmount)}</dd>
                </div>
                <div className="tp-info-row">
                  <dt className="tp-info-label">Tiền điện</dt>
                  <dd className="tp-info-value">
                    {formatCurrency(selectedBill.electricityAmount)} ({selectedBill.electricityKwh ?? 0} kWh)
                  </dd>
                </div>
                <div className="tp-info-row">
                  <dt className="tp-info-label">Tiền nước</dt>
                  <dd className="tp-info-value">
                    {formatCurrency(selectedBill.waterAmount)} ({selectedBill.waterM3 ?? 0} m³)
                  </dd>
                </div>
                <div className="tp-info-row">
                  <dt className="tp-info-label">Phí dịch vụ</dt>
                  <dd className="tp-info-value">{formatCurrency(selectedBill.serviceFee)}</dd>
                </div>
                <div className="tp-info-row">
                  <dt className="tp-info-label">Tổng cộng</dt>
                  <dd className="tp-info-value">{formatCurrency(selectedBill.totalAmount)}</dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default TenantBillsPage;