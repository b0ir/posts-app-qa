import { useEffect, useId, useRef, type MouseEvent, type SyntheticEvent } from 'react';
import controls from '../ui/controls.module.css';
import styles from './ConfirmDialog.module.css';

interface ConfirmDialogProps {
  message: string;
  confirmLabel: string;
  isBusy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

// Rendered only while open: the parent unmounts it to close it. The native dialog provides
// modality, Esc and the inert page; this adds backdrop-click closing and focus on Cancelar.
export function ConfirmDialog({
  message,
  confirmLabel,
  isBusy,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const messageId = useId();

  // Stryker disable ArrayDeclaration: any constant dependency list runs the effect once, like []
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    cancelRef.current?.focus();
    // No close() on cleanup: unmounting removes the dialog from the page, which ends the
    // modal state, and StrictMode's simulated unmount would otherwise cancel it on open.
  }, []);
  // Stryker restore ArrayDeclaration

  function cancelUnlessBusy() {
    if (!isBusy) {
      onCancel();
    }
  }

  // Esc fires `cancel`; the dialog stays open until the parent unmounts it.
  function handleCancelEvent(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    cancelUnlessBusy();
  }

  // Browsers may still close the dialog after a prevented Esc (a repeated Esc, for one);
  // tell the parent, so its state matches what is on screen.
  function handleClose() {
    onCancel();
  }

  // A click whose target is the dialog itself landed on the backdrop, outside the panel.
  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === dialogRef.current) {
      cancelUnlessBusy();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={messageId}
      onCancel={handleCancelEvent}
      onClose={handleClose}
      onClick={handleClick}
    >
      <div className={styles.panel}>
        <p id={messageId} className={styles.message}>
          {message}
        </p>
        <div className={styles.actions}>
          <button
            ref={cancelRef}
            type="button"
            className={controls.secondary}
            onClick={onCancel}
            disabled={isBusy}
          >
            Cancelar
          </button>
          <button type="button" className={controls.danger} onClick={onConfirm} disabled={isBusy}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
