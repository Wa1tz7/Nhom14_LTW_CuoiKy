
import { useState, useCallback } from 'react';
import useFetch from '../../hooks/useFetch';
import apiClient from '../../services/apiClient';
import '../../assets/landlord-workflow.css';

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const formatCurrency = (amount) => {
  const value = Number(amount);
  if (!Number.isFinite(value)) return '0 đ';
  return `${value.toLocaleString('vi-VN')} đ`;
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

    if (appliedMonth) {
      params.set('month', appliedMonth);
    }

    if (statusFilter) {
      params.set('status', statusFilter);
    }

    const response = await apiClient(
      `/bills?${params.toString()}`
    );

    return {
      items: Array.isArray(response?.data)
        ? response.data
        : [],
      total: Number(response?.total ?? 0),
      totalPages: Number(response?.totalPages ?? 1)
    };
  }, [page, appliedMonth, statusFilter]);

  const {
    data: billResult,
    loading,
    error,
    refetch
  } = useFetch(fetchBills, {
    initialData: {
      items: [],
      total: 0,
      totalPages: 1
    }
  });

  const handleFilterSubmit = (event) => {
    event.preventDefault();

    setActionError('');
    setActionSuccess('');

    const trimmed = monthInput.trim();

    if (trimmed && !MONTH_REGEX.test(trimmed)) {
      setFilterError(
        'Tháng phải theo định dạng YYYY-MM (ví dụ: 2026-11).'
      );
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

  const handleRefresh = async () => {
    setActionError('');
    setActionSuccess('');

    try {
      await refetch();
    } catch (err) {
      setActionError(
        err?.message || 'Không thể làm mới danh sách.'
      );
    }
  };

  const handleMarkPaid = async (billId) => {
    if (!billId || payingId) return;

    const confirmed = window.confirm(
      'Bạn xác nhận đã nhận thanh toán cho hóa đơn này?'
    );

    if (!confirmed) return;

    setActionError('');
    setActionSuccess('');
    setPayingId(billId);

    try {
      await apiClient(`/bills/${billId}/pay`, {
        method: 'PATCH'
      });

      await refetch();

      setActionSuccess(
        'Đã xác nhận thanh toán hóa đơn thành công.'
      );
    } catch (err) {
      setActionError(
        err?.message ||
          'Không thể cập nhật trạng thái thanh toán.'
      );
    } finally {
      setPayingId(null);
    }
  };

  const bills = billResult?.items || [];
  const totalPages = Math.max(
    1,
    Number(billResult?.totalPages) || 1
  );

  return (
    <section className="lw-page">
      <header className="lw-page-header">
        <div>
          <span className="lw-eyebrow">
            DOANH THU & THANH TOÁN
          </span>

          <h1>Quản lý hóa đơn</h1>

          <p>
            Theo dõi hóa đơn hằng tháng, quản lý công nợ
            và xác nhận thanh toán của người thuê.
          </p>
        </div>

        <button
          className="lw-button lw-button--secondary"
          type="button"
          onClick={handleRefresh}
          disabled={loading || Boolean(payingId)}
        >
          Làm mới
        </button>
      </header>

      <form
        className="lw-panel lw-filters"
        onSubmit={handleFilterSubmit}
      >
        <div className="lw-field">
          <label htmlFor="bill-month-filter">
            Tháng (YYYY-MM)
          </label>

          <input
            id="bill-month-filter"
            type="month"
            value={monthInput}
            onChange={(event) => {
              setMonthInput(event.target.value);
              setFilterError('');
            }}
            disabled={loading}
          />
        </div>

        <div className="lw-field">
          <label htmlFor="bill-status-filter">
            Trạng thái thanh toán
          </label>

          <select
            id="bill-status-filter"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
              setActionError('');
              setActionSuccess('');
            }}
            disabled={loading}
          >
            <option value="">Tất cả</option>
            <option value="unpaid">
              Chưa thanh toán
            </option>
            <option value="paid">
              Đã thanh toán
            </option>
          </select>
        </div>

        <button
          className="lw-button lw-button--primary"
          type="submit"
          disabled={loading}
        >
          Lọc hóa đơn
        </button>

        <button
          className="lw-button lw-button--secondary"
          type="button"
          onClick={handleResetFilter}
          disabled={loading}
        >
          Xóa lọc
        </button>
      </form>

      {filterError && (
        <div
          role="alert"
          className="lw-alert lw-alert--error"
        >
          {filterError}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="lw-alert lw-alert--error"
        >
          {actionError}
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="lw-alert lw-alert--success"
        >
          {actionSuccess}
        </div>
      )}

      {loading && (
        <div className="lw-panel">
          Đang tải danh sách hóa đơn...
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="lw-alert lw-alert--error"
        >
          <p>{String(error?.message || error)}</p>

          <button
            className="lw-button lw-button--secondary"
            type="button"
            onClick={handleRefresh}
          >
            Thử lại
          </button>
        </div>
      )}

      {!loading && !error && bills.length === 0 && (
        <div className="lw-panel lw-empty">
          <p>Chưa có hóa đơn nào phù hợp.</p>
          <p>
            Hãy thử thay đổi tháng hoặc trạng thái
            để xem các hóa đơn khác.
          </p>
        </div>
      )}

      {!loading && !error && bills.length > 0 && (
        <div className="lw-panel lw-panel--table">
          <div className="lw-table-scroll">
            <table className="lw-table">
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
                  const isCurrentPaying =
                    payingId === bill._id;

                  return (
                    <tr key={bill._id}>
                      <td>
                        <strong>
                          {bill.room?.name ||
                            String(bill.room || '—')}
                        </strong>
                      </td>

                      <td>{bill.month}</td>

                      <td>
                        {formatCurrency(bill.rentAmount)}
                      </td>

                      <td>
                        {bill.electricity?.usage ?? 0}
                        {' kWh'}
                        <div>
                          {formatCurrency(
                            bill.electricity?.amount
                          )}
                        </div>
                      </td>

                      <td>
                        {bill.water?.usage ?? 0}
                        {' m³'}
                        <div>
                          {formatCurrency(
                            bill.water?.amount
                          )}
                        </div>
                      </td>

                      <td>
                        {formatCurrency(
                          bill.serviceAmount
                        )}
                      </td>

                      <td>
                        <strong>
                          {formatCurrency(
                            bill.totalAmount
                          )}
                        </strong>
                      </td>

                      <td>
                        <span
                          className={`lw-status ${
                            isPaid
                              ? 'lw-status--active'
                              : 'lw-status--danger'
                          }`}
                        >
                          {isPaid
                            ? 'Đã thanh toán'
                            : 'Chưa thanh toán'}
                        </span>
                      </td>

                      <td>
                        {bill.paidAt
                          ? new Date(
                              bill.paidAt
                            ).toLocaleDateString('vi-VN')
                          : '—'}
                      </td>

                      <td>
                        {isPaid ? (
                          <span className="lw-status lw-status--active">
                            Đã xác nhận
                          </span>
                        ) : (
                          <button
                            className="lw-button lw-button--primary lw-button--small"
                            type="button"
                            disabled={Boolean(payingId)}
                            onClick={() =>
                              handleMarkPaid(bill._id)
                            }
                          >
                            {isCurrentPaying
                              ? 'Đang cập nhật...'
                              : 'Xác nhận đã thu'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && !error && totalPages > 1 && (
        <nav
          className="lw-pagination"
          aria-label="Phân trang hóa đơn"
        >
          <button
            className="lw-button lw-button--secondary lw-button--small"
            type="button"
            disabled={page <= 1}
            onClick={() =>
              setPage((previous) =>
                Math.max(1, previous - 1)
              )
            }
          >
            Trang trước
          </button>

          <span>
            Trang {page} / {totalPages}
          </span>

          <button
            className="lw-button lw-button--secondary lw-button--small"
            type="button"
            disabled={page >= totalPages}
            onClick={() =>
              setPage((previous) =>
                Math.min(totalPages, previous + 1)
              )
            }
          >
            Trang sau
          </button>
        </nav>
      )}
    </section>
  );
};

export default LandlordBillsPage;
