import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

const ToastContext = createContext({ showToast: () => {} })

// Bọc <ToastProvider> quanh <App /> trong main.jsx, rồi dùng: const { showToast } = useToast()
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timers = useRef([])

  const showToast = useCallback((message, type = 'info', duration = 3000) => {
    const id = Date.now() + Math.random()
    setToasts((list) => [...list, { id, message, type }])
    const t = setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), duration)
    timers.current.push(t)
  }, [])

  useEffect(() => () => timers.current.forEach(clearTimeout), []) // cleanup timer

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="toast-stack">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>{t.message}</div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
