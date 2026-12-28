import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import DuplicateDialog from "../components/DuplicateDialog";
import Modal from "../components/Modal";
import PageHeading from "../components/PageHeading";
import StatusBadge from "../components/StatusBadge";
import IdeaFormModal from "../components/IdeaFormModal";
import { Alert, Button, Card, Loading } from "../components/ui";
import { formatDate, formatDateTime } from "../lib/format";
import {
  DuplicateIdeaError,
  cancelIdea,
  deleteIdea,
  getIdea,
  isApiError,
  isIdeaUid,
  restoreIdea,
  updateIdea,
  type Idea,
} from "../services/api";
import NotFoundPage from "./NotFoundPage";

type Action = "cancel" | "delete" | "restore";

const ACTIONS: Record<Action, { title: string; text: string; button: string; danger: boolean }> = {
  cancel: {
    title: "Cancelar por desistência",
    text: "O autor desistiu da ideia. Ela sai da lista de ativas, mas continua no histórico de canceladas e pode ser restaurada.",
    button: "Cancelar ideia",
    danger: true,
  },
  delete: {
    title: "Excluir ficha",
    text: "Use para duplicidade ou erro de digitação. A ficha sai da lista de ativas e fica no histórico de excluídas, de onde pode ser restaurada.",
    button: "Excluir ficha",
    danger: true,
  },
  restore: {
    title: "Restaurar ideia",
    text: "A ideia volta para a lista de ativas.",
    button: "Restaurar",
    danger: false,
  },
};

function Field({ label, children }: { label: string; children: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-steel-600">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap break-words text-steel-900">{children}</dd>
    </div>
  );
}

