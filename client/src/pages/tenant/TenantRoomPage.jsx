import React, { useCallback } from 'react';
import useFetch from '../../hooks/useFetch';
import apiClient from '../../services/apiClient';

const TenantRoomPage = () => {
  const loadTenantData = useCallback(async () => {
    const [roomRes, agreementRes] = await Promise.all([
      apiClient.get('/tenant/room'),
      apiClient.get('/tenant/agreement')
    ]);
    return {
      room: roomRes.data?.data ?? null,
      agreement: agreementRes.data?.data ?? null
    };
  }, []);
  const { data, loading, error, refetch } = useFetch(loadTenantData, {
    initialData: { room: null, agreement: null }
  });
  if (loading) return <p>Đang tải thông tin phòng và hợp đồng...</p>;
  if (error) return <p style={{ color: 'red' }}>{error}</p>;
  const { room, agreement } = data || {};
  return (
    <section>
      <header>
        <h2>Phòng của tôi & Hợp đồng</h2>
        <button type="button" onClick={refetch}>
          Tải lại
        </button>
      </header>
      {!agreement || !room ? (
        <p>Bạn hiện chưa có hợp đồng thuê phòng nào đang hiệu lực.</p>
      ) : (
        <>
          <article>
            <h3>Thông tin phòng</h3>
            <p>Phòng: <strong>{room.name}</strong> ({room.status})</p>
            <p>Nhà trọ: {room.property?.name} — {room.property?.address}</p>
            <p>Diện tích: {room.area} m²</p>
            <p>Giá phòng niêm yết: {room.rent?.toLocaleString('vi-VN')} đ/tháng</p>
            {room.description && <p>Mô tả: {room.description}</p>}
          </article>
          <article>
            <h3>Thông tin hợp đồng</h3>
            <p>Trạng thái hợp đồng: <strong>{agreement.status}</strong></p>
            <p>Ngày bắt đầu: {agreement.startDate ? new Date(agreement.startDate).toLocaleDateString('vi-VN') : ''}</p>
            <p>Ngày kết thúc: {agreement.endDate ? new Date(agreement.endDate).toLocaleDateString('vi-VN') : 'Chưa kết thúc'}</p>
            <p>Tiền phòng theo hợp đồng: {agreement.monthlyRent?.toLocaleString('vi-VN')} đ/tháng</p>
            <p>Chỉ số điện ban đầu: {agreement.initialElectricity} | Chỉ số nước ban đầu: {agreement.initialWater}</p>
          </article>
        </>
      )}
    </section>
  );
};
export default TenantRoomPage;