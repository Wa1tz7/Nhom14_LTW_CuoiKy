// as="textarea" để dùng cho ô nhiều dòng
export default function Input({ label, error, id, as: Tag = 'input', className = '', ...props }) {
  const inputId = id || props.name
  return (
    <div className={`field ${className}`}>
      {label && <label htmlFor={inputId}>{label}</label>}
      <Tag id={inputId} className={error ? 'control invalid' : 'control'} {...props} />
      {error && <span className="field-error">{error}</span>}
    </div>
  )
}
