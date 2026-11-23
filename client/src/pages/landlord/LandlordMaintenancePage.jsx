import React, { useState, useCallback } from 'react';
import useFetch from '../../hooks/useFetch';
import apiClient from '../../services/apiClient';

const STATUS_LABELS = {
  new: 'Mới (new)',
  in_progress: 'Đang xử lý (in_progress)',
  completed: 'Hoàn thành (completed)'
};

const NEXT_STATUS_MAP = {
  new: { nextStatus: 'in_progress', label: 'Bắt đầu xử lý (in_progress)' },
  in_progress: { nextStatus: 'completed', label: 'Đánh dấu hoàn thành (completed)' }
};

const LandlordMaintenancePage = () => {
  const [statusFilter, setStatusFilter] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const fetchMaintenanceList = useCallback(async () => {
    const query = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
    const res = await apiClient(`/maintenance${query}`);
    const items = Array.isArray(res?.data) ? res.data : [];
    if (!statusFilter) return items;
    return items.filter((item) => item.status === statusFilter);
  }, [statusFilter]);

  const {
    data: requests,
    loading,
    error,
    refetch
  } = useFetch(fetchMaintenanceList, { initialData: [] });

  const handleUpdateStatus = async (requestId, nextStatus) => {
    setActionError('');
    setActionSuccess('');
    setUpdatingId(requestId);

    try {
      await apiClient(`/maintenance/${requestId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus })
      });
      setActionSuccess(`Đã cập nhật trạng thái sang "${nextStatus}".`);
      await refetch();
    } catch (err) {
      setActionError(
        err?.data?.error || err?.message || 'Không thể cập nhật trạng thái yêu cầu bảo trì.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <section>
      <header>
        <h2>Quản lý yêu cầu bảo trì (Chủ trọ)</h2>

        <div>
          <label htmlFor="landlord-status-filter">Lọc trạng thái: </label>
          <select
            id="landlord-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Tất cả</option>
            <option value="new">Mới (new)</option>
            <option value="in_progress">Đang xử lý (in_progress)</option>
            <option value="completed">Hoàn thành (completed)</option>
          </select>

          <button type="button" onClick={refetch} disabled={loading}>
            Làm mới
          </button>
        </div>
      </header>

      {actionError && <p style={{ color: 'red' }}>{actionError}</p>}
      {actionSuccess && <p style={{ color: 'green' }}>{actionSuccess}</p>}
      {loading && <p>Đang tải danh sách yêu cầu bảo trì...</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {!loading && !error && requests.length === 0 && (
        <p>Không có yêu cầu bảo trì nào.</p>
      )}

      {!loading && requests.length > 0 && (
        <ul>
          {requests.map((item) => {
            const nextAction = NEXT_STATUS_MAP[item.status];
            const isUpdating = updatingId === item._id;

            return (
              <li key={item._id}>
                <p>
                  <strong>Trạng thái:</strong> {STATUS_LABELS[item.status] || item.status}
                </p>
                <p>
                  <strong>Phòng:</strong> {item.room?.name || 'Đang cập nhật'}
                </p>
                <p>
                  <strong>Người gửi:</strong>{' '}
                  {item.tenant?.name || item.tenant?.email || 'Người thuê'}
                </p>
                <p>
                  <strong>Mô tả:</strong> {item.description}
                </p>
                {item.createdAt && (
                  <p>
                    <strong>Thời gian gửi:</strong>{' '}
                    {new Date(item.createdAt).toLocaleString('vi-VN')}
                  </p>
                )}

                {Array.isArray(item.imagePaths) && item.imagePaths.length > 0 && (
                  <div>
                    <strong>Ảnh đính kèm:</strong>
                    <div>
                      {item.imagePaths.map((imgPath, idx) => (
                        <img
                          key={`${item._id}-img-${idx}`}
                          src={imgPath}
                          alt={`Ảnh sự cố ${idx + 1}`}
                          style={{
                            maxWidth: 160,
                            maxHeight: 160,
                            objectFit: 'cover',
                            marginRight: 8
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {nextAction ? (
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => handleUpdateStatus(item._id, nextAction.nextStatus)}
                  >
                    {isUpdating ? 'Đang cập nhật...' : nextAction.label}
                  </button>
                ) : (
                  <span>Đã hoàn tất xử lý</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default LandlordMaintenancePage;