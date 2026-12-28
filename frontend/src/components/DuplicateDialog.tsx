import { formatDate, formatDateTime, truncate } from "../lib/format";
import type { Idea } from "../services/api";
import Modal from "./Modal";
import { Button } from "./ui";
import "./DuplicateDialog.scss";

interface DuplicateDialogProps {
  message: string;
  existing: Idea[];
  busy: boolean;
  confirmLabel?: string; // ex.: "Cadastrar mesmo assim" ou "Restaurar mesmo assim"
  onConfirm: () => void;
  onCancel: () => void;
}

// Aviso de duplicidade: lista as fichas que já existem para o mesmo autor e data.
// "Ver" abre a ficha em outra aba, para não perder o que foi digitado no formulário.
export default function DuplicateDialog({
  message,
  existing,
  busy,
  confirmLabel = "Cadastrar mesmo assim",
  onConfirm,
  onCancel,
}: DuplicateDialogProps) {
  return (
    <Modal
      title="Ficha já cadastrada"
      onClose={onCancel}
      footer={
        <>
          <Button onClick={onCancel} disabled={busy}>
            Voltar
          </Button>
          <Button variant="primary" onClick={onConfirm} disabled={busy}>
            {busy ? "Salvando…" : confirmLabel}
          </Button>
        </>
      }
    >
      <p>{message}</p>
      {existing.length > 0 ? (
        <ul className="duplicate-list">
          {existing.map((idea) => (
            <li key={idea.uid} className="duplicate-list__item">
              <div className="duplicate-list__text">
                <p className="duplicate-list__number">
                  Nº {idea.ideaNumber}
                  <span className="duplicate-list__meta">
                    ficha de {formatDate(idea.ideaDate)} · digitada em {formatDateTime(idea.createdAt)}
                  </span>
                </p>
                <p className="duplicate-list__summary">{truncate(idea.improvementArea, 140)}</p>
              </div>
              <a
                href={`/ideas/${idea.uid}`}
                target="_blank"
                rel="noreferrer"
                className="duplicate-list__link"
              >
                Ver
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </Modal>
  );
}
