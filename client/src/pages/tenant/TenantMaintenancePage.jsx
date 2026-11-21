import React, { useState, useRef, useCallback } from 'react';
import useFetch from '../../hooks/useFetch';
import apiClient from '../../services/apiClient';

const MAX_FILES = 5;
const MAX_FILE_SIZE = 5 * 1024 * 1024; 
const ALLOWED_TYPES = ['image/jpeg', 'image/png'];

const STATUS_LABELS = {
  new: 'Mới (new)',
  in_progress: 'Đang xử lý (in_progress)',
  completed: 'Hoàn thành (completed)'
};

const TenantMaintenancePage = () => {
  const [description, setDescription] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [formError, setFormError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef(null);

  const fetchMyRequests = useCallback(async () => {
    const res = await apiClient.get('/maintenance');
    return res.data?.data || [];
  }, []);

  const {
    data: requests,
    loading,
    error,
    refetch
  } = useFetch(fetchMyRequests, { initialData: [] });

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
      setSelectedFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    for (const file of files) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setFormError(`File "${file.name}" không hợp lệ. Chỉ nhận JPG hoặc PNG.`);
        setSelectedFiles([]);
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        setFormError(`File "${file.name}" vượt quá dung lượng 5MB.`);
        setSelectedFiles([]);
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
    }

    setSelectedFiles(files);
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
      await apiClient.post('/maintenance', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      setDescription('');
      setSelectedFiles([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setSubmitSuccess('Đã gửi yêu cầu bảo trì thành công.');
      await refetch();
    } catch (err) {
      setFormError(
        err?.response?.data?.error || 'Không thể gửi yêu cầu bảo trì. Vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section>
      <h2>Yêu cầu bảo trì của tôi</h2>

      <form onSubmit={handleSubmit}>
        <h3>Gửi yêu cầu mới</h3>

        <div>
          <label htmlFor="maintenance-description">Mô tả sự cố *</label>
          <textarea
            id="maintenance-description"
            rows={4}
            placeholder="Ví dụ: Vòi nước bồn rửa bị rò rỉ, điều hòa không mát..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div>
          <label htmlFor="maintenance-images">
            Ảnh minh họa (tối đa {MAX_FILES} ảnh, JPG/PNG, mỗi ảnh ≤ 5MB)
          </label>
          <input
            id="maintenance-images"
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png"
            multiple
            onChange={handleFileChange}
            disabled={submitting}
          />
          {selectedFiles.length > 0 && (
            <p>Đã chọn {selectedFiles.length} ảnh: {selectedFiles.map((f) => f.name).join(', ')}</p>
          )}
        </div>

        {formError && <p style={{ color: 'red' }}>{formError}</p>}
        {submitSuccess && <p style={{ color: 'green' }}>{submitSuccess}</p>}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Đang gửi...' : 'Gửi yêu cầu bảo trì'}
        </button>
      </form>

      <hr />

      <div>
        <div>
          <h3>Danh sách yêu cầu đã gửi</h3>
          <button type="button" onClick={refetch} disabled={loading}>
            Làm mới
          </button>
        </div>

        {loading && <p>Đang tải danh sách yêu cầu bảo trì...</p>}
        {error && <p style={{ color: 'red' }}>{error}</p>}

        {!loading && !error && requests.length === 0 && (
          <p>Bạn chưa gửi yêu cầu bảo trì nào.</p>
        )}

        {!loading && requests.length > 0 && (
          <ul>
            {requests.map((item) => (
              <li key={item._id}>
                <p>
                  <strong>Trạng thái:</strong> {STATUS_LABELS[item.status] || item.status}
                </p>
                <p>
                  <strong>Phòng:</strong> {item.room?.name || 'Đang cập nhật'}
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
                          alt={`Ảnh bảo trì ${idx + 1}`}
                          style={{ maxWidth: 160, maxHeight: 160, objectFit: 'cover', marginRight: 8 }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

export default TenantMaintenancePage;