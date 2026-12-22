import { useEffect, useId, useRef } from 'react';

export interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  isPending?: boolean;
  error?: Error | null;
}

export function ConfirmModal({
  isOpen, title, description, onConfirm, onCancel,
  confirmLabel = 'Confirm', cancelLabel = 'Cancel', isPending = false, error = null,
}: ConfirmModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    dialog.showModal();
    cancelRef.current?.focus();
    return () => dialog.close();
  }, [isOpen]);

  return <dialog ref={dialogRef} aria-labelledby={titleId} aria-describedby={descriptionId}
    onCancel={event => {
      event.preventDefault();
      if (!isPending) onCancel();
    }}
    className="fixed inset-0 m-auto w-[min(28rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-lg border bg-white p-6 text-slate-950 shadow-xl backdrop:bg-black/30">
    <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
    <p id={descriptionId} className="mt-2 text-sm text-slate-600">{description}</p>
    {error ? <p role="alert" className="mt-2 text-sm text-red-800">{error.message}</p> : null}
    <div className="mt-6 flex justify-end gap-3" aria-busy={isPending}>
      <button ref={cancelRef} type="button" disabled={isPending} onClick={onCancel} className="rounded-md border px-4 py-2 text-sm">
        {cancelLabel}
      </button>
      <button type="button" disabled={isPending} onClick={onConfirm} className="rounded-md px-4 py-2 text-sm"
        style={{ backgroundColor: 'var(--dashboard-accent, #2563eb)', color: 'var(--dashboard-accent-foreground, #fff)' }}>
        {confirmLabel}
      </button>
    </div>
  </dialog>;
}
