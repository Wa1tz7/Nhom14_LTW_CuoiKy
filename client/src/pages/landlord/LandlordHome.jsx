import { useState, useEffect } from 'react';
import apiClient from '../../services/apiClient';

export default function LandlordHome() {
  const [activeTab, setActiveTab] = useState('properties');

  const [properties, setProperties] = useState([]);
  const [loadingProperties, setLoadingProperties] = useState(false);
  const [propertyError, setPropertyError] = useState('');

  const [propForm, setPropForm] = useState({
    name: '',
    address: '',
    electricityRate: '',
    waterRate: '',
    serviceFee: ''
  });
  const [editingPropId, setEditingPropId] = useState(null);

  const [rooms, setRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [roomError, setRoomError] = useState('');
  const [selectedPropertyFilter, setSelectedPropertyFilter] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('');

  const [roomForm, setRoomForm] = useState({
    name: '',
    property: '',
    rent: '',
    area: '',
    status: 'vacant',
    description: ''
  });
  const [editingRoomId, setEditingRoomId] = useState(null);

  const fetchProperties = async () => {
    setLoadingProperties(true);
    setPropertyError('');
    try {
      const res = await apiClient('/properties');
      setProperties(res.data || []);
      if (!selectedPropertyFilter && res.data && res.data.length > 0) {
        setRoomForm((prev) => ({ ...prev, property: res.data[0]._id }));
      }
    } catch (err) {
      setPropertyError(err.message || 'Lỗi khi tải danh sách nhà trọ');
    } finally {
      setLoadingProperties(false);
    }
  };

  const fetchRooms = async () => {
    setLoadingRooms(true);
    setRoomError('');
    try {
      let query = '?page=1&limit=50';
      if (selectedPropertyFilter) query += `&property=${selectedPropertyFilter}`;
      if (selectedStatusFilter) query += `&status=${selectedStatusFilter}`;

      const res = await apiClient(`/rooms${query}`);
      setRooms(res.data || []);
    } catch (err) {
      setRoomError(err.message || 'Lỗi khi tải danh sách phòng');
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    fetchProperties();
  }, []);

  useEffect(() => {
    fetchRooms();
  }, [selectedPropertyFilter, selectedStatusFilter]);

  const handlePropertySubmit = async (e) => {
    e.preventDefault();
    setPropertyError('');

    const rates = [propForm.electricityRate, propForm.waterRate, propForm.serviceFee].map(Number);
    if (rates.some((value) => !Number.isSafeInteger(value) || value < 0)) {
      setPropertyError('Đơn giá điện, nước và phí dịch vụ phải là số nguyên không âm.');
      return;
    }

    try {
      const payload = {
        name: propForm.name,
        address: propForm.address,
        electricityRate: Number(propForm.electricityRate),
        waterRate: Number(propForm.waterRate),
        serviceFee: Number(propForm.serviceFee)
      };

      if (editingPropId) {
        await apiClient(`/properties/${editingPropId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
      } else {
        await apiClient('/properties', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }

      setPropForm({
        name: '',
        address: '',
        electricityRate: '',
        waterRate: '',
        serviceFee: ''
      });
      setEditingPropId(null);
      fetchProperties();
    } catch (err) {
      setPropertyError(err.message || 'Thao tác nhà trọ thất bại');
    }
  };

  const handleEditProperty = (prop) => {
    setEditingPropId(prop._id);
    setPropForm({
      name: prop.name,
      address: prop.address,
      electricityRate: prop.electricityRate,
      waterRate: prop.waterRate,
      serviceFee: prop.serviceFee
    });
  };

  const handleDeleteProperty = async (id) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa nhà trọ này không?')) return;
    setPropertyError('');
    try {
      await apiClient(`/properties/${id}`, { method: 'DELETE' });
      fetchProperties();
      fetchRooms();
    } catch (err) {
      setPropertyError(err.message || 'Không thể xóa nhà trọ');
    }
  };

  const handleRoomSubmit = async (e) => {
    e.preventDefault();
    setRoomError('');

    const rent = Number(roomForm.rent);
    if (!Number.isSafeInteger(rent) || rent < 0) {
      setRoomError('Giá thuê phải là số nguyên không âm.');
      return;
    }

    try {
      const payload = {
        name: roomForm.name,
        property: roomForm.property,
        rent: Number(roomForm.rent),
        area: Number(roomForm.area),
        status: roomForm.status,
        description: roomForm.description
      };

      if (editingRoomId) {
        await apiClient(`/rooms/${editingRoomId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
      } else {
        await apiClient('/rooms', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }

      setRoomForm({
        name: '',
        property: properties[0]?._id || '',
        rent: '',
        area: '',
        status: 'vacant',
        description: ''
      });
      setEditingRoomId(null);
      fetchRooms();
    } catch (err) {
      setRoomError(err.message || 'Thao tác phòng thất bại');
    }
  };

  const handleEditRoom = (room) => {
    setEditingRoomId(room._id);
    setRoomForm({
      name: room.name,
      property: room.property?._id || room.property,
      rent: room.rent,
      area: room.area,
      status: room.status,
      description: room.description || ''
    });
  };

  const handleDeleteRoom = async (id) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa phòng này không?')) return;
    setRoomError('');
    try {
      await apiClient(`/rooms/${id}`, { method: 'DELETE' });
      fetchRooms();
    } catch (err) {
      setRoomError(err.message || 'Không thể xóa phòng');
    }
  };

  const formatCurrency = (val) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val || 0);
  };

  const renderStatusBadge = (status) => {
    const map = {
      vacant: { label: 'Còn trống', color: '#16a34a', bg: '#dcfce7' },
      occupied: { label: 'Đang thuê', color: '#2563eb', bg: '#dbeafe' },
      under_repair: { label: 'Đang sửa chữa', color: '#d97706', bg: '#fef3c7' }
    };
    const s = map[status] || { label: status, color: '#4b5563', bg: '#f3f4f6' };
    return (
      <span style={{ padding: '0.2rem 0.6rem', borderRadius: '4px', fontSize: '0.85rem', fontWeight: 600, color: s.color, backgroundColor: s.bg }}>
        {s.label}
      </span>
    );
  };

  return (
    <div style={{ maxWidth: '1100px', margin: '2rem auto', padding: '0 1rem' }}>
      <h1 style={{ fontSize: '1.8rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>Quản lý Nhà & Phòng trọ</h1>

      <div style={{ display: 'flex', gap: '1rem', borderBottom: '2px solid #e5e7eb', marginBottom: '1.5rem' }}>
        <button
          onClick={() => setActiveTab('properties')}
          style={{
            padding: '0.75rem 1.5rem',
            fontWeight: 600,
            border: 'none',
            borderBottom: activeTab === 'properties' ? '3px solid #2563eb' : 'none',
            color: activeTab === 'properties' ? '#2563eb' : '#6b7280',
            backgroundColor: 'transparent',
            cursor: 'pointer'
          }}
        >
          Nhà trọ ({properties.length})
        </button>
        <button
          onClick={() => setActiveTab('rooms')}
          style={{
            padding: '0.75rem 1.5rem',
            fontWeight: 600,
            border: 'none',
            borderBottom: activeTab === 'rooms' ? '3px solid #2563eb' : 'none',
            color: activeTab === 'rooms' ? '#2563eb' : '#6b7280',
            backgroundColor: 'transparent',
            cursor: 'pointer'
          }}
        >
          Phòng trọ ({rooms.length})
        </button>
      </div>

      {activeTab === 'properties' && (
        <div>
          {propertyError && (
            <div style={{ padding: '0.75rem', marginBottom: '1rem', backgroundColor: '#fee2e2', color: '#b91c1c', borderRadius: '4px' }}>
              {propertyError}
            </div>
          )}

          <div style={{ backgroundColor: '#f9fafb', padding: '1.5rem', borderRadius: '8px', marginBottom: '2rem', border: '1px solid #e5e7eb' }}>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '1rem' }}>
              {editingPropId ? 'Cập nhật nhà trọ' : 'Thêm nhà trọ mới'}
            </h2>
            <form onSubmit={handlePropertySubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem' }}>Tên nhà trọ:</label>
                <input
                  type="text"
                  required
                  value={propForm.name}
                  onChange={(e) => setPropForm({ ...propForm, name: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '4px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem' }}>Địa chỉ:</label>
                <input
                  type="text"
                  required
                  value={propForm.address}
                  onChange={(e) => setPropForm({ ...propForm, address: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '4px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem' }}>Đơn giá điện (đ/kWh):</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={propForm.electricityRate}
                  onChange={(e) => setPropForm({ ...propForm, electricityRate: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '4px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem' }}>Đơn giá nước (đ/m³):</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={propForm.waterRate}
                  onChange={(e) => setPropForm({ ...propForm, waterRate: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '4px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem' }}>Phí dịch vụ (đ/tháng):</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={propForm.serviceFee}
                  onChange={(e) => setPropForm({ ...propForm, serviceFee: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '4px' }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem' }}>
                <button
                  type="submit"
                  style={{ padding: '0.6rem 1.2rem', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}
                >
                  {editingPropId ? 'Cập nhật' : 'Thêm mới'}
                </button>
                {editingPropId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPropId(null);
                      setPropForm({ name: '', address: '', electricityRate: '', waterRate: '', serviceFee: '' });
                    }}
                    style={{ padding: '0.6rem 1rem', backgroundColor: '#6b7280', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                  >
                    Hủy
                  </button>
                )}
              </div>
            </form>
          </div>

          {loadingProperties ? (
            <p>Đang tải danh sách nhà trọ...</p>
          ) : properties.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#6b7280' }}>Chưa có nhà trọ nào. Hãy thêm nhà trọ đầu tiên!</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ backgroundColor: '#f3f4f6', borderBottom: '2px solid #e5e7eb' }}>
                  <th style={{ padding: '0.75rem' }}>Tên nhà</th>
                  <th style={{ padding: '0.75rem' }}>Địa chỉ</th>
                  <th style={{ padding: '0.75rem' }}>Giá điện</th>
                  <th style={{ padding: '0.75rem' }}>Giá nước</th>
                  <th style={{ padding: '0.75rem' }}>Phí DV</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {properties.map((p) => (
                  <tr key={p._id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                    <td style={{ padding: '0.75rem', fontWeight: 600 }}>{p.name}</td>
                    <td style={{ padding: '0.75rem' }}>{p.address}</td>
                    <td style={{ padding: '0.75rem' }}>{formatCurrency(p.electricityRate)}/kWh</td>
                    <td style={{ padding: '0.75rem' }}>{formatCurrency(p.waterRate)}/m³</td>
                    <td style={{ padding: '0.75rem' }}>{formatCurrency(p.serviceFee)}/tháng</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                      <button
                        onClick={() => handleEditProperty(p)}
                        style={{ marginRight: '0.5rem', padding: '0.3rem 0.6rem', backgroundColor: '#3b82f6', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                      >
                        Sửa
                      </button>
                      <button
                        onClick={() => handleDeleteProperty(p._id)}
                        style={{ padding: '0.3rem 0.6rem', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                      >
                        Xóa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'rooms' && (
        <div>
          {roomError && (
            <div style={{ padding: '0.75rem', marginBottom: '1rem', backgroundColor: '#fee2e2', color: '#b91c1c', borderRadius: '4px' }}>
              {roomError}
            </div>
          )}

          <div style={{ backgroundColor: '#f9fafb', padding: '1.5rem', borderRadius: '8px', marginBottom: '2rem', border: '1px solid #e5e7eb' }}>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '1rem' }}>
              {editingRoomId ? 'Cập nhật phòng trọ' : 'Thêm phòng mới'}
            </h2>
            <form onSubmit={handleRoomSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem' }}>Số / Tên phòng:</label>
                <input
                  type="text"
                  required
                  placeholder="P101"
                  value={roomForm.name}
                  onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '4px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem' }}>Thuộc nhà trọ:</label>
                <select
                  required
                  value={roomForm.property}
                  onChange={(e) => setRoomForm({ ...roomForm, property: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '4px' }}
                >
                  <option value="">-- Chọn nhà trọ --</option>
                  {properties.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem' }}>Giá thuê (đ/tháng):</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={roomForm.rent}
                  onChange={(e) => setRoomForm({ ...roomForm, rent: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '4px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem' }}>Diện tích (m²):</label>
                <input
                  type="number"
                  min="1"
                  step="0.1"
                  required
                  value={roomForm.area}
                  onChange={(e) => setRoomForm({ ...roomForm, area: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '4px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem' }}>Trạng thái:</label>
                <select
                  value={roomForm.status}
                  onChange={(e) => setRoomForm({ ...roomForm, status: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '4px' }}
                >
                  <option value="vacant">Còn trống (vacant)</option>
                  <option value="under_repair">Đang sửa chữa (under_repair)</option>
                  {roomForm.status === 'occupied' && (
                    <option value="occupied" disabled>Đang thuê (occupied - cập nhật qua hợp đồng)</option>
                  )}
                </select>
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem' }}>Mô tả thêm:</label>
                <input
                  type="text"
                  placeholder="Gác lửng, ban công thoáng mát..."
                  value={roomForm.description}
                  onChange={(e) => setRoomForm({ ...roomForm, description: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '4px' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="submit"
                  style={{ padding: '0.6rem 1.2rem', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}
                >
                  {editingRoomId ? 'Cập nhật phòng' : 'Thêm phòng'}
                </button>
                {editingRoomId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRoomId(null);
                      setRoomForm({ name: '', property: properties[0]?._id || '', rent: '', area: '', status: 'vacant', description: '' });
                    }}
                    style={{ padding: '0.6rem 1rem', backgroundColor: '#6b7280', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                  >
                    Hủy
                  </button>
                )}
              </div>
            </form>
          </div>

          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
            <div>
              <label style={{ marginRight: '0.5rem', fontSize: '0.9rem' }}>Lọc theo nhà:</label>
              <select
                value={selectedPropertyFilter}
                onChange={(e) => setSelectedPropertyFilter(e.target.value)}
                style={{ padding: '0.4rem', borderRadius: '4px', border: '1px solid #d1d5db' }}
              >
                <option value="">Tất cả các nhà</option>
                {properties.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ marginRight: '0.5rem', fontSize: '0.9rem' }}>Lọc theo trạng thái:</label>
              <select
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value)}
                style={{ padding: '0.4rem', borderRadius: '4px', border: '1px solid #d1d5db' }}
              >
                <option value="">Tất cả trạng thái</option>
                <option value="vacant">Còn trống</option>
                <option value="occupied">Đang thuê</option>
                <option value="under_repair">Đang sửa chữa</option>
              </select>
            </div>
          </div>

          {loadingRooms ? (
            <p>Đang tải danh sách phòng...</p>
          ) : rooms.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#6b7280' }}>Không tìm thấy phòng trọ nào.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ backgroundColor: '#f3f4f6', borderBottom: '2px solid #e5e7eb' }}>
                  <th style={{ padding: '0.75rem' }}>Phòng</th>
                  <th style={{ padding: '0.75rem' }}>Nhà trọ</th>
                  <th style={{ padding: '0.75rem' }}>Giá thuê</th>
                  <th style={{ padding: '0.75rem' }}>Diện tích</th>
                  <th style={{ padding: '0.75rem' }}>Trạng thái</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {rooms.map((r) => (
                  <tr key={r._id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                    <td style={{ padding: '0.75rem', fontWeight: 600 }}>{r.name}</td>
                    <td style={{ padding: '0.75rem' }}>{r.property?.name || 'N/A'}</td>
                    <td style={{ padding: '0.75rem' }}>{formatCurrency(r.rent)}/tháng</td>
                    <td style={{ padding: '0.75rem' }}>{r.area} m²</td>
                    <td style={{ padding: '0.75rem' }}>{renderStatusBadge(r.status)}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                      <button
                        onClick={() => handleEditRoom(r)}
                        style={{ marginRight: '0.5rem', padding: '0.3rem 0.6rem', backgroundColor: '#3b82f6', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                      >
                        Sửa
                      </button>
                      <button
                        onClick={() => handleDeleteRoom(r._id)}
                        style={{ padding: '0.3rem 0.6rem', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                      >
                        Xóa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
