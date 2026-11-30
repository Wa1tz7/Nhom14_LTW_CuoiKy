import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Input, ErrorMessage } from '../../components/common'
import { postInquiry } from '../../services/inquiryService.js'

const EMPTY = { name: '', phone: '', email: '', message: '' }
const PHONE_RE = /^(0|\+84)\d{9}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(v) {
  const errors = {}
  if (!v.name.trim()) errors.name = 'Vui lòng nhập họ tên'
  if (!PHONE_RE.test(v.phone.trim())) errors.phone = 'Số điện thoại không hợp lệ (VD: 0912345678)'
  if (v.email.trim() && !EMAIL_RE.test(v.email.trim())) errors.email = 'Email không hợp lệ'
  if (!v.message.trim()) errors.message = 'Vui lòng nhập nội dung'
  return errors
}

export default function Contact() {
  const [searchParams] = useSearchParams()
  const room = searchParams.get('room') // có khi bấm "Liên hệ" từ trang chi tiết phòng
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState('')
  const [done, setDone] = useState(false)

  const bind = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })),
  })

  const handleSubmit = async (e) => {
    e.preventDefault()
    const found = validate(values)
    setErrors(found)
    setServerError('')
    if (Object.keys(found).length) return

    setSubmitting(true)
    try {
      await postInquiry({ ...values, ...(room ? { room } : {}) })
      setDone(true)
      setValues(EMPTY)
    } catch (err) {
      setServerError(err.message || 'Gửi thất bại, vui lòng thử lại')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section>
      <h1 className="page-title">Liên hệ</h1>
      <p className="page-sub">Để lại thông tin, chủ trọ sẽ liên hệ lại với bạn.</p>

      <form className="form-card" onSubmit={handleSubmit} noValidate>
        {done && <div className="success-box">Đã gửi thông tin. Chủ trọ sẽ liên hệ bạn sớm.</div>}
        <ErrorMessage message={serverError} />
        <Input label="Họ tên *" {...bind('name')} />
        <Input label="Số điện thoại *" type="tel" {...bind('phone')} />
        <Input label="Email" type="email" {...bind('email')} />
        <Input label="Nội dung *" as="textarea" {...bind('message')} />
        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? 'Đang gửi...' : 'Gửi liên hệ'}
        </button>
      </form>
    </section>
  )
}
