import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  clearReadingsStatus,
  loadReadingsSheet,
  saveBulkReadings
} from '../../store/readingsSlice';
import './LandlordReadingsPage.css';

const idOf = (value) =>
  value && typeof value === 'object' ? String(value._id) : String(value || '');

const currentMonth = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
};

const activeDuringMonth = (agreement, month) => {
  const monthStart = `${month}-01`;
  const [year, part] = month.split('-').map(Number);
  const nextMonthStart = new Date(Date.UTC(year, part, 1))
    .toISOString().slice(0, 10);
  const start = agreement.startDate?.slice(0, 10);
  const end = agreement.endDate?.slice(0, 10);
  return Boolean(start && start < nextMonthStart && (!end || end >= monthStart));
};

const buildSheet = ({ month, rooms, agreements, history }) => {
  const byRoom = new Map();
  for (const agreement of agreements) {
    if (!activeDuringMonth(agreement, month)) continue;
    const roomId = idOf(agreement.room);
    const existing = byRoom.get(roomId) || [];
    existing.push(agreement);
    byRoom.set(roomId, existing);
  }

  const roomNames = new Map(rooms.map((room) => [String(room._id), room.name]));
  const result = [];
  for (const [roomId, matches] of byRoom) {
    if (!roomNames.has(roomId)) continue;
    const agreement = matches[0];
    const agreementStartMonth = agreement.startDate.slice(0, 7);
    const earlier = history
      .filter((item) =>
        idOf(item.room) === roomId &&
        item.month >= agreementStartMonth && item.month < month
      )
      .sort((a, b) => b.month.localeCompare(a.month));
    const saved = history.find((item) =>
      idOf(item.room) === roomId && item.month === month
    );
    const electricityOld = saved?.electricityOld ??
      earlier[0]?.electricityNew ?? agreement.initialElectricity;
    const waterOld = saved?.waterOld ??
      earlier[0]?.waterNew ?? agreement.initialWater;
    result.push({
      roomId,
      name: roomNames.get(roomId),
      multipleAgreements: matches.length > 1,
      saved: Boolean(saved),
      electricityOld: String(electricityOld ?? ''),
      electricityNew: String(saved?.electricityNew ?? ''),
      waterOld: String(waterOld ?? ''),
      waterNew: String(saved?.waterNew ?? '')
    });
  }
  return result.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
};

