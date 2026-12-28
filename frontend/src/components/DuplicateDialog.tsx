import { formatDate, formatDateTime, truncate } from "../lib/format";
import type { Idea } from "../services/api";
import Modal from "./Modal";
import { Button } from "./ui";

interface DuplicateDialogProps {
  message: string;
  existing: Idea[];
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

// Aviso de duplicidade: lista as fichas que já existem para o mesmo autor e data.
// "Ver" abre a ficha em outra aba, para não perder o que foi digitado no formulário.
export default function DuplicateDialog({ message, existing, busy, onConfirm, onCancel }: DuplicateDialogProps) {
  return (
    <Modal
      title="Ficha já cadastrada"
      onClose={onCancel}
      footer={
        <>
          <Button onClick={onCancel} disabled={busy}>
            Voltar e revisar
          </Button>
          <Button variant="primary" onClick={onConfirm} disabled={busy}>
            {busy ? "Salvando…" : "Cadastrar mesmo assim"}
          </Button>
        </>
      }
    >
      <p>{message}</p>
      {existing.length > 0 ? (
        <ul className="mt-4 divide-y-2 divide-steel-100 border-2 border-steel-200">
          {existing.map((idea) => (
            <li key={idea.uid} className="flex items-start justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="font-bold">
                  Ideia {idea.ideaNumber}
                  <span className="ml-2 font-normal text-steel-600">
                    ficha de {formatDate(idea.ideaDate)} · digitada em {formatDateTime(idea.createdAt)}
                  </span>
                </p>
                <p className="mt-1 text-steel-800">{truncate(idea.improvementArea, 140)}</p>
              </div>
              <a
                href={`/ideas/${idea.uid}`}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 border-2 border-steel-900 px-3 py-1 text-xs font-bold uppercase hover:bg-steel-100"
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
