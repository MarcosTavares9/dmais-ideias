import type { CreateIdeaInput, Idea } from "../services/api";
import IdeaForm from "./IdeaForm";
import Modal from "./Modal";

interface IdeaFormModalProps {
  title: string;
  submitLabel: string;
  initial?: CreateIdeaInput;
  onSubmit: (input: CreateIdeaInput, confirmUid?: string) => Promise<Idea>;
  onSaved: (idea: Idea) => void;
  onClose: () => void;
}

// Formulário de ideia dentro de um modal (cadastro e edição).
export default function IdeaFormModal({ title, submitLabel, initial, onSubmit, onSaved, onClose }: IdeaFormModalProps) {
  return (
    <Modal title={title} onClose={onClose}>
      <IdeaForm
        bare
        {...(initial ? { initial } : {})}
        submitLabel={submitLabel}
        onSubmit={onSubmit}
        onSaved={onSaved}
        onCancel={onClose}
      />
    </Modal>
  );
}