export default function IdeaDetailPage() {
  const { uid } = useParams<{ uid: string }>();
  const location = useLocation();
  // Aviso vindo do cadastro ou da edição. Some quando a pessoa age sobre a ficha.
  const [notice, setNotice] = useState<string | undefined>(
    (location.state as { notice?: string } | null)?.notice,
  );

  const [idea, setIdea] = useState<Idea | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [duplicate, setDuplicate] = useState<DuplicateIdeaError | null>(null);
  const [editing, setEditing] = useState(false);
  const [reason, setReason] = useState(""); // motivo digitado ao cancelar ou excluir
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!isIdeaUid(uid)) return;
    const controller = new AbortController();
    setIdea(null);
    setError(null);
    getIdea(uid, controller.signal)
      .then(setIdea)
      .catch((e: unknown) => {
        if (isApiError(e) && e.kind === "aborted") return;
        setError(isApiError(e) ? e.message : "Erro inesperado.");
      });
    return () => controller.abort();
  }, [uid]);

  if (!isIdeaUid(uid)) return <NotFoundPage />;
  if (error) {
    return (
      <div className="space-y-3">
        <Alert kind="error">{error}</Alert>
        <Link to="/ideas" className="text-brand-600 underline">Voltar para a lista</Link>
      </div>
    );
  }
  if (!idea) return <Loading />;

  async function run(kind: Action, confirmUid?: string) {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    setNotice(undefined);
    try {
      const id = uid as string;
      const updated =
        kind === "cancel"
          ? await cancelIdea(id, reason)
          : kind === "delete"
            ? await deleteIdea(id, reason)
            : await restoreIdea(id, undefined, confirmUid);
      setIdea(updated);
      setAction(null);
      setDuplicate(null);
      setReason("");
      if (kind === "restore") setNotice("Ideia restaurada.");
    } catch (e) {
      if (e instanceof DuplicateIdeaError) {
        // Restaurar levaria a uma segunda ficha ativa do mesmo autor e data: pergunta antes.
        setAction(null);
        setDuplicate(e);
      } else {
        setActionError(isApiError(e) ? e.message : "Erro inesperado.");
      }
    } finally {
      setBusy(false);
    }
  }

  const active = idea.status === "active";
  const needsReason = action === "cancel" || action === "delete";
  const reasonMissing = needsReason && reason.trim() === "";
  const openAction = (kind: Action) => {
    setReason("");
    setActionError(null);
    setAction(kind);
  };

  return (
    <PageHeading
      title={`Ficha nº ${idea.ideaNumber}`}
      description="Dados da ficha cadastrada."
      actions={
        <div className="flex flex-wrap gap-2">
          {active ? (
            <>
              <Button onClick={() => setEditing(true)}>Editar</Button>
              <Button onClick={() => openAction("cancel")}>Cancelar ideia</Button>
              <Button variant="danger" onClick={() => openAction("delete")}>Excluir</Button>
            </>
          ) : (
            <Button variant="primary" onClick={() => openAction("restore")}>Restaurar ideia</Button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {notice ? <Alert kind="success">{notice}</Alert> : null}
        {!active ? (
          <Alert kind="info">
            <p>Esta ideia está {idea.status === "cancelled" ? "cancelada" : "excluída"}. Para editá-la, restaure-a primeiro.</p>
            <p className="mt-1 whitespace-pre-wrap break-words">
              <strong>Motivo {idea.status === "cancelled" ? "do cancelamento" : "da exclusão"}:</strong>{" "}
              {idea.statusReason ?? "sem motivo registrado (ficha anterior a este campo)."}
            </p>
          </Alert>
        ) : null}

        <Card>
          <div className="mb-5 flex items-center gap-3">
            <StatusBadge status={idea.status} />
          </div>
          <dl className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="RE do autor">{idea.authorRe}</Field>
              <Field label="Data da ficha">{formatDate(idea.ideaDate)}</Field>
              <Field label="Digitada em">{formatDateTime(idea.createdAt)}</Field>
            </div>
            <div className="space-y-5 border-t border-steel-100 pt-5">
              <Field label="O que pode ser melhorado">{idea.improvementArea}</Field>
              <Field label="Como é feito hoje">{idea.currentProcess}</Field>
              <Field label="Como pode ser melhorado">{idea.proposedImprovement}</Field>
              <Field label="Qual é o benefício">{idea.expectedBenefit}</Field>
              {idea.updatedAt ? <Field label="Última alteração">{formatDateTime(idea.updatedAt)}</Field> : null}
            </div>
          </dl>
        </Card>

        <Link to="/ideas" className="inline-block text-brand-600 hover:underline">← Voltar para a lista</Link>
      </div>

      {action ? (
        <Modal
          title={ACTIONS[action].title}
          onClose={() => !busy && setAction(null)}
          footer={
            <>
              <Button onClick={() => setAction(null)} disabled={busy}>Voltar</Button>
              <Button
                variant={ACTIONS[action].danger ? "danger" : "primary"}
                onClick={() => void run(action)}
                disabled={busy || reasonMissing}
              >
                {busy ? "Aguarde…" : ACTIONS[action].button}
              </Button>
            </>
          }
        >
          <p>
            Ficha nº {idea.ideaNumber}. {ACTIONS[action].text}
          </p>
          {needsReason ? (
            <div className="mt-4">
              <label htmlFor="reason" className="block text-xs font-semibold uppercase tracking-wide text-steel-600">
                {action === "cancel" ? "Motivo do cancelamento" : "Motivo da exclusão"} (obrigatório)
              </label>
              <textarea
                id="reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={500}
                rows={3}
                required
                autoFocus
                className="mt-1 w-full rounded-md border border-steel-200 bg-white px-3 py-2 text-steel-900"
              />
              <p className="mt-1 text-xs text-steel-600">{reason.length}/500</p>
            </div>
          ) : null}
          {actionError ? <div className="mt-3"><Alert kind="error">{actionError}</Alert></div> : null}
        </Modal>
      ) : null}

      {editing ? (
        <IdeaFormModal
          title={`Editar ficha nº ${idea.ideaNumber}`}
          submitLabel="Salvar alterações"
          initial={{
            authorRe: idea.authorRe,
            improvementArea: idea.improvementArea,
            currentProcess: idea.currentProcess,
            proposedImprovement: idea.proposedImprovement,
            expectedBenefit: idea.expectedBenefit,
            ideaDate: idea.ideaDate,
          }}
          onSubmit={(input, confirmUid) => updateIdea(idea.uid, input, undefined, confirmUid)}
          onSaved={(saved) => {
            setIdea(saved);
            setEditing(false);
            setNotice("Alterações salvas.");
          }}
          onClose={() => setEditing(false)}
        />
      ) : null}

      {duplicate ? (
        <DuplicateDialog
          message={duplicate.message}
          existing={duplicate.existingIdeas}
          busy={busy}
          confirmLabel="Restaurar mesmo assim"
          onCancel={() => setDuplicate(null)}
          onConfirm={() => void run("restore", duplicate.existingUid)}
        />
      ) : null}
    </PageHeading>
  );
}
