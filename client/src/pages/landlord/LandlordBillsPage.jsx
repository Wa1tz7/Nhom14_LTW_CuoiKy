import '../../assets/landlord-workflow.css';
import React, { useState, useCallback, useEffect } from 'react';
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
  const [agreements, setAgreements] = useState([]);
  const [agreementId, setAgreementId] = useState('');
  const [generateMonth, setGenerateMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [generating, setGenerating] = useState(false);
  const [agreementError, setAgreementError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const loadAgreements = async () => {
      try {
        const items = [];
        for (let nextPage = 1; nextPage <= 200; nextPage += 1) {
          const result = await apiClient(`/agreements?page=${nextPage}&limit=100`);
          if (!Array.isArray(result?.data)) throw new Error('Danh sách hợp đồng không hợp lệ');
          items.push(...result.data);
          if (nextPage >= Number(result.totalPages || 1)) break;
        }
        if (!cancelled) setAgreements(items);
      } catch (e) {
        if (!cancelled) setAgreementError(e.message || 'Không tải được hợp đồng');
      }
    };
    loadAgreements();
    return () => { cancelled = true; };
  }, []);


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

  const handleGenerateBill = async (event) => {
    event.preventDefault();
    setActionError('');
    setActionSuccess('');
    if (!agreementId || !MONTH_REGEX.test(generateMonth)) {
      setActionError('Hãy chọn hợp đồng và tháng hóa đơn hợp lệ.');
      return;
    }
    setGenerating(true);
    try {
      await apiClient('/bills/generate', {
        method: 'POST',
        body: JSON.stringify({ agreementId, month: generateMonth })
      });
      setActionSuccess('Đã phát hành hóa đơn cho tháng ' + generateMonth);
      setPage(1);
      setMonthInput(generateMonth);
      setAppliedMonth(generateMonth);
      await refetch();
    } catch (e) {
      setActionError(e.message || 'Không thể phát hành hóa đơn. Hãy kiểm tra chỉ số điện nước kỳ này.');
    } finally {
      setGenerating(false);
    }
  };

  const bills = billResult?.items || [];
  const totalPages = Math.max(1, billResult?.totalPages || 1);

  return (
    <section className="lw-page">
      <header className="lw-page-header"><div>
        <span className="lw-eyebrow">DOANH THU & THANH TOÁN</span>
        <h1>Quản lý hóa đơn</h1>
        <p>Lọc hóa đơn theo tháng, theo dõi công nợ và xác nhận thanh toán.</p>
      </div></header>

      <form className="lw-panel lw-filters" onSubmit={handleGenerateBill}>
        <div className="lw-field" style={{ flex: '2 1 280px' }}>
          <label htmlFor="generate-bill-agreement">Hợp đồng cần phát hành</label>
          <select id="generate-bill-agreement" required value={agreementId} onChange={(event) => setAgreementId(event.target.value)}>
            <option value="">-- Chọn hợp đồng --</option>
            {agreements.map((agreement) => (
              <option key={agreement._id} value={agreement._id}>
                {agreement.room?.name || 'Phòng'} — {agreement.tenant?.name || agreement.tenant?.email || 'Người thuê'} ({agreement.status === 'active' ? 'Đang thuê' : 'Đã kết thúc'})
              </option>
            ))}
          </select>
        </div>
        <div className="lw-field">
          <label htmlFor="generate-bill-month">Tháng phát hành</label>
          <input id="generate-bill-month" required type="month" value={generateMonth} onChange={(event) => setGenerateMonth(event.target.value)} />
        </div>
        <button className="lw-button lw-button--primary" type="submit" disabled={generating || agreements.length === 0}>
          {generating ? 'Đang phát hành...' : 'Phát hành hóa đơn'}
        </button>
        {agreementError && <div role="alert" className="lw-alert lw-alert--error">{agreementError}</div>}
      </form>

      <form className="lw-panel lw-filters" onSubmit={handleFilterSubmit}>
        <div className="lw-field">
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

        <div className="lw-field">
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

        <button className="lw-button lw-button--primary" type="submit" disabled={loading}>
          Lọc
        </button>
        <button className="lw-button lw-button--secondary" type="button" onClick={handleResetFilter} disabled={loading}>
          Xóa lọc
        </button>
      </form>

      {filterError && <div role="alert" className="lw-alert lw-alert--error">{filterError}</div>}
      {actionError && <div role="alert" className="lw-alert lw-alert--error">{actionError}</div>}
      {actionSuccess && <div role="status" className="lw-alert lw-alert--success">{actionSuccess}</div>}

      {loading && <p>Đang tải danh sách hóa đơn...</p>}
      {error && <div role="alert" className="lw-alert lw-alert--error">{error}</div>}

      {!loading && !error && bills.length === 0 && (
        <div className="lw-panel lw-empty">Không có hóa đơn nào phù hợp với bộ lọc hiện tại.</div>
      )}

      {!loading && bills.length > 0 && (
        <div className="lw-panel lw-panel--table"><div className="lw-table-scroll"><table className="lw-table">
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
                  <td><span className={`lw-status ${isPaid ? 'lw-status--active' : 'lw-status--danger'}`}>{isPaid ? 'Đã thanh toán' : 'Chưa thanh toán'}</span></td>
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
                        className="lw-button lw-button--primary lw-button--small"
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
        </table></div></div>
      )}

      {!loading && totalPages > 1 && (
        <nav className="lw-pagination" aria-label="Phân trang hóa đơn">
          <button className="lw-button lw-button--secondary lw-button--small"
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
          <button className="lw-button lw-button--secondary lw-button--small"
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
          >
            Trang sau
          </button>
        </nav>
      )}
    </section>
  );
};

export default LandlordBillsPage;