export default function LandlordReadingsPage() {
  const dispatch = useDispatch();
  const { rooms, agreements, history, loading, saving, error, saveResult } =
    useSelector((state) => state.readings);
  const [month, setMonth] = useState(currentMonth);
  const [edits, setEdits] = useState({});
  const [rowErrors, setRowErrors] = useState({});
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setEdits({});
    setRowErrors({});
    setNotice('');
    dispatch(clearReadingsStatus());
    dispatch(loadReadingsSheet(month));
  }, [dispatch, month]);

  const baseRows = useMemo(
    () => buildSheet({ month, rooms, agreements, history }),
    [month, rooms, agreements, history]
  );
  const rows = baseRows.map((row) => ({ ...row, ...edits[row.roomId] }));

  const changeReading = (roomId, field, value) => {
    setEdits((previous) => ({
      ...previous,
      [roomId]: { ...previous[roomId], [field]: value }
    }));
    setRowErrors((previous) => ({ ...previous, [roomId]: '' }));
    setNotice('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (loading || saving) return;
    const errors = {};
    const payload = [];

    for (const row of rows) {
      if (row.saved || row.multipleAgreements) continue;
      const fields = [row.electricityOld, row.electricityNew, row.waterOld, row.waterNew];
      if (fields.some((value) => value === '')) {
        errors[row.roomId] = 'Cần nhập chỉ số mới (điện và nước)';
        continue;
      }
      const values = fields.map(Number);
      if (values.some((value) => !Number.isSafeInteger(value) || value < 0)) {
        errors[row.roomId] = 'Chỉ số phải là số nguyên không âm';
        continue;
      }
      const [electricityOld, electricityNew, waterOld, waterNew] = values;
      if (electricityNew < electricityOld || waterNew < waterOld) {
        errors[row.roomId] = 'Chỉ số mới không được nhỏ hơn chỉ số cũ';
        continue;
      }
      payload.push({ roomId: row.roomId, electricityOld, electricityNew, waterOld, waterNew });
    }

    if (payload.length === 0) {
      setRowErrors(errors);
      setNotice('Không có dòng hợp lệ mới để lưu');
      return;
    }

    try {
      const result = await dispatch(saveBulkReadings({ month, readings: payload })).unwrap();
      for (const item of result.results || []) {
        if (!item.success) {
          const roomId = item.roomId || payload[item.index]?.roomId;
          if (roomId) errors[roomId] = item.error || 'Không lưu được chỉ số';
        }
      }
      setNotice(`Lưu thành công ${result.successCount ?? 0} dòng; thất bại ${result.failedCount ?? 0} dòng.`);
      await dispatch(loadReadingsSheet(month)).unwrap();
      setEdits((current) => {
        const next = { ...current };
        for (const item of result.results || []) {
          if (item.success) delete next[item.roomId || payload[item.index]?.roomId];
        }
        return next;
      });
      setRowErrors(errors);
    } catch (caught) {
      setRowErrors(errors);
      setNotice(caught?.message || String(caught) || 'Không thể lưu chỉ số');
    }
  };

  const FIELDS = ['electricityOld', 'electricityNew', 'waterOld', 'waterNew'];
  const toNum = (v) => (v === '' || v == null ? null : Number(v));
  const usage = (oldV, newV) => {
    const a = toNum(oldV);
    const b = toNum(newV);
    if (a === null || b === null || Number.isNaN(a) || Number.isNaN(b)) return null;
    return b - a;
  };

  const shiftMonth = (delta) => {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  };

  const editable = rows.filter((r) => !r.saved && !r.multipleAgreements);
  const savedCount = rows.filter((r) => r.saved).length;
  const errorCount = Object.values(rowErrors).filter(Boolean).length;
  const filledCount = editable.filter((r) => r.electricityNew !== '' && r.waterNew !== '').length;
  const percent = rows.length ? Math.round((savedCount / rows.length) * 100) : 0;
  const busy = loading || saving;
  const [yy, mm] = month.split('-');

  return (
    <div className="rd">
      <div className="rd-head">
        <div>
          <h1 className="rd-title">Nhập chỉ số điện nước</h1>
          <p className="rd-sub">
            Chọn tháng rồi nhập chỉ số mới cho từng phòng. Chỉ số cũ được lấy tự động từ hợp đồng hoặc tháng trước.
          </p>
        </div>
        <div className="rd-month">
          <button type="button" className="rd-month-btn" onClick={() => shiftMonth(-1)}
            disabled={saving} aria-label="Tháng trước">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <label htmlFor="reading-month">Tháng</label>
          <input
            id="reading-month"
            type="month"
            value={month}
            onChange={(event) => event.target.value && setMonth(event.target.value)}
            disabled={saving}
          />
          <button type="button" className="rd-month-btn" onClick={() => shiftMonth(1)}
            disabled={saving} aria-label="Tháng sau">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
          </button>
        </div>
      </div>

      <div className="rd-stats">
        <div className="rd-stat">
          <div className="rd-stat-label">Phòng có hợp đồng · {mm}/{yy}</div>
          <div className="rd-stat-value">{rows.length}</div>
        </div>
        <div className="rd-stat ok">
          <div className="rd-stat-label">Đã lưu</div>
          <div className="rd-stat-value">{savedCount}</div>
          <div className="rd-progress" aria-hidden="true"><span style={{ width: `${percent}%` }} /></div>
        </div>
        <div className="rd-stat warn">
          <div className="rd-stat-label">Chờ nhập</div>
          <div className="rd-stat-value">{editable.length}</div>
        </div>
        <div className={`rd-stat${errorCount ? ' err' : ''}`}>
          <div className="rd-stat-label">Dòng lỗi</div>
          <div className="rd-stat-value">{errorCount}</div>
        </div>
      </div>

      {error && (
        <div role="alert" className="rd-alert error">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></svg>
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div role="status" className={`rd-alert ${errorCount ? 'warn' : 'info'}`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" /></svg>
          <span>{notice}</span>
        </div>
      )}
      {saveResult?.failedCount > 0 && (
        <div role="alert" className="rd-alert error">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /><path d="M12 9v4M12 17h.01" /></svg>
          <span>Các dòng lỗi đã được đánh dấu trong bảng.</span>
        </div>
      )}

      <form onSubmit={submit} className="rd-card">
        <div className="rd-scroll">
          <table className="rd-table">
            <thead>
              <tr className="rd-group">
                <th rowSpan={2}>Phòng</th>
                <th colSpan={2} className="elec">
                  <span className="rd-group-label">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h6l-1 8 9-12h-6z" /></svg>
                    Điện (kWh)
                  </span>
                </th>
                <th colSpan={2} className="water">
                  <span className="rd-group-label">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5S5 10 5 14.5a7 7 0 0014 0C19 10 12 2.5 12 2.5z" /></svg>
                    Nước (m³)
                  </span>
                </th>
                <th rowSpan={2}>Trạng thái</th>
              </tr>
              <tr className="rd-cols">
                <th className="num">Cũ</th><th className="num">Mới</th>
                <th className="num">Cũ</th><th className="num">Mới</th>
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0 && [0, 1, 2].map((i) => (
                <tr key={`sk${i}`}>
                  {[0, 1, 2, 3, 4, 5].map((c) => (
                    <td key={c}><div className="rd-skel" style={{ width: c === 0 ? 120 : 70, marginLeft: c > 0 && c < 5 ? 'auto' : 0 }} /></td>
                  ))}
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="rd-empty">
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" /><path d="M9 22V12h6v10" /></svg>
                    <strong>Không có hợp đồng thuộc tháng đã chọn</strong>
                    Hãy thử chọn tháng khác hoặc tạo hợp đồng thuê mới.
                  </td>
                </tr>
              )}
              {rows.map((row) => {
                const blocked = row.saved || row.multipleAgreements || saving || loading;
                const rowError = rowErrors[row.roomId];
                const eUse = usage(row.electricityOld, row.electricityNew);
                const wUse = usage(row.waterOld, row.waterNew);
                const statusClass = row.saved ? 'saved' : rowError ? 'error' : row.multipleAgreements ? 'check' : 'pending';
                const statusText = row.saved ? 'Đã lưu' : rowError ? 'Có lỗi' : row.multipleAgreements ? 'Cần kiểm tra' : 'Chưa lưu';
                return (
                  <tr key={row.roomId}
                    className={`rd-row${row.saved ? ' saved' : ''}${rowError ? ' has-error' : ''}`}>
                    <td>
                      <div className="rd-room">
                        <div className="rd-room-icon" aria-hidden="true">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18M5 21V4a1 1 0 011-1h12a1 1 0 011 1v17" /><path d="M15 12h.01" /></svg>
                        </div>
                        <div>
                          <div className="rd-room-name">{row.name}</div>
                          {row.multipleAgreements && (
                            <p className="rd-row-warn">Có nhiều hợp đồng trong tháng; cần xử lý riêng</p>
                          )}
                          {rowError && (
                            <p role="alert" className="rd-row-error">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></svg>
                              {rowError}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    {FIELDS.map((field) => {
                      const oldValue = field.endsWith('Old');
                      const isElec = field.startsWith('electricity');
                      const delta = isElec ? eUse : wUse;
                      const negative = !oldValue && delta !== null && delta < 0;
                      return (
                        <td key={field} className="num">
                          <div className="rd-cell">
                            <input
                              className={`rd-input${negative ? ' invalid' : ''}`}
                              aria-label={`${row.name} ${field}`}
                              aria-invalid={negative || undefined}
                              type="number" min="0" step="1"
                              inputMode="numeric"
                              placeholder={oldValue ? '' : 'Nhập'}
                              value={row[field]}
                              readOnly={oldValue || row.saved}
                              disabled={blocked && !row.saved}
                              onChange={(event) => changeReading(row.roomId, field, event.target.value)}
                            />
                            {!oldValue && (
                              <span className={`rd-use ${negative ? 'bad' : isElec ? 'elec' : 'water'}`}>
                                {delta === null ? '' : negative ? 'Nhỏ hơn chỉ số cũ' : `Dùng ${delta.toLocaleString('vi-VN')}`}
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                    <td><span className={`rd-pill ${statusClass}`}>{statusText}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="rd-foot">
          <span className="rd-hint">
            {editable.length > 0
              ? <>Đã nhập đủ <strong>{filledCount}/{editable.length}</strong> phòng chờ lưu. Dòng chưa nhập sẽ báo lỗi trong bảng.</>
              : rows.length > 0 ? 'Tất cả phòng trong tháng này đã được xử lý.' : ' '}
          </span>
          <button type="submit" className="rd-submit"
            disabled={busy || rows.every((r) => r.saved || r.multipleAgreements)}>
            {saving && <span className="rd-spin" aria-hidden="true" />}
            {saving ? 'Đang lưu...' : 'Lưu chỉ số hợp lệ'}
          </button>
        </div>
      </form>
    </div>
  );
}