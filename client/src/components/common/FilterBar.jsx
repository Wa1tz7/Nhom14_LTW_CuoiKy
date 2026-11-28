import Input from './Input.jsx'

// values: { minRent, maxRent, minArea, maxArea } (chuỗi); onChange(field, value)
export default function FilterBar({ values, onChange, onReset }) {
  const bind = (field) => ({
    name: field,
    type: 'number',
    min: 0,
    value: values[field],
    onChange: (e) => onChange(field, e.target.value),
  })
  return (
    <form className="filter-bar" onSubmit={(e) => e.preventDefault()}>
      <Input label="Giá từ (₫)" placeholder="0" {...bind('minRent')} />
      <Input label="Giá đến (₫)" placeholder="Không giới hạn" {...bind('maxRent')} />
      <Input label="Diện tích từ (m²)" placeholder="0" {...bind('minArea')} />
      <Input label="Diện tích đến (m²)" placeholder="Không giới hạn" {...bind('maxArea')} />
      <button type="button" className="btn btn-outline" onClick={onReset}>Xóa lọc</button>
    </form>
  )
}
