export default function Spinner({ text = 'Đang tải...' }) {
  return (
    <div className="spinner-wrap" role="status">
      <div className="spinner" />
      {text && <span>{text}</span>}
    </div>
  )
}
