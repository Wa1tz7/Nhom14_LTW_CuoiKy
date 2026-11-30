import { useEffect, useState } from 'react'
import { StatCard, Table, Spinner, ErrorMessage, Input } from '../../components/common'
import { getVacant, getOutstanding, getRevenue } from '../../services/dashboardService.js'
import { formatVND, formatArea } from '../../utils/format.js'

export default function DashboardPage() {
  const [vacant, setVacant] = useState({ total: 0, rooms: [] })
  const [outstanding, setOutstanding] = useState([])
  const [monthly, setMonthly] = useState([])
  const [month, setMonth] = useState('')
  const [monthRevenue, setMonthRevenue] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  // Tải 3 số liệu: phòng trống, phòng còn nợ, doanh thu theo từng tháng
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    Promise.all([getVacant(), getOutstanding(), getRevenue()])
      .then(([v, o, r]) => {
        if (cancelled) return
        setVacant(v.data)
        setOutstanding(o.data)
        setMonthly(r.data)
        // Mặc định chọn tháng mới nhất có doanh thu
        setMonth((cur) => cur || (r.data.length ? r.data[r.data.length - 1].month : new Date().toISOString().slice(0, 7)))
      })
      .catch((err) => !cancelled && setError(err.message || 'Không tải được dashboard'))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  // Doanh thu của tháng đang chọn: GET /dashboard/revenue?month=YYYY-MM
  useEffect(() => {
    if (!month) return undefined
    let cancelled = false
    getRevenue(month)
      .then((res) => !cancelled && setMonthRevenue(res.data))
      .catch((err) => !cancelled && setError(err.message || 'Không tải được doanh thu'))
    return () => {
      cancelled = true
    }
  }, [month])

  const totalDebt = outstanding.reduce((sum, row) => sum + row.totalDebt, 0)

  const vacantColumns = [
    { key: 'name', header: 'Phòng' },
    { key: 'property', header: 'Nhà trọ', render: (r) => r.property?.name || '—' },
    { key: 'rent', header: 'Giá thuê', render: (r) => formatVND(r.rent) },
    { key: 'area', header: 'Diện tích', render: (r) => formatArea(r.area) },
  ]
  const debtColumns = [
    { key: 'roomName', header: 'Phòng' },
    { key: 'propertyName', header: 'Nhà trọ' },
    { key: 'billCount', header: 'Số hóa đơn nợ' },
    { key: 'months', header: 'Các tháng', render: (r) => r.months.join(', ') },
    { key: 'totalDebt', header: 'Tổng nợ', render: (r) => formatVND(r.totalDebt) },
  ]
  const revenueColumns = [
    { key: 'month', header: 'Tháng' },
    { key: 'billCount', header: 'Số hóa đơn đã trả' },
    { key: 'revenue', header: 'Doanh thu', render: (r) => formatVND(r.revenue) },
  ]

  if (loading) return <Spinner />

  return (
    <section>
      <h1 className="page-title">Dashboard</h1>
      <p className="page-sub">Số liệu của các nhà trọ thuộc tài khoản của bạn.</p>
      <ErrorMessage message={error} onRetry={() => setReloadKey((k) => k + 1)} />

      <div className="card-grid" style={{ marginBottom: 24 }}>
        <StatCard label="Phòng còn trống" value={vacant.total} tone="green" />
        <StatCard
          label="Phòng còn nợ"
          value={outstanding.length}
          hint={`Tổng nợ: ${formatVND(totalDebt)}`}
          tone="red"
        />
        <StatCard
          label={`Doanh thu tháng ${month || '—'}`}
          value={formatVND(monthRevenue?.revenue ?? 0)}
          hint={`${monthRevenue?.billCount ?? 0} hóa đơn đã thanh toán`}
          tone="blue"
        />
      </div>

      <div style={{ maxWidth: 220 }}>
        <Input label="Xem doanh thu theo tháng" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>

      <h2>Doanh thu theo tháng</h2>
      <Table columns={revenueColumns} rows={monthly} rowKey="month" emptyText="Chưa có hóa đơn nào được thanh toán" />

      <h2>Phòng còn nợ</h2>
      <Table columns={debtColumns} rows={outstanding} rowKey="room" emptyText="Không có phòng nào còn nợ" />

      <h2>Phòng còn trống</h2>
      <Table columns={vacantColumns} rows={vacant.rooms} emptyText="Không có phòng trống" />
    </section>
  )
}
