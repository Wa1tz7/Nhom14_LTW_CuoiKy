import Modal from './Modal.jsx'

export default function ConfirmDialog({
  open, title = 'Xác nhận', message, confirmText = 'Đồng ý', cancelText = 'Hủy', danger = false, onConfirm, onCancel,
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onCancel}>{cancelText}</button>
          <button type="button" className={danger ? 'btn btn-danger' : 'btn'} onClick={onConfirm}>{confirmText}</button>
        </>
      }
    >
      <p>{message}</p>
    </Modal>
  )
}
