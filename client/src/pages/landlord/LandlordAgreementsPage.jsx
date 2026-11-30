import '../../assets/landlord-workflow.css';
import { useEffect, useState } from 'react';
import apiClient from '../../services/apiClient';

const initialForm = {
  roomId: '',
  tenantId: '',
  startDate: new Date().toLocaleDateString('en-CA'),
  initialElectricity: '0',
  initialWater: '0'
};

const getList = (response) => {
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.data)) return response.data.data;
  return [];
};

const LandlordAgreementsPage = () => {
  const [agreements, setAgreements] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [rooms, setRooms] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [email, setEmail] = useState('');
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const fetchAllVacantRooms = async () => {
    const all = [];
    for (let current = 1; current <= 200; current += 1) {
      const response = await apiClient(`/rooms?status=vacant&page=${current}&limit=100`);
      const items = getList(response);
      all.push(...items);
      if (items.length < 100 || all.length >= Number(response.total || 0)) return all;
    }
    throw new Error('Có quá nhiều phòng để tải. Vui lòng thu hẹp dữ liệu.');
  };

  const loadData = async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const [agreementRes, roomList] = await Promise.all([
        apiClient(`/agreements?page=${targetPage}&limit=10`),
        fetchAllVacantRooms()
      ]);
      setAgreements(getList(agreementRes));
      setRooms(roomList);
      const pages = Math.max(1, Number(agreementRes.totalPages) || Math.ceil(Number(agreementRes.total || 0) / 10) || 1);
      setTotalPages(pages);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(page);
  }, [page]);

  const updateForm = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const searchTenant = async () => {
    setError('');
    setMessage('');
    setTenants([]);

    if (!email.trim()) {
      setError('Vui lòng nhập email người thuê');
      return;
    }

    try {
      const result = await apiClient(
        `/users/tenants/search?email=${encodeURIComponent(email.trim())}`
      );

      const list = getList(result);
      setTenants(list);

      if (list.length === 0) {
        setMessage('Không tìm thấy người thuê');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const createAgreement = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!form.roomId || !form.tenantId || !form.startDate) {
      setError('Vui lòng chọn phòng, người thuê và ngày bắt đầu');
      return;
    }

    if (![form.initialElectricity, form.initialWater].every((value) => value.trim() !== '' && Number.isSafeInteger(Number(value)) && Number(value) >= 0)) {
      setError('Chỉ số điện và nước phải là số nguyên không âm');
      return;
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

      setForm(initialForm);
      setEmail('');
      setTenants([]);
      await loadData();
      setMessage('Tạo hợp đồng thành công');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const endAgreement = async (id) => {
    if (!window.confirm('Bạn có chắc muốn kết thúc hợp đồng này?')) {
      return;
    }

    setError('');
    setMessage('');

    try {
      await apiClient(`/agreements/${id}/end`, {
        method: 'PATCH'
      });

      await loadData();
      setMessage('Đã kết thúc hợp đồng');
    } catch (err) {
      setError(err.message);
    }
  };

  const vacantRooms = rooms.filter(
    (room) => room.status === 'vacant'
  );

  return (
    <div className="lw-page">
      <header className="lw-page-header">
        <div><span className="lw-eyebrow">QUẢN LÝ CHO THUÊ</span><h1>Quản lý hợp đồng</h1>
          <p>Tạo hợp đồng, theo dõi thời hạn và quản lý người thuê theo từng phòng.</p></div>
      </header>

      {error && (
        <div className="lw-alert lw-alert--error" role="alert">
          {error}
        </div>
      )}

      {message && (
        <div className="lw-alert lw-alert--success" role="status">
          {message}
        </div>
      )}

      <section className="lw-panel">
        <div className="lw-section-heading"><div><h2>Tạo hợp đồng mới</h2><p>Điền thông tin chính xác trước khi lưu vào hệ thống.</p></div></div>

        <form className="lw-form-grid" onSubmit={createAgreement}>
          <div className="lw-field lw-field--wide">
            <label htmlFor="agreement-room">
              Phòng trọ
            </label>

            <select
              id="agreement-room"
              name="roomId"
              value={form.roomId}
              onChange={updateForm}
              required
            >
              <option value="">-- Chọn phòng trống --</option>
              {vacantRooms.map((room) => (
                <option key={room._id} value={room._id}>
                  {room.name} - {room.rent?.toLocaleString('vi-VN')}đ
                </option>
              ))}
            </select>
          </div>

          <div className="lw-field lw-field--wide">
            <label htmlFor="tenant-email">
              Tìm người thuê theo email
            </label>

            <input
              id="tenant-email"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setTenants([]);
                setForm((prev) => ({ ...prev, tenantId: '' }));
              }}
              placeholder="tenant@example.com"
            />

            <button className="lw-button lw-button--secondary" type="button" onClick={searchTenant}>
              Tìm người thuê
            </button>
          </div>

          <div className="lw-field">
            <label htmlFor="agreement-tenant">
              Người thuê
            </label>

            <select
              id="agreement-tenant"
              name="tenantId"
              value={form.tenantId}
              onChange={updateForm}
              required
            >
              <option value="">-- Chọn người thuê --</option>
              {tenants.map((tenant) => (
                <option key={tenant._id} value={tenant._id}>
                  {tenant.name} ({tenant.email})
                </option>
              ))}
            </select>
          </div>

          <div className="lw-field">
            <label htmlFor="agreement-start">
              Ngày bắt đầu
            </label>

            <input
              id="agreement-start"
              type="date"
              name="startDate"
              value={form.startDate}
              onChange={updateForm}
              required
            />
          </div>

          <div className="lw-field">
            <label htmlFor="initial-electricity">
              Chỉ số điện ban đầu
            </label>

            <input
              id="initial-electricity"
              type="number"
              name="initialElectricity"
              min="0"
              step="1"
              value={form.initialElectricity}
              onChange={updateForm}
              required
            />
          </div>

          <div className="lw-field">
            <label htmlFor="initial-water">
              Chỉ số nước ban đầu
            </label>

            <input
              id="initial-water"
              type="number"
              name="initialWater"
              min="0"
              step="1"
              value={form.initialWater}
              onChange={updateForm}
              required
            />
          </div>

          <button className="lw-button lw-button--primary lw-form-action" type="submit" disabled={saving}>
            {saving ? 'Đang tạo...' : 'Tạo hợp đồng'}
          </button>
        </form>
      </section>

      <section className="lw-panel">
        <div className="lw-section-heading"><div><h2>Danh sách hợp đồng</h2><p>Theo dõi hợp đồng đang hiệu lực và đã kết thúc.</p></div><span className="lw-count">{agreements.length} hợp đồng trên trang</span></div>

        {loading ? (
          <p>Đang tải dữ liệu...</p>
        ) : (
          <div className="lw-table-scroll">
            <table className="lw-table">
              <thead>
                <tr>
                  <th>Phòng</th>
                  <th>Người thuê</th>
                  <th>Ngày bắt đầu</th>
                  <th>Tiền thuê</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>

              <tbody>
                {agreements.map((agreement) => (
                  <tr key={agreement._id}>
                    <td>
                      {agreement.room?.name || 'Không xác định'}
                    </td>

                    <td>
                      {agreement.tenant?.name ||
                        agreement.tenant?.email ||
                        'Không xác định'}
                    </td>

                    <td>
                      {agreement.startDate
                        ? new Date(agreement.startDate)
                            .toLocaleDateString('vi-VN')
                        : '-'}
                    </td>

                    <td>
                      {agreement.monthlyRent
                        ?.toLocaleString('vi-VN')}đ
                    </td>

                    <td><span className={`lw-status ${agreement.status === 'active' ? 'lw-status--active' : 'lw-status--muted'}`}>
                      {agreement.status === 'active' ? 'Đang hiệu lực' : 'Đã kết thúc'}
                    </span></td>

                    <td>
                      {agreement.status === 'active' && (
                        <button className="lw-button lw-button--danger lw-button--small"
                          type="button" disabled={saving}
                          onClick={() => endAgreement(agreement._id)}>
                          Kết thúc
                        </button>
                      )}
                    </td>
                  </tr>
                ))}

                {agreements.length === 0 && (
                  <tr>
                    <td colSpan="6">
                      Chưa có hợp đồng nào
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        <nav className="lw-pagination" aria-label="Phân trang hợp đồng">
          <button className="lw-button lw-button--secondary lw-button--small" type="button" disabled={loading || page <= 1} onClick={() => setPage((old) => old - 1)}>Trang trước</button>
          <span>Trang {page}/{totalPages}</span>
          <button className="lw-button lw-button--secondary lw-button--small" type="button" disabled={loading || page >= totalPages} onClick={() => setPage((old) => old + 1)}>Trang sau</button>
        </nav>
      </section>
    </div>
  );
};

export default LandlordAgreementsPage;
