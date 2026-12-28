import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import DuplicateDialog from "../components/DuplicateDialog";
import Modal from "../components/Modal";
import PageHeading from "../components/PageHeading";
import StatusBadge, { statusLabel } from "../components/StatusBadge";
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
  reviewIdea,
  updateIdea,
  type Idea,
} from "../services/api";
import NotFoundPage from "./NotFoundPage";
import "./IdeaDetailPage.scss";

type Action = "in_review" | "approved" | "rejected" | "cancel" | "delete" | "restore";

const ACTIONS: Record<Action, { title: string; text: string; button: string; danger: boolean }> = {
  in_review: {
    title: "Enviar para análise", text: "Durante a análise, você pode editar, aprovar ou reprovar a ficha. Decisões anteriores ficam no histórico.",
    button: "Confirmar análise", danger: false,
  },
  approved: {
    title: "Aprovar ideia", text: "A ideia será marcada como aprovada e entrará no ranking de aprovações.",
    button: "Aprovar", danger: false,
  },
  rejected: {
    title: "Reprovar ideia", text: "Informe por que a ideia não foi aprovada. O motivo ficará no histórico.",
    button: "Reprovar", danger: true,
  },
  cancel: {
    title: "Cancelar por desistência",
    text: "O autor desistiu da ideia. Ela sai do programa, mas continua no histórico de canceladas e pode ser restaurada.",
    button: "Cancelar ideia",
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

function Field({ label, children }: { label: string; children: string }) {
  return (
    <div>
      <dt className="idea-detail__label">{label}</dt>
      <dd className="idea-detail__value">{children}</dd>
    </div>
  );
}

export default function IdeaDetailPage() {
  const { uid } = useParams<{ uid: string }>();
  const location = useLocation();
  const listQuery = (location.state as { listQuery?: string } | null)?.listQuery;
  const listUrl = listQuery ? `/ideas?${listQuery}` : "/ideas";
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
      <div className="idea-detail__error">
        <Alert kind="error">{error}</Alert>
        <Link to={listUrl} className="idea-detail__link">Voltar para a lista</Link>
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
            : kind === "restore"
              ? await restoreIdea(id, undefined, confirmUid)
              : await reviewIdea(id, kind, reason);
      setIdea(updated);
      setAction(null);
      setDuplicate(null);
      setReason("");
      setNotice("Situação atualizada.");
      try {
        setIdea(await getIdea(id));
      } catch {
        setNotice("Situação salva. Recarregue a página para consultar o histórico.");
      }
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

  const archived = idea.status === "cancelled" || idea.status === "deleted";
  const editable = idea.status === "pending" || idea.status === "in_review";
  const needsReason = action === "rejected" || action === "cancel" || action === "delete";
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
        <div className="idea-detail__actions">
          {idea.status === "in_review" ? (
            <>
              <Button variant="primary" onClick={() => openAction("approved")}>Aprovar</Button>
              <Button onClick={() => openAction("rejected")}>Reprovar</Button>
            </>
          ) : !archived ? (
            <Button variant="primary" onClick={() => openAction("in_review")}>
              {idea.status === "pending" ? "Iniciar análise" : "Reabrir análise"}
            </Button>
          ) : null}
          {editable ? (
            <>
              <Button onClick={() => setEditing(true)}>Editar</Button>
              <Button onClick={() => openAction("cancel")}>Cancelar ideia</Button>
              <Button variant="danger" onClick={() => openAction("delete")}>Excluir</Button>
            </>
          ) : archived ? (
            <Button variant="primary" onClick={() => openAction("restore")}>Restaurar ideia</Button>
          ) : null}
        </div>
      }
    >
      <div className="idea-detail">
        <Link to={listUrl} className="idea-detail__back">← Voltar para a lista de ideias</Link>
        {notice ? <Alert kind="success">{notice}</Alert> : null}
        {idea.status === "rejected" && (
          <Alert kind="info"><strong>Motivo da reprovação</strong>
            <p className="idea-detail__reason">{idea.statusReason}</p>
          </Alert>
        )}
        {archived ? (
          <Alert kind="info">
            <p>Esta ideia está {idea.status === "cancelled" ? "cancelada" : "excluída"}. Para editá-la, restaure-a primeiro.</p>
            <p className="idea-detail__reason">
              <strong>Motivo {idea.status === "cancelled" ? "do cancelamento" : "da exclusão"}:</strong>{" "}
              {idea.statusReason ?? "sem motivo registrado (ficha anterior a este campo)."}
            </p>
          </Alert>
        ) : null}

        <Card>
          <div className="idea-detail__card-head">
            <StatusBadge status={idea.status} />
          </div>
          <dl className="idea-detail__fields">
            <div className="idea-detail__fields-row">
              <Field label="RE do autor">{idea.authorRe}</Field>
              <Field label="Data da ficha">{formatDate(idea.ideaDate)}</Field>
              <Field label="Digitada em">{formatDateTime(idea.createdAt)}</Field>
            </div>
            <div className="idea-detail__fields-rest">
              <Field label="O que pode ser melhorado">{idea.improvementArea}</Field>
              <Field label="Como é feito hoje">{idea.currentProcess}</Field>
              <Field label="Como pode ser melhorado">{idea.proposedImprovement}</Field>
              <Field label="Qual é o benefício">{idea.expectedBenefit}</Field>
              {idea.updatedAt ? <Field label="Última alteração">{formatDateTime(idea.updatedAt)}</Field> : null}
            </div>
          </dl>
        </Card>
        {idea.history && (
          <Card>
            <h2 className="idea-detail__history-title">Histórico de situações</h2>
            <ol className="idea-detail__history">
              {idea.history.map((event, index) => (
                <li key={index}>
                  <time dateTime={event.recordedAt}>{formatDateTime(event.recordedAt)}</time>
                  <div>
                    {event.previousStatus ? statusLabel(event.previousStatus) + " → "
                      : event.initialSnapshot ? "Situação na migração · " : "Cadastro · "}
                    <StatusBadge status={event.newStatus} />
                    {event.reason && <p className="idea-detail__reason">{event.reason}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        )}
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
            <div className="idea-detail__reason-field">
              <label htmlFor="reason" className="field-label">
                {action === "rejected" ? "Motivo da reprovação" : action === "cancel" ? "Motivo do cancelamento" : "Motivo da exclusão"} (obrigatório)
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
          {actionError ? <div className="idea-detail__modal-error"><Alert kind="error">{actionError}</Alert></div> : null}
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
            setIdea({ ...saved, ...(idea.history ? { history: idea.history } : {}) });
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
