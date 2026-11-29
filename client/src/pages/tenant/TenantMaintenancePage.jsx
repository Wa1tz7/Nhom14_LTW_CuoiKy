import React, { useState, useRef, useCallback, useEffect } from 'react';
import useFetch from '../../hooks/useFetch';
import apiClient from '../../services/apiClient';

const MAX_FILES = 5;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png'];

const STATUS_META = {
  new: { label: 'Mới (new)', badgeClass: 'badge-blue' },
  in_progress: { label: 'Đang xử lý (in_progress)', badgeClass: 'badge-orange' },
  completed: { label: 'Hoàn thành (completed)', badgeClass: 'badge-green' }
};

const TenantMaintenancePage = () => {
  const [description, setDescription] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [formError, setFormError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    const urls = selectedFiles.map((file) => URL.createObjectURL(file));
    setPreviewUrls(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [selectedFiles]);

  const fetchMyRequests = useCallback(async () => {
    const res = await apiClient('/maintenance');
    return Array.isArray(res?.data) ? res.data : [];
  }, []);

  const {
    data: requests,
    loading,
    error,
    refetch
  } = useFetch(fetchMyRequests, { initialData: [] });

  const resetFileInput = () => {
    setSelectedFiles([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e) => {
    setFormError('');
    setSubmitSuccess('');

    const files = Array.from(e.target.files || []);
    if (files.length === 0) {
      setSelectedFiles([]);
      return;
    }

    if (files.length > MAX_FILES) {
      setFormError(`Chỉ được chọn tối đa ${MAX_FILES} ảnh.`);
      resetFileInput();
      return;
    }

    for (const file of files) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setFormError(`File "${file.name}" không hợp lệ. Chỉ nhận JPG hoặc PNG.`);
        resetFileInput();
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        setFormError(`File "${file.name}" vượt quá dung lượng 5MB.`);
        resetFileInput();
        return;
      }
    }

    setSelectedFiles(files);
  };

  const handleRemoveSelectedFile = (indexToRemove) => {
    const nextFiles = selectedFiles.filter((_, idx) => idx !== indexToRemove);
    setSelectedFiles(nextFiles);
    if (nextFiles.length === 0 && fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitSuccess('');

    const trimmedDesc = description.trim();
    if (!trimmedDesc) {
      setFormError('Vui lòng nhập mô tả sự cố cần bảo trì.');
      return;
    }

    if (selectedFiles.length > MAX_FILES) {
      setFormError(`Chỉ được tải lên tối đa ${MAX_FILES} ảnh.`);
      return;
    }

    const formData = new FormData();
    formData.append('description', trimmedDesc);
    selectedFiles.forEach((file) => {
      formData.append('images', file);
    });

    setSubmitting(true);
    try {
      await apiClient('/maintenance', {
        method: 'POST',
        body: formData
      });

      setDescription('');
      resetFileInput();
      setSubmitSuccess('Đã gửi yêu cầu bảo trì thành công.');
      await refetch();
    } catch (err) {
      setFormError(
        err?.data?.error || err?.message || 'Không thể gửi yêu cầu bảo trì. Vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section>
      <h2 className="page-title">Yêu cầu bảo trì của tôi</h2>
      <p className="page-sub">
        Gửi mô tả sự cố kèm ảnh minh họa và theo dõi tiến độ xử lý từ chủ trọ.
      </p>

      <form
        onSubmit={handleSubmit}
        style={{
          background: 'var(--theme-surface)',
          border: '1px solid var(--theme-border)',
          borderRadius: 10,
          padding: 20,
          maxWidth: 680,
          marginBottom: 24
        }}
      >
        <h3 style={{ margin: '0 0 14px' }}>Gửi yêu cầu mới</h3>

        <div className="field">
          <label htmlFor="maintenance-description">Mô tả sự cố *</label>
          <textarea
            id="maintenance-description"
            className="control"
            rows={4}
            placeholder="Ví dụ: Vòi nước bồn rửa bị rò rỉ, điều hòa không mát..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div className="field">
          <label htmlFor="maintenance-images">
            Ảnh minh họa (tối đa {MAX_FILES} ảnh, JPG/PNG, mỗi ảnh ≤ 5MB)
          </label>
          <input
            id="maintenance-images"
            ref={fileInputRef}
            type="file"
            className="control"
            accept="image/jpeg,image/png"
            multiple
            onChange={handleFileChange}
            disabled={submitting}
          />
        </div>

        {selectedFiles.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div
              style={{
                fontSize: 13,
                color: 'var(--theme-muted)',
                marginBottom: 8
              }}
            >
              Đã chọn {selectedFiles.length} ảnh:
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {previewUrls.map((url, idx) => (
                <div
                  key={`${selectedFiles[idx]?.name}-${idx}`}
                  style={{
                    position: 'relative',
                    width: 92,
                    height: 92
                  }}
                >
                  <img
                    src={url}
                    alt={`Xem trước ${idx + 1}`}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      borderRadius: 8,
                      border: '1px solid var(--theme-border)'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSelectedFile(idx)}
                    disabled={submitting}
                    aria-label={`Xóa ảnh ${idx + 1}`}
                    style={{
                      position: 'absolute',
                      top: -6,
                      right: -6,
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      border: 0,
                      background: '#dc2626',
                      color: '#fff',
                      cursor: 'pointer',
                      lineHeight: 1
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {formError && <div className="error-box">{formError}</div>}
        {submitSuccess && <div className="success-box">{submitSuccess}</div>}

        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? 'Đang gửi...' : 'Gửi yêu cầu bảo trì'}
        </button>
      </form>

      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 14
          }}
        >
          <h3 style={{ margin: 0 }}>Danh sách yêu cầu đã gửi</h3>
          <button
            type="button"
            className="btn btn-outline"
            onClick={refetch}
            disabled={loading}
          >
            Làm mới
          </button>
        </div>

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
          <div className="empty-state">Bạn chưa gửi yêu cầu bảo trì nào.</div>
        )}

        {!loading && !error && requests.length > 0 && (
          <div
            style={{
              display: 'grid',
              gap: 14,
              maxWidth: 780
            }}
          >
            {requests.map((item) => {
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
                    gap: 8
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
                    <strong>Phòng: {item.room?.name || 'Đang cập nhật'}</strong>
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
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 8,
                        marginTop: 4
                      }}
                    >
                      {item.imagePaths.map((imgPath, idx) => (
                        <img
                          key={`${item._id}-img-${idx}`}
                          src={imgPath}
                          alt={`Ảnh bảo trì ${idx + 1}`}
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
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

export default TenantMaintenancePage;