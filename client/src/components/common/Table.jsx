import Spinner from './Spinner.jsx'

// columns: [{ key, header, render?: (row) => node }]
export default function Table({ columns, rows = [], rowKey = '_id', loading = false, emptyText = 'Chưa có dữ liệu' }) {
  if (loading) return <Spinner />
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>{columns.map((c) => <th key={c.key}>{c.header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={columns.length} className="table-empty">{emptyText}</td></tr>
          ) : (
            rows.map((row, i) => (
              <tr key={row[rowKey] ?? i}>
                {columns.map((c) => (
                  <td key={c.key}>{c.render ? c.render(row) : row[c.key]}</td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
