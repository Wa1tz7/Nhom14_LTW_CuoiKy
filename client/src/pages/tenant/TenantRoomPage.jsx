import React, { useCallback } from 'react';
import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch';
import apiClient from '../../services/apiClient';
import '../../assets/tenant-portal.css';

const formatCurrency = (amount) => {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return '—';
  }
  return `${Number(amount).toLocaleString('vi-VN')} đ`;
};

const formatDate = (dateValue) => {
  if (!dateValue) return 'Chưa kết thúc';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return String(dateValue);
  return parsed.toLocaleDateString('vi-VN');
};

const TenantRoomPage = () => {
  const fetchMyRoomAndAgreement = useCallback(async () => {
    const [roomRes, agreementRes] = await Promise.all([
      apiClient('/tenant/room'),
      apiClient('/tenant/agreement')
    ]);

    return {
      room: roomRes?.data || null,
      agreement: agreementRes?.data || null
    };
  }, []);

  const { data, loading, error, refetch } = useFetch(fetchMyRoomAndAgreement, {
    initialData: { room: null, agreement: null }
  });

  const room = data?.room || null;
  const property = room?.property || null;
  const agreement = data?.agreement || null;
  const listedPrice = room?.rent ?? room?.price;

  return (
    <section className="tp-page">
      <header className="tp-header">
        <div>
          <span className="tp-eyebrow">KHU VỰC NGƯỜI THUÊ</span>
          <h1 className="tp-title">Phòng của tôi &amp; Hợp đồng</h1>
          <p className="tp-subtitle">Thông tin phòng thuê hiện tại, nhà trọ và hợp đồng đang hiệu lực.</p>
        </div>

        <button
          type="button"
          className="tp-btn tp-btn--secondary"
          onClick={refetch}
          disabled={loading}
        >
          Tải lại
        </button>
      </header>

      {loading && (
        <div className="tp-card">
          <p className="tp-empty">Đang tải thông tin phòng và hợp đồng...</p>
        </div>
      )}

      {error && (
        <div className="tp-alert tp-alert--error" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && !room && !agreement && (
        <div className="tp-card">
          <p className="tp-empty">
            Bạn hiện không có phòng hoặc hợp đồng thuê đang hiệu lực (hợp đồng trước đó có thể đã kết thúc).
          </p>
          <div style={{ marginTop: '12px' }}>
            <Link to="/tenant/bills" className="tp-btn tp-btn--secondary tp-btn--sm">
              Xem lịch sử hóa đơn
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && (room || agreement) && (
        <div className="tp-grid-2">
          <div className="tp-card">
            <h2 className="tp-card-title">Thông tin phòng</h2>
            {room ? (
              <dl className="tp-info-list">
                <div className="tp-info-row">
                  <dt className="tp-info-label">Phòng</dt>
                  <dd className="tp-info-value">
                    {room.name || '—'}{' '}
                    {room.status && (
                      <span className="tp-badge tp-badge--muted">{room.status}</span>
                    )}
                  </dd>
                </div>
                <div className="tp-info-row">
                  <dt className="tp-info-label">Nhà trọ</dt>
                  <dd className="tp-info-value">
                    {property
                      ? `${property.name || ''}${property.address ? ` — ${property.address}` : ''}`
                      : '—'}
                  </dd>
                </div>
                <div className="tp-info-row">
                  <dt className="tp-info-label">Diện tích</dt>
                  <dd className="tp-info-value">
                    {room.area ? `${room.area} m²` : '—'}
                  </dd>
                </div>
                <div className="tp-info-row">
                  <dt className="tp-info-label">Giá phòng niêm yết</dt>
                  <dd className="tp-info-value">
                    {listedPrice !== undefined ? `${formatCurrency(listedPrice)}/tháng` : '—'}
                  </dd>
                </div>
                <div className="tp-info-row">
                  <dt className="tp-info-label">Mô tả</dt>
                  <dd className="tp-info-value">{room.description || 'Không có mô tả.'}</dd>
                </div>
              </dl>
            ) : (
              <p className="tp-empty">Chưa có dữ liệu phòng.</p>
            )}
          </div>

          <div className="tp-card">
            <h2 className="tp-card-title">Thông tin hợp đồng</h2>
            {agreement ? (
              <dl className="tp-info-list">
                <div className="tp-info-row">
                  <dt className="tp-info-label">Trạng thái hợp đồng</dt>
                  <dd className="tp-info-value">
                    <span
                      className={`tp-badge ${
                        agreement.status === 'active' ? 'tp-badge--paid' : 'tp-badge--muted'
                      }`}
                    >
                      {agreement.status || '—'}
                    </span>
                  </dd>
                </div>
                <div className="tp-info-row">
                  <dt className="tp-info-label">Ngày bắt đầu</dt>
                  <dd className="tp-info-value">{formatDate(agreement.startDate)}</dd>
                </div>
                <div className="tp-info-row">
                  <dt className="tp-info-label">Ngày kết thúc</dt>
                  <dd className="tp-info-value">{formatDate(agreement.endDate)}</dd>
                </div>
                <div className="tp-info-row">
                  <dt className="tp-info-label">Tiền phòng theo hợp đồng</dt>
                  <dd className="tp-info-value">
                    {agreement.monthlyRent !== undefined
                      ? `${formatCurrency(agreement.monthlyRent)}/tháng`
                      : '—'}
                  </dd>
                </div>
                <div className="tp-info-row">
                  <dt className="tp-info-label">Chỉ số ban đầu</dt>
                  <dd className="tp-info-value">
                    Điện: {agreement.initialElectricity ?? '—'} | Nước: {agreement.initialWater ?? '—'}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="tp-empty">Chưa có thông tin hợp đồng.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

export default TenantRoomPage;