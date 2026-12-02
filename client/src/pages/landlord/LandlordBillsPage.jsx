import { useEffect, useMemo, useState } from 'react';
import apiClient from '../../services/apiClient';
import {
  agreementCoversMonth, currentLocalMonth, formatVnd, getAllLandlordPages,
  idOf, propertyIdOfRoom, propertyNameOfRoom, validMonth
} from '../../utils/landlordRoomUtils';
import '../../assets/landlord-workflow.css';
import '../../assets/landlord-workflow-A-fixes.css';

export default function LandlordBillsPage() {
  const [monthInput, setMonthInput] = useState('');
  const [appliedMonth, setAppliedMonth] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [refreshKey, refresh] = useState(0);
  const [bills, setBills] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [success, setSuccess] = useState('');
  const [filterError, setFilterError] = useState('');
  const [payingId, setPayingId] = useState('');

  const [rooms, setRooms] = useState([]);
  const [agreements, setAgreements] = useState([]);
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState('');
  const [generateMonth, setGenerateMonth] = useState(currentLocalMonth);
  const [generateHouseId, setGenerateHouseId] = useState('');
  const [agreementId, setAgreementId] = useState('');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadMeta = async () => {
      setMetaLoading(true); setMetaError('');
      try {
        const [allRooms, allAgreements] = await Promise.all([
          getAllLandlordPages(apiClient, '/rooms'),
          getAllLandlordPages(apiClient, '/agreements')
        ]);
        if (!cancelled) { setRooms(allRooms); setAgreements(allAgreements); }
      } catch (caught) {
        if (!cancelled) setMetaError(caught?.message || 'Không tải được danh sách phòng/hợp đồng.');
      } finally { if (!cancelled) setMetaLoading(false); }
    };
    loadMeta();
    return () => { cancelled = true; };
  }, [refreshKey]);

  // Không dùng useFetch cũ ở đây: hook đó không tự fetch khi page/bộ lọc đổi.
  useEffect(() => {
    let cancelled = false;
    const loadBills = async () => {
      setLoading(true); setError('');
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (appliedMonth) params.set('month', appliedMonth);
      if (statusFilter) params.set('status', statusFilter);
      try {
        const response = await apiClient(`/bills?${params.toString()}`);
        if (cancelled) return;
        setBills(Array.isArray(response?.data) ? response.data : []);
        const count = Number(response?.total || 0);
        setTotal(count);
        const pages = Math.max(1, Number(response?.totalPages) || Math.ceil(count / 10) || 1);
        setTotalPages(pages);
        if (page > pages) setPage(pages);
      } catch (caught) {
        if (!cancelled) setError(caught?.message || 'Không tải được hóa đơn.');
      } finally { if (!cancelled) setLoading(false); }
    };
    loadBills();
    return () => { cancelled = true; };
  }, [page, appliedMonth, statusFilter, refreshKey]);

  const roomLookup = useMemo(() => new Map(rooms.map((room) => [idOf(room), room])), [rooms]);
  const houseOptions = useMemo(() => {
    const seen = new Map();
    for (const room of rooms) {
      const id = propertyIdOfRoom(room);
      if (id && !seen.has(id)) seen.set(id, propertyNameOfRoom(room) || `Nhà #${id.slice(-6)}`);
    }
    return [...seen].sort((a, b) => a[1].localeCompare(b[1], 'vi'));
  }, [rooms]);
  const eligibleAgreements = useMemo(() => agreements.filter((agreement) => {
    const room = roomLookup.get(idOf(agreement.room));
    return room && (!generateHouseId || propertyIdOfRoom(room) === generateHouseId)
      && agreementCoversMonth(agreement, generateMonth);
  }), [agreements, roomLookup, generateHouseId, generateMonth]);

  const applyFilters = (event) => {
    event.preventDefault(); setActionError(''); setSuccess('');
    const trimmed = monthInput.trim();
    if (trimmed && !validMonth(trimmed)) { setFilterError('Tháng phải có dạng YYYY-MM.'); return; }
    setFilterError(''); setPage(1); setAppliedMonth(trimmed);
    // Khi lọc giống hiện tại, người dùng vẫn được quyền cập nhật thủ công.
    refresh((old) => old + 1);
  };
  const resetFilters = () => {
    setMonthInput(''); setAppliedMonth(''); setStatusFilter(''); setPage(1);
    setFilterError(''); setActionError(''); setSuccess(''); refresh((old) => old + 1);
  };

  const markPaid = async (bill) => {
    if (!bill?._id || payingId) return;
    const room = roomLookup.get(idOf(bill.room));
    const label = `${propertyNameOfRoom(room) || 'Nhà trọ'} / ${bill.room?.name || room?.name || 'Phòng'} / ${bill.month}`;
    if (!window.confirm(`Xác nhận đã nhận tiền của ${label}?`)) return;
    setPayingId(idOf(bill)); setActionError(''); setSuccess('');
    try {
      await apiClient(`/bills/${idOf(bill)}/pay`, { method: 'PATCH' });
      setSuccess(`Đã xác nhận thanh toán: ${label}.`);
      refresh((old) => old + 1);
    } catch (caught) { setActionError(caught?.message || 'Không cập nhật được thanh toán.'); }
    finally { setPayingId(''); }
  };

  const generateBill = async (event) => {
    event.preventDefault(); setActionError(''); setSuccess('');
    const agreement = eligibleAgreements.find((item) => idOf(item) === agreementId);
    if (!agreement || !validMonth(generateMonth)) {
      setActionError('Chọn nhà trọ, hợp đồng hợp lệ và tháng hóa đơn.'); return;
    }
    const room = roomLookup.get(idOf(agreement.room));
    const label = `${propertyNameOfRoom(room)} / ${room?.name} / ${generateMonth}`;
    if (!window.confirm(`Phát hành hóa đơn cho ${label}? Phải có chỉ số điện nước đã lưu trong tháng này.`)) return;
    setGenerating(true);
    try {
      await apiClient('/bills/generate', {
        method: 'POST', body: JSON.stringify({ agreementId: idOf(agreement), month: generateMonth })
      });
      setSuccess(`Đã phát hành hóa đơn: ${label}.`);
      setPage(1); setStatusFilter(''); setMonthInput(generateMonth); setAppliedMonth(generateMonth);
      refresh((old) => old + 1);
    } catch (caught) {
      setActionError(caught?.message || 'Không phát hành được hóa đơn. Hãy kiểm tra chỉ số cùng tháng và hóa đơn trùng.');
    } finally { setGenerating(false); }
  };

  return (
    <main className="lw-page">
      <header className="lw-page-header"><div><span className="lw-eyebrow">DOANH THU & THANH TOÁN</span>
        <h1>Quản lý hóa đơn</h1><p>Phát hành sau khi lưu chỉ số điện nước, lọc công nợ và xác nhận đã thu.</p></div>
        <button type="button" className="lw-button lw-button--secondary" disabled={loading || generating}
          onClick={() => refresh((old) => old + 1)}>Làm mới</button>
      </header>
      {actionError && <div className="lw-alert lw-alert--error" role="alert">{actionError}</div>}
      {success && <div className="lw-alert lw-alert--success" role="status">{success}</div>}
      <section className="lw-panel">
        <div className="lw-section-heading"><div><h2>Phát hành hóa đơn</h2>
          <p>Tháng phải nằm trong thời gian hợp đồng, phòng phải có chỉ số điện nước đã lưu.</p></div></div>
        {metaError && <div className="lw-alert lw-alert--error" role="alert">{metaError}</div>}
        <form className="lw-filters" onSubmit={generateBill}>
          <div className="lw-field">
            <label htmlFor="bill-house">Nhà trọ</label>
            <select id="bill-house" value={generateHouseId} disabled={metaLoading || generating}
              onChange={(e) => { setGenerateHouseId(e.target.value); setAgreementId(''); }}>
              <option value="">Tất cả nhà trọ</option>
              {houseOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </div>
          <div className="lw-field">
            <label htmlFor="bill-generate-month">Tháng phát hành</label>
            <input id="bill-generate-month" type="month" value={generateMonth} required disabled={generating}
              onChange={(e) => { setGenerateMonth(e.target.value); setAgreementId(''); }}/>
          </div>
          <div className="lw-field lw-field--wide">
            <label htmlFor="bill-generate-agreement">Hợp đồng (nhà trọ / phòng / người thuê)</label>
            <select id="bill-generate-agreement" value={agreementId} required disabled={metaLoading || generating}
              onChange={(e) => setAgreementId(e.target.value)}>
              <option value="">-- Chọn hợp đồng phù hợp --</option>
              {eligibleAgreements.map((agreement) => {
                const room = roomLookup.get(idOf(agreement.room));
                return <option key={idOf(agreement)} value={idOf(agreement)}>
                  {propertyNameOfRoom(room)} / {room?.name} / {agreement.tenant?.name || agreement.tenant?.email || 'Tenant'}
                </option>;
              })}
            </select>
            {!metaLoading && !eligibleAgreements.length && <small className="lw-hint">Không có hợp đồng thuộc tháng/nhà trọ đang chọn.</small>}
          </div>
          <button type="submit" className="lw-button lw-button--primary" disabled={!agreementId || metaLoading || generating}>
            {generating ? 'Đang phát hành...' : 'Phát hành hóa đơn'}
          </button>
        </form>
      </section>
      <form className="lw-panel lw-filters" onSubmit={applyFilters}>
        <div className="lw-field"><label htmlFor="bill-filter-month">Lọc theo tháng</label>
          <input id="bill-filter-month" type="month" value={monthInput} onChange={(e) => setMonthInput(e.target.value)} disabled={loading}/></div>
        <div className="lw-field"><label htmlFor="bill-status">Trạng thái thanh toán</label>
          <select id="bill-status" value={statusFilter} disabled={loading} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="">Tất cả</option><option value="unpaid">Chưa thanh toán</option><option value="paid">Đã thanh toán</option>
          </select></div>
        <button type="submit" className="lw-button lw-button--primary" disabled={loading}>Lọc</button>
        <button type="button" className="lw-button lw-button--secondary" disabled={loading} onClick={resetFilters}>Xóa lọc</button>
      </form>
      {filterError && <div role="alert" className="lw-alert lw-alert--error">{filterError}</div>}
      {error && <div role="alert" className="lw-alert lw-alert--error">
        {error} <button type="button" className="lw-button lw-button--secondary lw-button--small"
          onClick={() => refresh((old) => old + 1)}>Thử lại</button></div>}
      {loading && <div className="lw-panel">Đang tải hóa đơn...</div>}
      {!loading && !error && !bills.length && <div className="lw-panel lw-empty">Chưa có hóa đơn nào phù hợp.</div>}
      {!loading && !error && bills.length > 0 && <div className="lw-panel lw-panel--table"><div className="lw-table-scroll">
        <table className="lw-table"><thead><tr>
          <th>Nhà trọ</th><th>Phòng</th><th>Tháng</th><th>Tiền phòng</th><th>Điện</th><th>Nước</th>
          <th>Dịch vụ</th><th>Tổng tiền</th><th>Trạng thái</th><th>Ngày thanh toán</th><th>Thao tác</th>
        </tr></thead><tbody>
          {bills.map((bill) => {
            const room = roomLookup.get(idOf(bill.room));
            const paid = bill.status === 'paid';
            return <tr key={idOf(bill)}>
              <td><strong>{propertyNameOfRoom(room) || `Nhà #${propertyIdOfRoom(room).slice(-6) || '—'}`}</strong></td>
              <td>{bill.room?.name || room?.name || '—'}</td><td>{bill.month}</td>
              <td>{formatVnd(bill.rentAmount)}</td>
              <td>{bill.electricity?.usage ?? 0} kWh<small className="lw-subcell">{formatVnd(bill.electricity?.amount)}</small></td>
              <td>{bill.water?.usage ?? 0} m³<small className="lw-subcell">{formatVnd(bill.water?.amount)}</small></td>
              <td>{formatVnd(bill.serviceAmount)}</td><td><strong>{formatVnd(bill.totalAmount)}</strong></td>
              <td><span className={`lw-status ${paid ? 'lw-status--active' : 'lw-status--danger'}`}>
                {paid ? 'Đã thanh toán' : 'Chưa thanh toán'}</span></td>
              <td>{bill.paidAt ? new Date(bill.paidAt).toLocaleDateString('vi-VN') : '—'}</td>
              <td>{paid ? 'Đã xác nhận' : <button type="button" className="lw-button lw-button--primary lw-button--small"
                disabled={Boolean(payingId)} onClick={() => markPaid(bill)}>
                {payingId === idOf(bill) ? 'Đang cập nhật...' : 'Xác nhận đã thu'}
              </button>}</td>
            </tr>;
          })}
        </tbody></table>
      </div></div>}
      {!loading && !error && <nav className="lw-pagination" aria-label="Phân trang hóa đơn">
        <span className="lw-count">{total} hóa đơn</span>
        <button type="button" className="lw-button lw-button--secondary lw-button--small" disabled={page <= 1} onClick={() => setPage((old) => old - 1)}>Trang trước</button>
        <span>Trang {page}/{totalPages}</span>
        <button type="button" className="lw-button lw-button--secondary lw-button--small" disabled={page >= totalPages} onClick={() => setPage((old) => old + 1)}>Trang sau</button>
      </nav>}
    </main>
  );
}
