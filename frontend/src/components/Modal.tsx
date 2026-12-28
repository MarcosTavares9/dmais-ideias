import { useEffect, useId, useRef, type ReactNode } from "react";

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

// Janela de diálogo acessível, feita com o <dialog> nativo (foco preso e Esc fecham sozinhos).
export default function Modal({ title, onClose, children, footer }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      aria-labelledby={titleId}
      className="m-auto w-[min(44rem,94vw)] overflow-hidden rounded-xl border border-steel-200 bg-white p-0 shadow-2xl backdrop:bg-navy-950/60"
    >
      <div className="max-h-[75vh] overflow-y-auto p-5 sm:p-6">
        <h2 id={titleId} className="text-xl font-extrabold text-navy-900">
          {title}
        </h2>
        <div className="mt-3 text-sm text-steel-800">{children}</div>
      </div>
      {footer ? (
        <div className="flex flex-wrap justify-end gap-2 border-t border-steel-100 bg-steel-50 p-4">{footer}</div>
      ) : null}
    </dialog>
  );
}
