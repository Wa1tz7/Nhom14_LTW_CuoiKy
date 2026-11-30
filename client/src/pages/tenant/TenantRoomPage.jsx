import React, { useCallback } from 'react';
import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch';
import apiClient from '../../services/apiClient';

const ROOM_STATUS_LABELS = {
  available: 'Còn trống',
  occupied: 'Đang thuê',
  maintenance: 'Đang bảo trì'
};

const AGREEMENT_STATUS_LABELS = {
  active: 'Đang hiệu lực',
  expired: 'Đã hết hạn',
  terminated: 'Đã chấm dứt'
};

const TenantRoomPage = () => {
  const loadTenantData = useCallback(async () => {
    const [roomRes, agreementRes] = await Promise.all([
      apiClient('/tenant/room'),
      apiClient('/tenant/agreement')
    ]);
    return {
      room: roomRes?.data ?? null,
      agreement: agreementRes?.data ?? null
    };
  }, []);

  const { data, loading, error, refetch } = useFetch(loadTenantData, {
    initialData: { room: null, agreement: null }
  });

  if (loading) {
    return (
      <div className="spinner-wrap">
        <span className="spinner" />
        <span>Đang tải thông tin phòng và hợp đồng...</span>
      </div>
    );
  }

  if (error) {
    return (
      <section>
        <div className="error-box">
          <span>{error}</span>
          <button type="button" className="btn btn-outline" onClick={refetch}>
            Thử lại
          </button>
        </div>
      </section>
    );
  }

  const { room, agreement } = data || {};
  const hasActiveRoom = Boolean(room && agreement);

  return (
    <section>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: 20
        }}
      >
        <div>
          <h2 className="page-title">Phòng của tôi & Hợp đồng</h2>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Theo dõi thông tin phòng đang ở và chi tiết hợp đồng thuê hiện tại.
          </p>
        </div>

        <button type="button" className="btn btn-outline" onClick={refetch}>
          Tải lại
        </button>
      </div>

      {!hasActiveRoom ? (
        <div
          style={{
            background: 'var(--theme-surface)',
            border: '1px solid var(--theme-border)',
            borderRadius: 10,
            padding: 24,
            maxWidth: 640
          }}
        >
          <span className="badge badge-orange" style={{ marginBottom: 10 }}>
            Chưa có phòng / Chưa có hợp đồng hiệu lực
          </span>
          <h3 style={{ margin: '6px 0 8px' }}>Bạn hiện chưa có hợp đồng thuê phòng</h3>
          <p style={{ margin: '0 0 16px', color: 'var(--theme-muted)' }}>
            Tài khoản của bạn chưa được gắn với hợp đồng thuê phòng đang hiệu lực. Bạn có thể
            xem danh sách phòng trống hoặc liên hệ chủ trọ để được hỗ trợ.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/rooms" className="btn">
              Xem phòng trống
            </Link>
            <Link to="/contact" className="btn btn-outline">
              Liên hệ hỗ trợ
            </Link>
            <Link to="/tenant" className="btn btn-outline">
              Về trang tổng quan
            </Link>
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: 16
          }}
        >
          <article
            style={{
              background: 'var(--theme-surface)',
              border: '1px solid var(--theme-border)',
              borderRadius: 10,
              padding: 20,
              display: 'grid',
              gap: 10,
              alignContent: 'start'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8
              }}
            >
              <h3 style={{ margin: 0 }}>Thông tin phòng</h3>
              <span className="badge badge-blue">
                {ROOM_STATUS_LABELS[room.status] || room.status}
              </span>
            </div>

            <div className="detail-row">
              <span>Phòng</span>
              <strong>{room.name}</strong>
            </div>
            <div className="detail-row">
              <span>Nhà trọ</span>
              <span>
                {room.property?.name}
                {room.property?.address ? ` — ${room.property.address}` : ''}
              </span>
            </div>
            <div className="detail-row">
              <span>Diện tích</span>
              <span>{room.area} m²</span>
            </div>
            <div className="detail-row">
              <span>Giá phòng niêm yết</span>
              <strong style={{ color: 'var(--theme-link)' }}>
                {Number(room.rent || 0).toLocaleString('vi-VN')} đ/tháng
              </strong>
            </div>
            {room.description && (
              <div>
                <div style={{ color: 'var(--theme-muted)', fontSize: 14, marginBottom: 4 }}>
                  Mô tả
                </div>
                <p style={{ margin: 0 }}>{room.description}</p>
              </div>
            )}
          </article>

          <article
            style={{
              background: 'var(--theme-surface)',
              border: '1px solid var(--theme-border)',
              borderRadius: 10,
              padding: 20,
              display: 'grid',
              gap: 10,
              alignContent: 'start'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8
              }}
            >
              <h3 style={{ margin: 0 }}>Thông tin hợp đồng</h3>
              <span className="badge badge-green">
                {AGREEMENT_STATUS_LABELS[agreement.status] || agreement.status}
              </span>
            </div>

            <div className="detail-row">
              <span>Ngày bắt đầu</span>
              <span>
                {agreement.startDate
                  ? new Date(agreement.startDate).toLocaleDateString('vi-VN')
                  : '—'}
              </span>
            </div>
            <div className="detail-row">
              <span>Ngày kết thúc</span>
              <span>
                {agreement.endDate
                  ? new Date(agreement.endDate).toLocaleDateString('vi-VN')
                  : 'Chưa kết thúc'}
              </span>
            </div>
            <div className="detail-row">
              <span>Tiền phòng theo hợp đồng</span>
              <strong>
                {Number(agreement.monthlyRent || 0).toLocaleString('vi-VN')} đ/tháng
              </strong>
            </div>
            <div className="detail-row">
              <span>Chỉ số điện ban đầu</span>
              <span>{agreement.initialElectricity ?? '—'}</span>
            </div>
            <div className="detail-row" style={{ borderBottom: 0, paddingBottom: 0 }}>
              <span>Chỉ số nước ban đầu</span>
              <span>{agreement.initialWater ?? '—'}</span>
            </div>
          </article>
        </div>
      )}
    </section>
  );
};

export default TenantRoomPage;