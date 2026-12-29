import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import DuplicateDialog from "../components/DuplicateDialog";
import { IdeaActions, IdeaActionDialog, type Action } from "../components/IdeaActions";
import IdeaHistory from "../components/IdeaHistory";
import PageHeading from "../components/PageHeading";
import StatusBadge from "../components/StatusBadge";
import IdeaFormModal from "../components/IdeaFormModal";
import { Alert, Card, Loading } from "../components/ui";
import { formatDate, formatDateTime } from "../lib/format";
import {
  DuplicateIdeaError,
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
  const [notice, setNotice] = useState<string | undefined>((location.state as { notice?: string } | null)?.notice);

  const [idea, setIdea] = useState<Idea | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [duplicate, setDuplicate] = useState<DuplicateIdeaError | null>(null);
  const [editing, setEditing] = useState(false);
  const [reason, setReason] = useState(""); // motivo digitado ao reprovar ou excluir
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
        <Link to={listUrl} className="idea-detail__link">
          Voltar para a lista
        </Link>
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
        kind === "delete"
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

  const archived = idea.status === "deleted";
  const openAction = (kind: Action) => {
    setReason("");
    setActionError(null);
    setAction(kind);
  };

  return (
    <PageHeading
      title={`Ficha nº ${idea.ideaNumber}`}
      description="Dados da ficha cadastrada."
      actions={<IdeaActions status={idea.status} openAction={openAction} onEdit={() => setEditing(true)} />}
    >
      <div className="idea-detail">
        <Link to={listUrl} className="idea-detail__back">
          Voltar para a lista de ideias
        </Link>
        {notice ? <Alert kind="success">{notice}</Alert> : null}
        {idea.status === "rejected" && (
          <Alert kind="info">
            <strong>Motivo da reprovação</strong>
            <p className="idea-detail__reason">{idea.statusReason}</p>
          </Alert>
        )}
        {archived ? (
          <Alert kind="info">
            <p>Esta ideia está excluída. Para editá-la, restaure-a primeiro.</p>
            <p className="idea-detail__reason">
              <strong>Motivo da exclusão:</strong>{" "}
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
        {idea.history && <IdeaHistory events={idea.history} />}
      </div>

      {action ? (
        <IdeaActionDialog
          ideaNumber={idea.ideaNumber}
          action={action}
          busy={busy}
          reason={reason}
          setReason={setReason}
          actionError={actionError}
          onClose={() => setAction(null)}
          onConfirm={() => void run(action)}
        />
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
