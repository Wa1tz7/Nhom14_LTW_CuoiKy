import React, { useState, useCallback, useRef, useEffect } from 'react';
import useFetch from '../../hooks/useFetch';
import apiClient from '../../services/apiClient';
import '../../assets/tenant-portal.css';

const STATUS_LABELS = {
  new: 'Mới (new)',
  in_progress: 'Đang xử lý (in_progress)',
  completed: 'Hoàn thành (completed)'
};

const API_ORIGIN =
  import.meta.env.VITE_API_ORIGIN ||
  (import.meta.env.VITE_API_URL
    ? String(import.meta.env.VITE_API_URL).replace(/\/api\/?$/, '')
    : 'http://localhost:5000');

const resolveImageUrl = (rawPath) => {
  if (!rawPath) return '';
  const str = String(rawPath).trim().replace(/\\/g, '/');
  if (/^https?:\/\//i.test(str)) return str;

  const normalizedPath = str.startsWith('/uploads/')
    ? str
    : str.startsWith('uploads/')
      ? `/${str}`
      : `/uploads/maintenance/${str.replace(/^\/+/, '')}`;

  return `${API_ORIGIN}${normalizedPath}`;
};

const statusBadgeClass = (status) => {
  if (status === 'completed') return 'tp-badge--paid';
  if (status === 'in_progress') return 'tp-badge--warn';
  return 'tp-badge--muted';
};

const TenantMaintenancePage = () => {
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [previewImage, setPreviewImage] = useState(null);
  const fileInputRef = useRef(null);

  const fetchMyRequests = useCallback(async () => {
    const res = await apiClient('/maintenance/my');
    return Array.isArray(res?.data) ? res.data : [];
  }, []);

  const {
    data: requests,
    loading,
    error,
    refetch
  } = useFetch(fetchMyRequests, { initialData: [] });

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

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []);
    setFiles(selected);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');

    const trimmed = description.trim();
    if (!trimmed) {
      setSubmitError('Vui lòng nhập mô tả sự cố cần bảo trì.');
      return;
    }

    if (files.length > 5) {
      setSubmitError('Chỉ được tải lên tối đa 5 ảnh.');
      return;
    }

    const formData = new FormData();
    formData.append('description', trimmed);
    files.forEach((file) => {
      formData.append('images', file);
    });

    setSubmitting(true);
    try {
      await apiClient('/maintenance', {
        method: 'POST',
        body: formData
      });
      setDescription('');
      setFiles([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setSubmitSuccess('Đã gửi yêu cầu bảo trì thành công.');
      await refetch();
    } catch (err) {
      setSubmitError(
        err?.data?.error || err?.message || 'Không thể gửi yêu cầu bảo trì.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="tp-page">
      <header className="tp-header">
        <div>
          <span className="tp-eyebrow">KHU VỰC NGƯỜI THUÊ</span>
          <h1 className="tp-title">Yêu cầu bảo trì của tôi</h1>
          <p className="tp-subtitle">Gửi phản ánh sự cố kèm ảnh minh họa và theo dõi tiến độ xử lý.</p>
        </div>
      </header>

      <div className="tp-card">
        <h2 className="tp-card-title">Gửi yêu cầu mới</h2>

        <form onSubmit={handleSubmit}>
          <div className="tp-field" style={{ marginBottom: 14 }}>
            <label htmlFor="maintenance-description">Mô tả sự cố *</label>
            <textarea
              id="maintenance-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ví dụ: Vòi nước bồn rửa bị rò rỉ, điều hòa không mát..."
              disabled={submitting}
            />
          </div>

          <div className="tp-field" style={{ marginBottom: 16 }}>
            <label htmlFor="maintenance-images">
              Ảnh minh họa (tối đa 5 ảnh, JPG/PNG, mỗi ảnh ≤ 5MB)
            </label>
            <input
              ref={fileInputRef}
              id="maintenance-images"
              type="file"
              accept="image/jpeg,image/png,image/jpg,image/webp"
              multiple
              onChange={handleFileChange}
              disabled={submitting}
            />
          </div>

          {submitError && (
            <div className="tp-alert tp-alert--error" role="alert">
              {submitError}
            </div>
          )}
          {submitSuccess && (
            <div className="tp-alert tp-alert--success" role="status">
              {submitSuccess}
            </div>
          )}

          <button
            type="submit"
            className="tp-btn tp-btn--primary"
            disabled={submitting}
          >
            {submitting ? 'Đang gửi...' : 'Gửi yêu cầu bảo trì'}
          </button>
        </form>
      </div>

      <div className="tp-card">
        <div className="tp-header" style={{ marginBottom: 14 }}>
          <h2 className="tp-card-title" style={{ margin: 0 }}>
            Danh sách yêu cầu đã gửi
          </h2>
          <button
            type="button"
            className="tp-btn tp-btn--secondary tp-btn--sm"
            onClick={refetch}
            disabled={loading}
          >
            Làm mới
          </button>
        </div>

        {loading && <p className="tp-empty">Đang tải danh sách yêu cầu bảo trì...</p>}
        {error && (
          <div className="tp-alert tp-alert--error" role="alert">
            {error}
          </div>
        )}

        {!loading && !error && requests.length === 0 && (
          <p className="tp-empty">Bạn chưa gửi yêu cầu bảo trì nào.</p>
        )}

        {!loading && requests.length > 0 && (
          <ul className="tp-bill-list">
            {requests.map((item) => (
              <li key={item._id} className="tp-bill-item">
                <div style={{ flex: '1 1 100%' }}>
                  <div className="tp-bill-meta" style={{ marginBottom: 8 }}>
                    <span className={`tp-badge ${statusBadgeClass(item.status)}`}>
                      {STATUS_LABELS[item.status] || item.status}
                    </span>
                    {item.room?.name && <span>Phòng: {item.room.name}</span>}
                    {item.createdAt && (
                      <span className="tp-info-label">
                        {new Date(item.createdAt).toLocaleString('vi-VN')}
                      </span>
                    )}
                  </div>

                  <p style={{ margin: 0, lineHeight: 1.5 }}>{item.description}</p>

                  {Array.isArray(item.imagePaths) && item.imagePaths.length > 0 && (
                    <div className="tp-thumbs">
                      {item.imagePaths.map((imgPath, idx) => {
                        const imageUrl = resolveImageUrl(imgPath);
                        const altText = `Ảnh minh họa ${idx + 1}`;
                        return (
                          <img
                            key={`${item._id}-img-${idx}`}
                            src={imageUrl}
                            alt={altText}
                            className="tp-thumb"
                            style={{ cursor: 'zoom-in' }}
                            onClick={() => setPreviewImage({ src: imageUrl, alt: altText })}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.82)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            zIndex: 1000
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ position: 'relative', maxWidth: '90vw', maxHeight: '90vh' }}
          >
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              aria-label="Đóng ảnh phóng to"
              style={{
                position: 'absolute',
                top: -12,
                right: -12,
                width: 32,
                height: 32,
                borderRadius: '50%',
                border: 'none',
                backgroundColor: '#fff',
                color: '#111',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              ✕
            </button>
            <img
              src={previewImage.src}
              alt={previewImage.alt}
              style={{
                display: 'block',
                maxWidth: '90vw',
                maxHeight: '85vh',
                objectFit: 'contain',
                borderRadius: 8
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
};

export default TenantMaintenancePage;