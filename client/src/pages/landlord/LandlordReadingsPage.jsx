import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  clearReadingsStatus,
  loadReadingsSheet,
  saveBulkReadings
} from '../../store/readingsSlice';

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

  return (
    <main style={{ padding: 24 }}>
      <h1>Nhập chỉ số điện nước</h1>
      <p>Chọn tháng, nhập chỉ số mới. Chỉ số cũ được lấy từ hợp đồng hoặc tháng trước.</p>
      <label htmlFor="reading-month">Tháng: </label>{' '}
      <input
        id="reading-month"
        type="month"
        value={month}
        onChange={(event) => setMonth(event.target.value)}
        disabled={saving}
      />
      {error && <p role="alert" style={{ color: '#b42318' }}>{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {saveResult?.failedCount > 0 &&
        <p role="alert">Các dòng lỗi đã được đánh dấu trong bảng.</p>}
      <form onSubmit={submit}>
        <div style={{ overflowX: 'auto', marginTop: 16 }}>
          <table style={{ borderCollapse: 'collapse', width: '100%' }} border="1" cellPadding="10">
            <thead>
              <tr>
                <th>Phòng</th><th>Điện cũ</th><th>Điện mới</th>
                <th>Nước cũ</th><th>Nước mới</th><th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {!loading && rows.length === 0 &&
                <tr><td colSpan={6}>Không có hợp đồng thuộc tháng đã chọn</td></tr>}
              {rows.map((row) => {
                const blocked = row.saved || row.multipleAgreements || saving || loading;
                return (
                  <tr key={row.roomId}>
                    <td>
                      <strong>{row.name}</strong>
                      {row.multipleAgreements &&
                        <p style={{ color: '#b42318' }}>Có nhiều hợp đồng trong tháng; cần xử lý riêng</p>}
                      {rowErrors[row.roomId] &&
                        <p role="alert" style={{ color: '#b42318' }}>{rowErrors[row.roomId]}</p>}
                    </td>
                    {['electricityOld', 'electricityNew', 'waterOld', 'waterNew'].map((field) => {
                      const oldValue = field.endsWith('Old');
                      return (
                        <td key={field}>
                          <input
                            aria-label={`${row.name} ${field}`}
                            type="number" min="0" step="1"
                            style={{ width: 100, maxWidth: '100%' }}
                            value={row[field]}
                            readOnly={oldValue || row.saved}
                            disabled={blocked && !row.saved}
                            onChange={(event) => changeReading(row.roomId, field, event.target.value)}
                          />
                        </td>
                      );
                    })}
                    <td>{row.saved ? 'Đã lưu' : row.multipleAgreements ? 'Cần kiểm tra' : 'Chưa lưu'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <button type="submit" style={{ marginTop: 16 }}
          disabled={loading || saving || rows.every((r) => r.saved || r.multipleAgreements)}>
          {saving ? 'Đang lưu...' : 'Lưu chỉ số hợp lệ'}
        </button>
      </form>
    </main>
  );
}
