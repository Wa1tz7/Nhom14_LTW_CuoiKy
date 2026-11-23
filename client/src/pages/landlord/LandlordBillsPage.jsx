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
      <h2>Quản lý hóa đơn</h2>

      <form onSubmit={handleFilterSubmit}>
        <div>
          <label htmlFor="bill-month-filter">Tháng (YYYY-MM)</label>
          <input
            id="bill-month-filter"
            type="text"
            placeholder="Ví dụ: 2026-11"
            value={monthInput}
            onChange={(e) => setMonthInput(e.target.value)}
            disabled={loading}
          />
        </div>

        <div>
          <label htmlFor="bill-status-filter">Trạng thái</label>
          <select
            id="bill-status-filter"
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

        <button type="submit" disabled={loading}>
          Lọc
        </button>
        <button type="button" onClick={handleResetFilter} disabled={loading}>
          Xóa lọc
        </button>
      </form>

      {filterError && <p style={{ color: 'red' }}>{filterError}</p>}
      {actionError && <p style={{ color: 'red' }}>{actionError}</p>}
      {actionSuccess && <p style={{ color: 'green' }}>{actionSuccess}</p>}

      {loading && <p>Đang tải danh sách hóa đơn...</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {!loading && !error && bills.length === 0 && (
        <p>Không có hóa đơn nào phù hợp.</p>
      )}

      {!loading && bills.length > 0 && (
        <table>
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
                  <td>{bill.room?.name || String(bill.room || '')}</td>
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
                    <strong>{formatCurrency(bill.totalAmount)}</strong>
                  </td>
                  <td>{isPaid ? 'Đã thanh toán' : 'Chưa thanh toán'}</td>
                  <td>
                    {bill.paidAt
                      ? new Date(bill.paidAt).toLocaleDateString('vi-VN')
                      : '—'}
                  </td>
                  <td>
                    {isPaid ? (
                      <span>Đã thanh toán</span>
                    ) : (
                      <button
                        type="button"
                        disabled={isCurrentPaying}
                        onClick={() => handleMarkPaid(bill._id)}
                      >
                        {isCurrentPaying ? 'Đang cập nhật...' : 'Đã thanh toán'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {!loading && totalPages > 1 && (
        <div>
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
          >
            Trang trước
          </button>
          <span>
            {' '}
            Trang {page} / {totalPages}{' '}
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