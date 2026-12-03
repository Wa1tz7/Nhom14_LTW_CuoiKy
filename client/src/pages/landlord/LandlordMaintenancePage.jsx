import React, { useState, useCallback, useEffect } from 'react';
import useFetch from '../../hooks/useFetch';
import apiClient from '../../services/apiClient';
import '../../assets/landlord-workflow.css';


const STATUS_META = {
  new: { label: 'Mới (new)', statusClass: 'lw-status--muted' },
  in_progress: { label: 'Đang xử lý (in_progress)', statusClass: 'lw-status--danger' },
  completed: { label: 'Hoàn thành (completed)', statusClass: 'lw-status--active' }
};

const NEXT_STATUS_MAP = {
  new: { nextStatus: 'in_progress', label: 'Bắt đầu xử lý (in_progress)' },
  in_progress: { nextStatus: 'completed', label: 'Đánh dấu hoàn thành (completed)' }
};

const API_ORIGIN =
  import.meta.env.VITE_API_ORIGIN ||
  (typeof window !== 'undefined' && window.location.port === '5173'
    ? 'http://localhost:5000'
    : '');

const resolveMaintenanceImageUrl = (rawPath) => {
  if (!rawPath || typeof rawPath !== 'string') return '';
  const trimmed = rawPath.trim();
  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }

  let normalized = trimmed.replace(/\\/g, '/').replace(/^\/+/, '');
  if (normalized.startsWith('server/')) {
    normalized = normalized.slice('server/'.length);
  }

  return `${API_ORIGIN}/${normalized}`;
};

const LandlordMaintenancePage = () => {
  const [statusFilter, setStatusFilter] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [previewImage, setPreviewImage] = useState(null);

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

  useEffect(() => {
    if (!previewImage) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPreviewImage(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewImage]);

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
    <main className="lw-page">
      <header className="lw-page-header">
        <div>
          <span className="lw-eyebrow">VẬN HÀNH & SỰ CỐ</span>
          <h1>Quản lý yêu cầu bảo trì</h1>
          <p>Tiếp nhận phản ánh sự cố từ người thuê, kiểm tra ảnh hiện trạng và cập nhật tiến độ xử lý.</p>
        </div>

        <button
          type="button"
          className="lw-button lw-button--secondary"
          onClick={refetch}
          disabled={loading || Boolean(updatingId)}
        >
          Làm mới
        </button>
      </header>

      {actionError && (
        <div className="lw-alert lw-alert--error" role="alert">
          {actionError}
        </div>
      )}

      {actionSuccess && (
        <div className="lw-alert lw-alert--success" role="status">
          {actionSuccess}
        </div>
      )}

      <div className="lw-panel lw-panel--filter">
        <div className="lw-filters">
          <div className="lw-field">
            <label htmlFor="landlord-status-filter">Lọc theo trạng thái</label>
            <select
              id="landlord-status-filter"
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
            className="lw-button lw-button--secondary"
            onClick={() => setStatusFilter('')}
            disabled={loading || !statusFilter}
          >
            Xóa lọc
          </button>
        </div>
      </div>

      {loading && <div className="lw-panel">Đang tải danh sách yêu cầu bảo trì...</div>}

      {error && (
        <div className="lw-alert lw-alert--error" role="alert">
          {error}{' '}
          <button
            type="button"
            className="lw-button lw-button--secondary lw-button--small"
            onClick={refetch}
          >
            Thử lại
          </button>
        </div>
      )}

      {!loading && !error && requests.length === 0 && (
        <div className="lw-panel lw-empty">Không có yêu cầu bảo trì nào.</div>
      )}

      {!loading && !error && requests.length > 0 && (
        <div style={{ display: 'grid', gap: 16 }}>
          {requests.map((item) => {
            const nextAction = NEXT_STATUS_MAP[item.status];
            const isUpdating = updatingId === item._id;
            const statusInfo = STATUS_META[item.status] || {
              label: item.status,
              statusClass: 'lw-status--muted'
            };

            return (
              <article key={item._id} className="lw-panel">
                <div className="lw-section-heading" style={{ marginBottom: 12 }}>
                  <div>
                    <h2>Phòng: {item.room?.name || 'Đang cập nhật'}</h2>
                    <p>
                      Người gửi: {item.tenant?.name || item.tenant?.email || 'Người thuê'}
                      {item.createdAt
                        ? ` · ${new Date(item.createdAt).toLocaleString('vi-VN')}`
                        : ''}
                    </p>
                  </div>

                  <span className={`lw-status ${statusInfo.statusClass}`}>
                    {statusInfo.label}
                  </span>
                </div>

                <p style={{ margin: '0 0 14px', lineHeight: 1.6 }}>{item.description}</p>

                {Array.isArray(item.imagePaths) && item.imagePaths.length > 0 && (
                  <div style={{ marginBottom: 14 }}>
                    <small className="lw-hint" style={{ marginBottom: 8 }}>
                      Ảnh đính kèm ({item.imagePaths.length}) — bấm vào ảnh để phóng to:
                    </small>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                      {item.imagePaths.map((imgPath, idx) => {
                        const resolvedUrl = resolveMaintenanceImageUrl(imgPath);
                        const label = `Ảnh sự cố ${idx + 1} / ${item.imagePaths.length}`;

                        return (
                          <button
                            key={`${item._id}-img-${idx}`}
                            type="button"
                            onClick={() =>
                              setPreviewImage({
                                src: resolvedUrl,
                                alt: label,
                                roomName: item.room?.name || 'Phòng'
                              })
                            }
                            style={{
                              padding: 0,
                              border: '1px solid var(--lw-border)',
                              borderRadius: 10,
                              overflow: 'hidden',
                              background: 'transparent',
                              cursor: 'zoom-in',
                              width: 120,
                              height: 120
                            }}
                            title="Bấm để phóng to ảnh"
                          >
                            <img
                              src={resolvedUrl}
                              alt={label}
                              style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                display: 'block'
                              }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    borderTop: '1px solid var(--lw-border)',
                    paddingTop: 12
                  }}
                >
                  {nextAction ? (
                    <button
                      type="button"
                      className="lw-button lw-button--primary lw-button--small"
                      disabled={isUpdating}
                      onClick={() => handleUpdateStatus(item._id, nextAction.nextStatus)}
                    >
                      {isUpdating ? 'Đang cập nhật...' : nextAction.label}
                    </button>
                  ) : (
                    <span className="lw-status lw-status--active">Đã hoàn tất xử lý</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {previewImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewImage.alt}
          onClick={() => setPreviewImage(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            backgroundColor: 'rgba(15, 23, 42, 0.82)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: '90vw',
              maxHeight: '88vh',
              background: 'var(--lw-surface)',
              color: 'var(--lw-text)',
              borderRadius: 14,
              padding: 14,
              border: '1px solid var(--lw-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16
              }}
            >
              <strong style={{ fontSize: 14 }}>
                {previewImage.roomName} — {previewImage.alt}
              </strong>
              <button
                type="button"
                className="lw-button lw-button--secondary lw-button--small"
                onClick={() => setPreviewImage(null)}
              >
                Đóng (Esc)
              </button>
            </div>

            <img
              src={previewImage.src}
              alt={previewImage.alt}
              style={{
                maxWidth: '82vw',
                maxHeight: '75vh',
                objectFit: 'contain',
                borderRadius: 10,
                display: 'block'
              }}
            />
          </div>
        </div>
      )}
    </main>
  );
};

export default LandlordMaintenancePage;