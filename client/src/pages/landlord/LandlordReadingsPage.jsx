import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { clearReadingsStatus, loadReadingsSheet, saveBulkReadings } from '../../store/readingsSlice';
import { agreementCoversMonth, currentLocalMonth, idOf, propertyIdOfRoom, propertyNameOfRoom } from '../../utils/landlordRoomUtils';
import './LandlordReadingsPage.css';

const FIELDS = ['electricityOld', 'electricityNew', 'waterOld', 'waterNew'];
const isGoodReading = (value) => value !== '' && value != null && Number.isSafeInteger(Number(value)) && Number(value) >= 0;
const used = (oldValue, newValue) => {
  if (!isGoodReading(oldValue) || !isGoodReading(newValue)) return null;
  return Number(newValue) - Number(oldValue);
};

const buildSheet = ({ month, rooms, agreements, history }) => {
  const ownedRooms = new Map(rooms.map((room) => [idOf(room), room]));
  const byRoom = new Map();
  for (const agreement of agreements) {
    if (!agreementCoversMonth(agreement, month)) continue;
    const roomId = idOf(agreement.room);
    if (!ownedRooms.has(roomId)) continue;
    const matching = byRoom.get(roomId) || [];
    matching.push(agreement);
    byRoom.set(roomId, matching);
  }
  const rows = [];
  for (const [roomId, matches] of byRoom) {
    const room = ownedRooms.get(roomId);
    const agreement = matches[0];
    const startMonth = String(agreement.startDate).slice(0, 7);
    const earlier = history.filter((entry) => idOf(entry.room) === roomId && entry.month >= startMonth && entry.month < month)
      .sort((a, b) => b.month.localeCompare(a.month));
    const saved = history.find((entry) => idOf(entry.room) === roomId && entry.month === month);
    rows.push({
      roomId,
      name: room.name,
      houseId: propertyIdOfRoom(room),
      houseName: propertyNameOfRoom(room) || `Nhà #${propertyIdOfRoom(room).slice(-6)}`,
      multipleAgreements: matches.length > 1,
      saved: Boolean(saved),
      electricityOld: String(saved?.electricityOld ?? earlier[0]?.electricityNew ?? agreement.initialElectricity ?? ''),
      electricityNew: String(saved?.electricityNew ?? ''),
      waterOld: String(saved?.waterOld ?? earlier[0]?.waterNew ?? agreement.initialWater ?? ''),
      waterNew: String(saved?.waterNew ?? '')
    });
  }
  return rows.sort((a, b) => a.houseName.localeCompare(b.houseName, 'vi') || a.name.localeCompare(b.name, 'vi'));
};

