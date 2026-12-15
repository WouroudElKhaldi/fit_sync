import React from 'react';
import Dialog from './Dialog';

interface ModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  type?: 'info' | 'danger' | 'warning' | 'success';
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before something important, or tells you it is done (then there is only one button). */
const NotificationModal: React.FC<ModalProps> = ({ isOpen, title, message, type = 'info', confirmLabel, cancelLabel = 'Cancel', onConfirm, onCancel }) => {
  if (!isOpen) return null;
  const done = type === 'success' && !confirmLabel;
  return (
    <Dialog title={title} onClose={onCancel}>
      <p className="mb-6 text-on-surface-variant">{message}</p>
      <div className="flex justify-end gap-3">
        {!done && <button type="button" onClick={onCancel} className="btn-secondary">{cancelLabel}</button>}
        <button type="button" onClick={onConfirm} autoFocus className={type === 'danger' ? 'btn-danger' : 'btn-primary'}>
          {confirmLabel ?? (done ? 'OK' : 'Confirm')}
        </button>
      </div>
    </Dialog>
  );
};

export default NotificationModal;
