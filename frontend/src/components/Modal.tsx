import { useEffect, useRef, type ReactNode } from "react";

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
}

// Janela de diálogo acessível, feita com o <dialog> nativo (foco preso e Esc fecham sozinhos).
export default function Modal({ title, onClose, children, footer }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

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
      aria-labelledby="modal-title"
      className="m-auto w-[min(42rem,92vw)] border-4 border-steel-900 bg-white p-0 backdrop:bg-steel-900/60"
    >
      <div className="hazard-stripe h-2" aria-hidden="true" />
      <div className="max-h-[75vh] overflow-y-auto p-5">
        <h2 id="modal-title" className="font-display text-2xl font-black uppercase text-steel-900">
          {title}
        </h2>
        <div className="mt-3 text-sm text-steel-800">{children}</div>
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t-2 border-steel-200 bg-steel-50 p-4">{footer}</div>
    </dialog>
  );
}
