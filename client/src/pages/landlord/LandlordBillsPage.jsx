import React, { useState, useCallback } from 'react';
import useFetch from '../../hooks/useFetch';
import apiClient from '../../services/apiClient';

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const formatCurrency = (amount) => {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return '0 đ';
  return `${amount.toLocaleString('vi-VN')} đ`;
};

const LandlordBillsPage = () => {
  const [monthInput, setMonthInput] = useState('');
  const [appliedMonth, setAppliedMonth] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const [filterError, setFilterError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [payingId, setPayingId] = useState(null);

  const fetchBills = useCallback(async () => {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(limit));
    if (appliedMonth) params.set('month', appliedMonth);
    if (statusFilter) params.set('status', statusFilter);

    const res = await apiClient(`/bills?${params.toString()}`);
    return {
      items: Array.isArray(res?.data) ? res.data : [],
      total: Number(res?.total ?? 0),
      totalPages: Number(res?.totalPages ?? 1)
    };
  }, [page, limit, appliedMonth, statusFilter]);

  const {
    data: billResult,
    loading,
    error,
    refetch
  } = useFetch(fetchBills, {
    initialData: { items: [], total: 0, totalPages: 1 }
  });

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    setActionError('');
    setActionSuccess('');

    const trimmed = monthInput.trim();
    if (trimmed && !MONTH_REGEX.test(trimmed)) {
      setFilterError('Tháng phải theo định dạng YYYY-MM (ví dụ: 2026-11).');
      return;
    }

    setFilterError('');
    setPage(1);
    setAppliedMonth(trimmed);
  };

  const handleResetFilter = () => {
    setMonthInput('');
    setAppliedMonth('');
    setStatusFilter('');
    setFilterError('');
    setActionError('');
    setActionSuccess('');
    setPage(1);
  };

  const handleMarkPaid = async (billId) => {
    if (!billId || payingId) return;

    setActionError('');
    setActionSuccess('');
    setPayingId(billId);

    try {
      await apiClient(`/bills/${billId}/pay`, {
        method: 'PATCH'
      });
      setActionSuccess('Đã đánh dấu hóa đơn là đã thanh toán.');
      await refetch();
    } catch (err) {
      setActionError(err?.message || 'Không thể cập nhật trạng thái thanh toán.');
    } finally {
      setPayingId(null);
    }
  };

  const bills = billResult?.items || [];
  const totalPages = Math.max(1, billResult?.totalPages || 1);

  return (
    <section>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: 20
        }}
      >
        <div>
          <h2 className="page-title">Quản lý hóa đơn</h2>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Theo dõi hóa đơn hằng tháng của các phòng và xác nhận trạng thái thanh toán.
          </p>
        </div>

        <button type="button" className="btn btn-outline" onClick={refetch} disabled={loading}>
          Làm mới
        </button>
      </div>

      <form
        className="filter-bar"
        onSubmit={handleFilterSubmit}
        style={{ gridTemplateColumns: 'repeat(2, minmax(180px, 1fr)) auto auto' }}
      >
        <div className="field">
          <label htmlFor="bill-month-filter">Tháng (YYYY-MM)</label>
          <input
            id="bill-month-filter"
            type="text"
            className="control"
            placeholder="Ví dụ: 2026-11"
            value={monthInput}
            onChange={(e) => setMonthInput(e.target.value)}
            disabled={loading}
          />
        </div>

        <div className="field">
          <label htmlFor="bill-status-filter">Trạng thái</label>
          <select
            id="bill-status-filter"
            className="control"
            value={statusFilter}
            onChange={(e) => {
              setActionError('');
              setActionSuccess('');
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            disabled={loading}
          >
            <option value="">Tất cả</option>
            <option value="unpaid">Chưa thanh toán (unpaid)</option>
            <option value="paid">Đã thanh toán (paid)</option>
          </select>
        </div>

        <button type="submit" className="btn" disabled={loading}>
          Lọc
        </button>
        <button
          type="button"
          className="btn btn-outline"
          onClick={handleResetFilter}
          disabled={loading}
        >
          Xóa lọc
        </button>
      </form>

      {filterError && <div className="error-box">{filterError}</div>}
      {actionError && <div className="error-box">{actionError}</div>}
      {actionSuccess && <div className="success-box">{actionSuccess}</div>}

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
        <div className="empty-state">Không có hóa đơn nào phù hợp.</div>
      )}

      {!loading && !error && bills.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Phòng</th>
                <th>Tháng</th>
                <th>Tiền phòng</th>
                <th>Điện (kWh)</th>
                <th>Nước (m³)</th>
                <th>Dịch vụ</th>
                <th>Tổng tiền</th>
                <th>Trạng thái</th>
                <th>Ngày thanh toán</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {bills.map((bill) => {
                const isPaid = bill.status === 'paid';
                const isCurrentPaying = payingId === bill._id;

                return (
                  <tr key={bill._id}>
                    <td>
                      <strong>{bill.room?.name || String(bill.room || '—')}</strong>
                    </td>
                    <td>{bill.month}</td>
                    <td>{formatCurrency(bill.rentAmount)}</td>
                    <td>
                      {bill.electricity?.usage ?? 0} ({formatCurrency(bill.electricity?.amount)})
                    </td>
                    <td>
                      {bill.water?.usage ?? 0} ({formatCurrency(bill.water?.amount)})
                    </td>
                    <td>{formatCurrency(bill.serviceAmount)}</td>
                    <td>
                      <strong style={{ color: 'var(--theme-link)' }}>
                        {formatCurrency(bill.totalAmount)}
                      </strong>
                    </td>
                    <td>
                      <span className={`badge ${isPaid ? 'badge-green' : 'badge-orange'}`}>
                        {isPaid ? 'Đã thanh toán' : 'Chưa thanh toán'}
                      </span>
                    </td>
                    <td>
                      {bill.paidAt
                        ? new Date(bill.paidAt).toLocaleDateString('vi-VN')
                        : '—'}
                    </td>
                    <td>
                      {isPaid ? (
                        <span style={{ color: 'var(--theme-muted)', fontSize: 13 }}>
                          Đã xác nhận
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn"
                          disabled={isCurrentPaying}
                          onClick={() => handleMarkPaid(bill._id)}
                        >
                          {isCurrentPaying ? 'Đang cập nhật...' : 'Xác nhận đã thu'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!loading && totalPages > 1 && (
        <div className="pagination">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
          >
            Trang trước
          </button>
          <span style={{ alignSelf: 'center', padding: '0 8px', fontSize: 14 }}>
            Trang {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
          >
            Trang sau
          </button>
        </div>
      )}
    </section>
  );
};

export default LandlordBillsPage;