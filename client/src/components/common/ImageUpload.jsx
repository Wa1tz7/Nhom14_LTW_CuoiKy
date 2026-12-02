import { useEffect, useMemo, useRef, useState } from 'react'

const ALLOWED = ['image/jpeg', 'image/png']

// Khớp quy ước upload bảo trì: field "images", chỉ JPEG/PNG, ≤ 5MB/ảnh, tối đa 5 ảnh.
// Dùng: <ImageUpload value={files} onChange={setFiles} />, khi gửi: files.forEach(f => formData.append('images', f))
export default function ImageUpload({ value = [], onChange, max = 5, maxSizeMB = 5 }) {
  const inputRef = useRef(null)
  const [error, setError] = useState('')

  const previews = useMemo(
    () => value.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [value]
  )
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews])

  const handlePick = (e) => {
    const picked = Array.from(e.target.files || [])
    e.target.value = ''
    const valid = []
    let message = ''
    for (const f of picked) {
      if (!ALLOWED.includes(f.type)) message = 'Chỉ nhận ảnh JPEG hoặc PNG'
      else if (f.size > maxSizeMB * 1024 * 1024) message = `Mỗi ảnh tối đa ${maxSizeMB}MB`
      else valid.push(f)
    }
    if (value.length + valid.length > max) {
      message = `Tối đa ${max} ảnh`
      valid.splice(max - value.length)
    }
    setError(message)
    if (valid.length) onChange([...value, ...valid])
  }

  const remove = (idx) => onChange(value.filter((_, i) => i !== idx))

  return (
    <div className="image-upload">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png"
        multiple
        hidden
        onChange={handlePick}
      />
      <button type="button" className="btn btn-outline" onClick={() => inputRef.current?.click()}>
        Chọn ảnh ({value.length}/{max})
      </button>
      {error && <span className="field-error">{error}</span>}
      <div className="image-previews">
        {previews.map((p, i) => (
          <div key={p.url} className="image-preview">
            <img src={p.url} alt={p.file.name} />
            <button type="button" onClick={() => remove(i)} aria-label="Xóa ảnh">×</button>
          </div>
        ))}
      </div>
    </div>
  )
}
