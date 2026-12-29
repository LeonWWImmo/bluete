import { useEffect, useRef, type ReactNode } from 'react';

interface SheetProps {
  label: string;
  onClose: () => void;
  children: ReactNode;
}

/** Dialog am unteren Rand. Schliesst mit Escape, Zurück-Geste oder Tippen daneben. */
export function Sheet({ label, onClose, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={label}
      onCancel={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="sheet-body">{children}</div>
    </dialog>
  );
}
