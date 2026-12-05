// options: [{ value, label }]
export default function Select({ label, error, id, options = [], placeholder, className = '', ...props }) {
  const selectId = id || props.name
  return (
    <div className={`field ${className}`}>
      {label && <label htmlFor={selectId}>{label}</label>}
      <select id={selectId} className={error ? 'control invalid' : 'control'} {...props}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {error && <span className="field-error">{error}</span>}
    </div>
  )
}
