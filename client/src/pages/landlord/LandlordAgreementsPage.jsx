import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import apiClient from '../../services/apiClient';
import {
  currentLocalDate, formatVnd, getAllLandlordPages, idOf,
  propertyIdOfRoom, propertyNameOfRoom
} from '../../utils/landlordRoomUtils';
import '../../assets/landlord-workflow.css';
import '../../assets/landlord-workflow-A-fixes.css';

const emptyForm = () => ({
  roomId: '', tenantId: '', startDate: currentLocalDate(),
  initialElectricity: '0', initialWater: '0'
});
const integerMeter = (value) => value !== '' && Number.isSafeInteger(Number(value)) && Number(value) >= 0;

export default function LandlordAgreementsPage() {
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [refreshToken, refresh] = useState(0);
  const [agreements, setAgreements] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [houseId, setHouseId] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [email, setEmail] = useState('');
  const [tenants, setTenants] = useState([]);
  const [tenantSearching, setTenantSearching] = useState(false);
  const [tenantSearched, setTenantSearched] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [endingId, setEndingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const searchRun = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [response, allRooms] = await Promise.all([
          apiClient(`/agreements?page=${page}&limit=10`),
          getAllLandlordPages(apiClient, '/rooms')
        ]);
        if (cancelled) return;
        setAgreements(Array.isArray(response?.data) ? response.data : []);
        setRooms(allRooms);
        const count = Number(response?.total || 0);
        setTotal(count);
        setTotalPages(Math.max(1, Number(response?.totalPages) || Math.ceil(count / 10) || 1));
        // Tránh giữ ID nhà/phòng đã bị xóa hoặc không thuộc landlord.
        setHouseId((oldId) => oldId && allRooms.some((r) => propertyIdOfRoom(r) === oldId && r.status === 'vacant') ? oldId : '');
        setForm((old) => old.roomId && !allRooms.some((r) => idOf(r) === old.roomId && r.status === 'vacant')
          ? { ...old, roomId: '' } : old);
      } catch (caught) {
        if (!cancelled) setError(caught?.message || 'Không tải được hợp đồng/phòng trọ.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [page, refreshToken]);

  const vacantRooms = useMemo(() => rooms.filter((room) => room.status === 'vacant'), [rooms]);
  const houses = useMemo(() => {
    const byId = new Map();
    for (const room of vacantRooms) {
      const id = propertyIdOfRoom(room);
      if (!id || byId.has(id)) continue;
      byId.set(id, {
        id,
        name: propertyNameOfRoom(room) || `Nhà trọ ${id.slice(-6)}`,
        address: typeof room.property === 'object' ? (room.property.address || '') : ''
      });
    }
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [vacantRooms]);
  const houseRooms = useMemo(
    () => vacantRooms.filter((room) => propertyIdOfRoom(room) === houseId)
      .sort((a, b) => a.name.localeCompare(b.name, 'vi')),
    [vacantRooms, houseId]
  );
  const roomLookup = useMemo(() => new Map(rooms.map((room) => [idOf(room), room])), [rooms]);
  const chosenTenant = tenants.find((tenant) => idOf(tenant) === form.tenantId) || null;
  const chosenRoom = roomLookup.get(form.roomId);

  const setField = (event) => {
    const { name, value } = event.target;
    setForm((old) => ({ ...old, [name]: value }));
  };

  const findTenant = useCallback(async () => {
    const query = email.trim();
    setError(''); setSuccess('');
    if (!query || !/^\S+@\S+\.\S+$/.test(query)) {
      setError('Hãy nhập email người thuê hợp lệ.');
      return;
    }
    const requestId = ++searchRun.current;
    setTenantSearching(true);
    setTenantSearched(false);
    setForm((old) => ({ ...old, tenantId: '' }));
    setTenants([]);
    try {
      const response = await apiClient(`/users/tenants/search?email=${encodeURIComponent(query)}`);
      if (requestId !== searchRun.current) return;
      const list = Array.isArray(response?.data) ? response.data : [];
      setTenants(list);
      setTenantSearched(true);
      // Một kết quả -> chọn luôn, không bắt người dùng chọn lại.
      if (list.length === 1) setForm((old) => ({ ...old, tenantId: idOf(list[0]) }));
    } catch (caught) {
      if (requestId === searchRun.current) setError(caught?.message || 'Không tìm được người thuê.');
    } finally {
      if (requestId === searchRun.current) setTenantSearching(false);
    }
  }, [email]);

  const submit = async (event) => {
    event.preventDefault();
    setError(''); setSuccess('');
    if (!houseId || !chosenRoom || propertyIdOfRoom(chosenRoom) !== houseId || chosenRoom.status !== 'vacant') {
      setError('Bạn phải chọn một phòng còn trống thuộc nhà trọ đã chọn.'); return;
    }
    if (!chosenTenant || !form.startDate) {
      setError('Hãy tìm và xác nhận người thuê, đồng thời nhập ngày bắt đầu.'); return;
    }
    if (![form.initialElectricity, form.initialWater].every(integerMeter)) {
      setError('Chỉ số điện/nước ban đầu phải là số nguyên không âm.'); return;
    }
    setSaving(true);
    try {
      await apiClient('/agreements', {
        method: 'POST',
        body: JSON.stringify({
          roomId: form.roomId,
          tenantId: form.tenantId,
          startDate: form.startDate,
          initialElectricity: Number(form.initialElectricity),
          initialWater: Number(form.initialWater)
        })
      });
      setForm(emptyForm()); setHouseId(''); setEmail(''); setTenants([]); setTenantSearched(false);
      setPage(1); refresh((old) => old + 1);
      setSuccess('Đã tạo hợp đồng. Phòng sẽ chuyển sang trạng thái đang thuê.');
    } catch (caught) {
      setError(caught?.message || 'Không tạo được hợp đồng.');
    } finally { setSaving(false); }
  };

  const endAgreement = async (agreement) => {
    const room = roomLookup.get(idOf(agreement.room));
    const text = `${propertyNameOfRoom(room) || 'Nhà trọ'} / ${agreement.room?.name || room?.name || 'Phòng'}`;
    if (!window.confirm(`Kết thúc hợp đồng của ${text}? Phòng sẽ trở lại trạng thái còn trống.`)) return;
    setEndingId(idOf(agreement)); setError(''); setSuccess('');
    try {
      await apiClient(`/agreements/${idOf(agreement)}/end`, { method: 'PATCH' });
      refresh((old) => old + 1);
      setSuccess(`Đã kết thúc hợp đồng của ${text}.`);
    } catch (caught) { setError(caught?.message || 'Không kết thúc được hợp đồng.'); }
    finally { setEndingId(''); }
  };

  return (
    <main className="lw-page">
      <header className="lw-page-header">
        <div><span className="lw-eyebrow">QUẢN LÝ CHO THUÊ</span>
          <h1>Quản lý hợp đồng</h1>
          <p>Chọn nhà trọ trước, rồi chọn phòng và xác nhận người thuê.</p></div>
      </header>
      {error && <div role="alert" className="lw-alert lw-alert--error">{error}</div>}
      {success && <div role="status" className="lw-alert lw-alert--success">{success}</div>}
      <section className="lw-panel">
        <div className="lw-section-heading"><div><h2>Tạo hợp đồng mới</h2><p>Phòng phải còn trống và có chủ sở hữu là tài khoản hiện tại.</p></div></div>
        <form className="lw-form-grid" onSubmit={submit}>
          <div className="lw-field lw-field--wide">
            <label htmlFor="agreement-house">Nhà trọ</label>
            <select id="agreement-house" value={houseId}
              onChange={(e) => { setHouseId(e.target.value); setForm((old) => ({ ...old, roomId: '' })); }} required disabled={loading || saving}>
              <option value="">-- Chọn nhà trọ có phòng trống --</option>
              {houses.map((house) => <option key={house.id} value={house.id}>{house.name}{house.address ? ` — ${house.address}` : ''}</option>)}
            </select>
            {houses.length === 0 && !loading && <small className="lw-hint">Chưa có nhà trọ nào sở hữu phòng trống.</small>}
          </div>
          <div className="lw-field lw-field--wide">
            <label htmlFor="agreement-room">Phòng còn trống</label>
            <select id="agreement-room" name="roomId" value={form.roomId} onChange={setField}
              required disabled={!houseId || loading || saving}>
              <option value="">-- Chọn phòng trong nhà đã chọn --</option>
              {houseRooms.map((room) => <option key={idOf(room)} value={idOf(room)}>
                {room.name} · {room.area ?? '—'} m² · {formatVnd(room.rent)}/tháng
              </option>)}
            </select>
            {chosenRoom && <small className="lw-hint">{propertyNameOfRoom(chosenRoom)} · {chosenRoom.property?.address || ''}</small>}
          </div>

          <div className="lw-field lw-field--wide">
            <label htmlFor="agreement-email">Email người thuê</label>
            <div className="lw-inline-search">
              <input id="agreement-email" type="email" placeholder="email@example.com" value={email}
                autoComplete="off" disabled={saving}
                onChange={(event) => {
                  searchRun.current += 1;
                  setEmail(event.target.value); setTenants([]); setTenantSearched(false);
                  setForm((old) => ({ ...old, tenantId: '' }));
                }}/>
              <button className="lw-button lw-button--secondary" type="button" onClick={findTenant}
                disabled={tenantSearching || saving}>
                {tenantSearching ? 'Đang tìm...' : 'Tìm người thuê'}
              </button>
            </div>
          </div>
          <div className="lw-field">
            <label>Người thuê được chọn</label>
            {chosenTenant ? (
              <div className="lw-selected-tenant" role="status">
                <strong>{chosenTenant.name}</strong><span>{chosenTenant.email}</span>
                <small>Đã xác nhận tài khoản tenant</small>
              </div>
            ) : tenants.length > 1 ? (
              <select aria-label="Chọn người thuê trong kết quả" name="tenantId" value={form.tenantId} onChange={setField} required>
                <option value="">-- Có {tenants.length} kết quả, hãy chọn một người --</option>
                {tenants.map((tenant) => <option key={idOf(tenant)} value={idOf(tenant)}>
                  {tenant.name} — {tenant.email}
                </option>)}
              </select>
            ) : (
              <div className="lw-tenant-placeholder">{tenantSearched ? 'Không tìm thấy tài khoản tenant phù hợp' : 'Nhập email rồi bấm “Tìm người thuê”'}</div>
            )}
          </div>
          <div className="lw-field"><label htmlFor="agreement-start">Ngày bắt đầu</label>
            <input id="agreement-start" name="startDate" type="date" value={form.startDate} onChange={setField} required disabled={saving}/>
          </div>
          <div className="lw-field"><label htmlFor="agreement-electricity">Chỉ số điện ban đầu (kWh)</label>
            <input id="agreement-electricity" name="initialElectricity" type="number" min="0" step="1"
              value={form.initialElectricity} onChange={setField} required disabled={saving}/>
            <small className="lw-hint">Số trên công tơ tại ngày bàn giao, có thể lớn hơn 0.</small>
          </div>
          <div className="lw-field"><label htmlFor="agreement-water">Chỉ số nước ban đầu (m³)</label>
            <input id="agreement-water" name="initialWater" type="number" min="0" step="1"
              value={form.initialWater} onChange={setField} required disabled={saving}/>
          </div>
          <button className="lw-button lw-button--primary lw-form-action" type="submit" disabled={saving || loading || !chosenTenant}>
            {saving ? 'Đang tạo...' : 'Tạo hợp đồng'}
          </button>
        </form>
      </section>
      <section className="lw-panel">
        <div className="lw-section-heading"><div><h2>Danh sách hợp đồng</h2><p>Tên nhà và phòng được hiển thị riêng để tránh nhầm P101 của nhiều nhà.</p></div>
          <span className="lw-count">{total} hợp đồng</span></div>
        {loading ? <p>Đang tải hợp đồng...</p> : (
          <div className="lw-table-scroll"><table className="lw-table">
            <thead><tr><th>Nhà trọ</th><th>Phòng</th><th>Người thuê</th><th>Bắt đầu</th><th>Tiền phòng</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
            <tbody>
              {agreements.map((agreement) => {
                const room = roomLookup.get(idOf(agreement.room));
                const house = propertyNameOfRoom(room) || (room ? `Nhà #${propertyIdOfRoom(room).slice(-6)}` : 'Không xác định');
                return <tr key={idOf(agreement)}>
                  <td><strong>{house}</strong></td><td>{agreement.room?.name || room?.name || '—'}</td>
                  <td>{agreement.tenant?.name || '—'}<small className="lw-subcell">{agreement.tenant?.email || ''}</small></td>
                  <td>{agreement.startDate ? new Date(agreement.startDate).toLocaleDateString('vi-VN') : '—'}</td>
                  <td>{formatVnd(agreement.monthlyRent)}</td>
                  <td><span className={`lw-status ${agreement.status === 'active' ? 'lw-status--active' : 'lw-status--muted'}`}>
                    {agreement.status === 'active' ? 'Đang hiệu lực' : 'Đã kết thúc'}</span></td>
                  <td>{agreement.status === 'active' && <button type="button" className="lw-button lw-button--danger lw-button--small"
                    disabled={Boolean(endingId)} onClick={() => endAgreement(agreement)}>
                    {endingId === idOf(agreement) ? 'Đang xử lý...' : 'Kết thúc'}
                  </button>}</td>
                </tr>;
              })}
              {agreements.length === 0 && <tr><td colSpan={7} className="lw-empty">Chưa có hợp đồng nào.</td></tr>}
            </tbody>
          </table></div>
        )}
        <nav className="lw-pagination" aria-label="Phân trang hợp đồng">
          <button className="lw-button lw-button--secondary lw-button--small" type="button" disabled={loading || page <= 1}
            onClick={() => setPage((old) => old - 1)}>Trang trước</button>
          <span>Trang {page}/{totalPages}</span>
          <button className="lw-button lw-button--secondary lw-button--small" type="button" disabled={loading || page >= totalPages}
            onClick={() => setPage((old) => old + 1)}>Trang sau</button>
        </nav>
      </section>
    </main>
  );
}
