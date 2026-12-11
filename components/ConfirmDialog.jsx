"use client";
import { useEffect, useId, useRef } from "react";

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
      cancelRef.current?.focus();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleBackdropClick(e) {
    if (e.target === dialogRef.current) onCancel();
  }

  function handleNativeCancel(e) {
    e.preventDefault();
    onCancel();
  }

  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClick={handleBackdropClick}
      onCancel={handleNativeCancel}
    >
      <div className="confirm-panel">
        <h2 id={titleId}>{title}</h2>
        <p id={descId} className="confirm-message">
          {message}
        </p>
        <div className="confirm-actions">
          <button type="button" ref={cancelRef} className="btn" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className="btn primary" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
