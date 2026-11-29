import React, { useState, useCallback } from 'react';
import useFetch from '../../hooks/useFetch';
import apiClient from '../../services/apiClient';

const STATUS_META = {
  new: { label: 'Mới (new)', badgeClass: 'badge-blue' },
  in_progress: { label: 'Đang xử lý (in_progress)', badgeClass: 'badge-orange' },
  completed: { label: 'Hoàn thành (completed)', badgeClass: 'badge-green' }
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
      <h2 className="page-title">Quản lý yêu cầu bảo trì</h2>
      <p className="page-sub">
        Tiếp nhận phản ánh sự cố từ người thuê, kiểm tra ảnh hiện trạng và cập nhật tiến độ xử lý.
      </p>

      <div
        className="filter-bar"
        style={{ gridTemplateColumns: 'minmax(220px, 320px) auto auto' }}
      >
        <div className="field">
          <label htmlFor="landlord-status-filter">Lọc theo trạng thái</label>
          <select
            id="landlord-status-filter"
            className="control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            disabled={loading}
          >
            <option value="">Tất cả</option>
            <option value="new">Mới (new)</option>
            <option value="in_progress">Đang xử lý (in_progress)</option>
            <option value="completed">Hoàn thành (completed)</option>
          </select>
        </div>

        <button
          type="button"
          className="btn btn-outline"
          onClick={() => setStatusFilter('')}
          disabled={loading || !statusFilter}
        >
          Xóa lọc
        </button>

        <button type="button" className="btn" onClick={refetch} disabled={loading}>
          Làm mới
        </button>
      </div>

      {actionError && <div className="error-box">{actionError}</div>}
      {actionSuccess && <div className="success-box">{actionSuccess}</div>}

      {loading && (
        <div className="spinner-wrap">
          <span className="spinner" />
          <span>Đang tải danh sách yêu cầu bảo trì...</span>
        </div>
      )}

      {error && (
        <div className="error-box">
          <span>{error}</span>
          <button type="button" className="btn btn-outline" onClick={refetch}>
            Thử lại
          </button>
        </div>
      )}

      {!loading && !error && requests.length === 0 && (
        <div className="empty-state">Không có yêu cầu bảo trì nào.</div>
      )}

      {!loading && !error && requests.length > 0 && (
        <div style={{ display: 'grid', gap: 14, maxWidth: 820 }}>
          {requests.map((item) => {
            const nextAction = NEXT_STATUS_MAP[item.status];
            const isUpdating = updatingId === item._id;
            const statusInfo = STATUS_META[item.status] || {
              label: item.status,
              badgeClass: 'badge-gray'
            };

            return (
              <article
                key={item._id}
                style={{
                  background: 'var(--theme-surface)',
                  border: '1px solid var(--theme-border)',
                  borderRadius: 10,
                  padding: 18,
                  display: 'grid',
                  gap: 10
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap'
                  }}
                >
                  <div>
                    <strong>Phòng: {item.room?.name || 'Đang cập nhật'}</strong>
                    <span style={{ color: 'var(--theme-muted)', marginLeft: 10, fontSize: 14 }}>
                      Người gửi: {item.tenant?.name || item.tenant?.email || 'Người thuê'}
                    </span>
                  </div>

                  <span className={`badge ${statusInfo.badgeClass}`}>
                    {statusInfo.label}
                  </span>
                </div>

                <p style={{ margin: 0 }}>{item.description}</p>

                {item.createdAt && (
                  <div style={{ fontSize: 13, color: 'var(--theme-muted)' }}>
                    Thời gian gửi: {new Date(item.createdAt).toLocaleString('vi-VN')}
                  </div>
                )}

                {Array.isArray(item.imagePaths) && item.imagePaths.length > 0 && (
                  <div>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: 'var(--theme-muted)',
                        marginBottom: 6
                      }}
                    >
                      Ảnh đính kèm ({item.imagePaths.length}):
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {item.imagePaths.map((imgPath, idx) => (
                        <img
                          key={`${item._id}-img-${idx}`}
                          src={imgPath}
                          alt={`Ảnh sự cố ${idx + 1}`}
                          style={{
                            width: 120,
                            height: 120,
                            objectFit: 'cover',
                            borderRadius: 8,
                            border: '1px solid var(--theme-border)'
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    borderTop: '1px solid var(--theme-border)',
                    paddingTop: 10,
                    marginTop: 2
                  }}
                >
                  {nextAction ? (
                    <button
                      type="button"
                      className="btn"
                      disabled={isUpdating}
                      onClick={() => handleUpdateStatus(item._id, nextAction.nextStatus)}
                    >
                      {isUpdating ? 'Đang cập nhật...' : nextAction.label}
                    </button>
                  ) : (
                    <span className="badge badge-green">Đã hoàn tất xử lý</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default LandlordMaintenancePage;