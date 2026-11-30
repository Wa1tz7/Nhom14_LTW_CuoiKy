export default function ErrorMessage({ message, onRetry }) {
  if (!message) return null
  return (
    <div className="error-box" role="alert">
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="btn btn-outline" onClick={onRetry}>Thử lại</button>
      )}
    </div>
  )
}
