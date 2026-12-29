import type { IdeaStatus } from "../services/api";
import { Alert, Button } from "./ui";
import Modal from "./Modal";
import "./IdeaActions.scss";

export type Action = "in_review" | "approved" | "rejected" | "delete" | "restore";

const ACTIONS: Record<Action, { title: string; text: string; button: string; danger: boolean }> = {
  in_review: {
    title: "Enviar para análise",
    text: "Durante a análise, você pode editar, aprovar ou reprovar a ficha. Decisões anteriores ficam no histórico.",
    button: "Confirmar análise",
    danger: false,
  },
  approved: {
    title: "Aprovar ideia",
    text: "A ideia será marcada como aprovada e entrará no ranking de aprovações.",
    button: "Aprovar",
    danger: false,
  },
  rejected: {
    title: "Reprovar ideia",
    text: "Informe por que a ideia não foi aprovada. O motivo ficará no histórico.",
    button: "Reprovar",
    danger: true,
  },
  delete: {
    title: "Excluir ficha",
    text: "Use para duplicidade ou erro de digitação. A ficha sai do programa e fica no histórico de excluídas, de onde pode ser restaurada.",
    button: "Excluir ficha",
    danger: true,
  },
  restore: {
    title: "Restaurar ideia",
    text: "A ideia volta como pendente.",
    button: "Restaurar",
    danger: false,
  },
};

interface ActionsProps {
  status: IdeaStatus;
  openAction: (action: Action) => void;
  onEdit: () => void;
}

export function IdeaActions({ status, openAction, onEdit }: ActionsProps) {
  const archived = status === "deleted";
  const editable = status === "pending" || status === "in_review";
  return (
    <div className="idea-detail__actions">
      {status === "in_review" ? (
        <>
          <Button variant="primary" onClick={() => openAction("approved")}>
            Aprovar
          </Button>
          <Button onClick={() => openAction("rejected")}>Reprovar</Button>
        </>
      ) : !archived ? (
        <Button variant="primary" onClick={() => openAction("in_review")}>
          {status === "pending" ? "Iniciar análise" : "Reabrir análise"}
        </Button>
      ) : null}
      {editable ? (
        <>
          <Button onClick={onEdit}>Editar</Button>
          <Button variant="danger" onClick={() => openAction("delete")}>
            Excluir
          </Button>
        </>
      ) : archived ? (
        <Button variant="primary" onClick={() => openAction("restore")}>
          Restaurar ideia
        </Button>
      ) : null}
    </div>
  );
}

interface DialogProps {
  ideaNumber: number;
  action: Action;
  reason: string;
  setReason: (value: string) => void;
  busy: boolean;
  actionError: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function IdeaActionDialog({
  ideaNumber,
  action,
  reason,
  setReason,
  busy,
  actionError,
  onClose,
  onConfirm,
}: DialogProps) {
  const needsReason = action === "rejected" || action === "delete";
  const reasonMissing = needsReason && reason.trim() === "";
  return (
    <Modal
      title={ACTIONS[action].title}
      onClose={() => !busy && onClose()}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            Voltar
          </Button>
          <Button
            variant={ACTIONS[action].danger ? "danger" : "primary"}
            onClick={onConfirm}
            disabled={busy || reasonMissing}
          >
            {busy ? "Aguarde…" : ACTIONS[action].button}
          </Button>
        </>
      }
    >
      <p>
        Ficha nº {ideaNumber}. {ACTIONS[action].text}
      </p>
      {needsReason ? (
        <div className="idea-detail__reason-field">
          <label htmlFor="reason" className="field-label">
            {action === "rejected" ? "Motivo da reprovação" : "Motivo da exclusão"} (obrigatório)
          </label>
          <textarea
            id="reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            rows={3}
            required
            autoFocus
            className="field-input"
          />
          <p className="idea-detail__reason-counter">{reason.length}/500</p>
        </div>
      ) : null}
      {actionError ? (
        <div className="idea-detail__modal-error">
          <Alert kind="error">{actionError}</Alert>
        </div>
      ) : null}
    </Modal>
  );
}
