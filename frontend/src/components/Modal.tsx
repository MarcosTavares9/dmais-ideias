import { useLayoutEffect, useId, useRef, type ReactNode } from "react";
import "./Modal.scss";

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
  const pressedOutside = useRef(false);

  useLayoutEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // Clique no fundo escuro (fora da caixa) fecha. Só fecha se o botão do mouse foi pressionado
      // e solto no fundo: assim, selecionar texto e soltar fora não fecha por engano.
      onMouseDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && pressedOutside.current) onClose();
        pressedOutside.current = false;
      }}
      aria-labelledby={titleId}
      className="modal"
    >
      <div className="modal__body">
        <h2 id={titleId} className="modal__title">
          {title}
        </h2>
        <div className="modal__content">{children}</div>
      </div>
      {footer ? <div className="modal__footer">{footer}</div> : null}
    </dialog>
  );
}
