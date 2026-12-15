import React, { useEffect, useId, useRef } from 'react';

interface DialogProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  width?: string;
}

/** Every pop-up uses the browser's own dialog: focus stays inside, Escape closes it, the page behind is inert. */
const Dialog: React.FC<DialogProps> = ({ title, onClose, children, width = 'max-w-md' }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog?.open) dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => e.target === ref.current && onClose()}
      className={`dialog ${width}`}
    >
      <div className="p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-h3">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="icon-button -m-2">
            <span className="material-symbols-outlined" aria-hidden>close</span>
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
};

export default Dialog;