export default function LandlordReadingsPage() {
  const dispatch = useDispatch();
  const { rooms, agreements, history, loading, saving, error, saveResult } = useSelector((state) => state.readings);
  const [month, setMonth] = useState(currentLocalMonth);
  const [houseFilter, setHouseFilter] = useState('');
  const [edits, setEdits] = useState({});
  const [rowErrors, setRowErrors] = useState({});
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setEdits({}); setRowErrors({}); setNotice(''); setHouseFilter('');
    dispatch(clearReadingsStatus());
    dispatch(loadReadingsSheet(month));
  }, [dispatch, month]);

  const baseRows = useMemo(() => buildSheet({ month, rooms, agreements, history }), [month, rooms, agreements, history]);
  const houses = useMemo(() => {
    const unique = new Map();
    for (const row of baseRows) if (row.houseId && !unique.has(row.houseId)) unique.set(row.houseId, row.houseName);
    return [...unique].sort((a, b) => a[1].localeCompare(b[1], 'vi'));
  }, [baseRows]);
  const fullRows = baseRows.map((row) => ({ ...row, ...edits[row.roomId] }));
  const rows = houseFilter ? fullRows.filter((row) => row.houseId === houseFilter) : fullRows;

  const changeReading = (roomId, field, value) => {
    setEdits((before) => ({ ...before, [roomId]: { ...before[roomId], [field]: value } }));
    setRowErrors((before) => ({ ...before, [roomId]: '' }));
    setNotice('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (loading || saving) return;
    const errors = {};
    const payload = [];
    // Chỉ lưu các phòng của nhà trọ đang lọc; không tác động phòng đang ẩn.
    for (const row of rows) {
      if (row.saved || row.multipleAgreements) continue;
      const values = FIELDS.map((field) => row[field]);
      if (values.some((v) => v === '')) { errors[row.roomId] = 'Nhập đủ chỉ số mới của điện và nước'; continue; }
      if (values.some((v) => !isGoodReading(v))) { errors[row.roomId] = 'Chỉ số phải là số nguyên không âm'; continue; }
      const [electricityOld, electricityNew, waterOld, waterNew] = values.map(Number);
      if (electricityNew < electricityOld || waterNew < waterOld) {
        errors[row.roomId] = 'Chỉ số mới không được thấp hơn chỉ số cũ'; continue;
      }
      payload.push({ roomId: row.roomId, electricityOld, electricityNew, waterOld, waterNew });
    }
    if (!payload.length) {
      setRowErrors(errors);
      setNotice('Không có chỉ số hợp lệ chưa lưu trong nhà trọ đang chọn.');
      return;
    }
    try {
      const result = await dispatch(saveBulkReadings({ month, readings: payload })).unwrap();
      for (const item of result.results || []) {
        if (!item.success) {
          const roomId = item.roomId || payload[item.index]?.roomId;
          if (roomId) errors[roomId] = typeof item.error === 'string' ? item.error : (item.error?.message || 'Không lưu được chỉ số');
        }
      }
      setNotice(`Lưu thành công ${result.successCount ?? 0} phòng; thất bại ${result.failedCount ?? 0} phòng.`);
      setRowErrors(errors);
      await dispatch(loadReadingsSheet(month)).unwrap();
      setEdits((current) => {
        const next = { ...current };
        for (const item of result.results || []) {
          if (item.success) delete next[item.roomId || payload[item.index]?.roomId];
        }
        return next;
      });
    } catch (caught) {
      setRowErrors(errors);
      setNotice(typeof caught === 'string' ? caught : (caught?.message || 'Lưu chỉ số thất bại.'));
    }
  };

  const shiftMonth = (delta) => {
    const [year, number] = month.split('-').map(Number);
    const next = new Date(Date.UTC(year, number - 1 + delta, 1));
    setMonth(`${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}`);
  };

  const savedCount = rows.filter((row) => row.saved).length;
  const editable = rows.filter((row) => !row.saved && !row.multipleAgreements);
  const errorCount = rows.filter((row) => Boolean(rowErrors[row.roomId])).length;
  const filledCount = editable.filter((row) => row.electricityNew !== '' && row.waterNew !== '').length;
  const busy = loading || saving;
  const [year, number] = month.split('-');
  const pct = rows.length ? Math.round(savedCount / rows.length * 100) : 0;

  return (
    <main className="rd">
      <header className="rd-head">
        <div><h1 className="rd-title">Nhập chỉ số điện nước</h1>
          <p className="rd-sub">Chọn tháng và nhà trọ. Nhập <strong>số trên công tơ cuối kỳ</strong>, không nhập lượng tiêu thụ. Hệ thống tự tính chênh lệch.</p>
        </div>
        <div className="rd-month">
          <button type="button" className="rd-month-btn" aria-label="Tháng trước" disabled={saving} onClick={() => shiftMonth(-1)}>‹</button>
          <label htmlFor="rd-month-value">Tháng</label>
          <input id="rd-month-value" type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} disabled={saving}/>
          <button type="button" className="rd-month-btn" aria-label="Tháng sau" disabled={saving} onClick={() => shiftMonth(1)}>›</button>
        </div>
      </header>
      <div className="rd-house-filter">
        <label htmlFor="rd-house">Lọc theo nhà trọ</label>
        <select id="rd-house" value={houseFilter} disabled={busy}
          onChange={(e) => { setHouseFilter(e.target.value); setNotice(''); setRowErrors({}); }}>
          <option value="">Tất cả nhà trọ ({houses.length})</option>
          {houses.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </div>
      <section className="rd-stats" aria-label="Tổng quan nhập điện nước">
        <div className="rd-stat"><div className="rd-stat-label">Phòng có hợp đồng · {number}/{year}</div><div className="rd-stat-value">{rows.length}</div></div>
        <div className="rd-stat ok"><div className="rd-stat-label">Đã lưu</div><div className="rd-stat-value">{savedCount}</div>
          <div className="rd-progress" aria-hidden="true"><span style={{ width: `${pct}%` }}/></div></div>
        <div className="rd-stat warn"><div className="rd-stat-label">Chờ nhập</div><div className="rd-stat-value">{editable.length}</div></div>
        <div className={`rd-stat${errorCount ? ' err' : ''}`}><div className="rd-stat-label">Dòng lỗi</div><div className="rd-stat-value">{errorCount}</div></div>
      </section>
      {error && <div role="alert" className="rd-alert error">{typeof error === 'string' ? error : String(error)}</div>}
      {notice && <div role="status" className={`rd-alert ${errorCount ? 'warn' : 'info'}`}>{notice}</div>}
      {saveResult?.failedCount > 0 && <div role="alert" className="rd-alert warn">Các phòng lưu thất bại được đánh dấu ở bảng.</div>}
      <form onSubmit={submit} className="rd-card">
        <div className="rd-scroll"><table className="rd-table">
          <thead><tr className="rd-group"><th rowSpan={2}>Nhà trọ / Phòng</th>
            <th className="elec" colSpan={2}>⚡ Điện (kWh)</th><th className="water" colSpan={2}>💧 Nước (m³)</th>
            <th rowSpan={2}>Trạng thái</th></tr>
            <tr className="rd-cols"><th className="num">Cũ</th><th className="num">Mới</th><th className="num">Cũ</th><th className="num">Mới</th></tr></thead>
          <tbody>
            {loading && rows.length === 0 && <tr><td className="rd-empty" colSpan={6}>Đang tải bảng chỉ số...</td></tr>}
            {!loading && rows.length === 0 && <tr><td className="rd-empty" colSpan={6}>
              <strong>Không có hợp đồng phù hợp</strong>
              Hãy chọn nhà trọ/tháng khác hoặc tạo hợp đồng mới trước khi nhập chỉ số.
            </td></tr>}
            {rows.map((row) => {
              const electricityUsage = used(row.electricityOld, row.electricityNew);
              const waterUsage = used(row.waterOld, row.waterNew);
              const rowError = rowErrors[row.roomId];
              const blocked = row.saved || row.multipleAgreements || busy;
              const statusClass = row.saved ? 'saved' : rowError ? 'error' : row.multipleAgreements ? 'check' : 'pending';
              const statusText = row.saved ? 'Đã lưu' : rowError ? 'Có lỗi' : row.multipleAgreements ? 'Cần kiểm tra' : 'Chưa lưu';
              return <tr key={row.roomId} className={`rd-row${row.saved ? ' saved' : ''}${rowError ? ' has-error' : ''}`}>
                <td><div className="rd-room"><div className="rd-room-icon" aria-hidden="true">⌂</div>
                  <div><div className="rd-house-name">{row.houseName}</div><div className="rd-room-name">{row.name}</div>
                    {row.multipleAgreements && <p className="rd-row-warn">Có nhiều hợp đồng cùng tháng, không thể lưu tự động.</p>}
                    {rowError && <p className="rd-row-error" role="alert">{rowError}</p>}
                  </div></div></td>
                {FIELDS.map((field) => {
                  const oldValue = field.endsWith('Old');
                  const isElectricity = field.startsWith('electricity');
                  const delta = isElectricity ? electricityUsage : waterUsage;
                  const negative = !oldValue && delta !== null && delta < 0;
                  return <td key={field} className="num">
                    <div className="rd-cell">
                      {oldValue ? <output className="rd-meter-number" aria-label={`${row.houseName} ${row.name} ${field}`}>
                        {row[field]}</output>
                        : <input className={`rd-input${negative ? ' invalid' : ''}`}
                            type="number" inputMode="numeric" min="0" step="1" placeholder="Nhập số"
                            aria-label={`${row.houseName} ${row.name} ${field}`} aria-invalid={negative || undefined}
                            value={row[field]} readOnly={row.saved} disabled={blocked && !row.saved}
                            onChange={(e) => changeReading(row.roomId, field, e.target.value)}/>}
                      <span className={`rd-use ${negative ? 'bad' : isElectricity ? 'elec' : 'water'}`} aria-live="polite">
                        {!oldValue && delta !== null ? negative ? 'Thấp hơn số cũ' : `Dùng ${delta.toLocaleString('vi-VN')}` : '\u00a0'}
                      </span>
                    </div>
                  </td>;
                })}
                <td><span className={`rd-pill ${statusClass}`}>{statusText}</span></td>
              </tr>;
            })}
          </tbody>
        </table></div>
        <div className="rd-foot"><span className="rd-hint">
          {editable.length ? <>Đã nhập đủ <strong>{filledCount}/{editable.length}</strong> phòng chưa lưu trong phạm vi lọc.</>
            : rows.length ? 'Tất cả phòng đang hiển thị đã được xử lý.' : 'Chưa có phòng để nhập.'}
        </span><button type="submit" className="rd-submit" disabled={busy || !editable.length}>
          {saving ? 'Đang lưu...' : 'Lưu chỉ số hợp lệ'}
        </button></div>
      </form>
    </main>
  );
}
