import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import Modal from "../components/Modal";
import PageHeading from "../components/PageHeading";
import StatusBadge from "../components/StatusBadge";
import { Alert, Button, Loading } from "../components/ui";
import { formatDate, formatDateTime } from "../lib/format";
import { cancelIdea, deleteIdea, getIdea, isApiError, isIdeaUid, type Idea } from "../services/api";
import NotFoundPage from "./NotFoundPage";

type Action = "cancel" | "delete";

const ACTIONS: Record<Action, { title: string; text: string; button: string }> = {
  cancel: {
    title: "Cancelar por desistência",
    text: "O autor desistiu da ideia. Ela sai da lista de ativas, mas continua no histórico de canceladas.",
    button: "Cancelar ideia",
  },
  delete: {
    title: "Excluir ficha",
    text: "Use para duplicidade ou erro de digitação. A ficha sai da lista de ativas e fica no histórico de excluídas.",
    button: "Excluir ficha",
  },
};

function Field({ label, children }: { label: string; children: string }) {
  return (
    <div className="border-t-2 border-steel-100 pt-3">
      <dt className="text-xs font-bold uppercase tracking-wider text-steel-600">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap break-words">{children}</dd>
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
        <Link to="/ideas" className="underline">Voltar para a lista</Link>
      </div>
    );
  }
  if (!idea) return <Loading />;

  async function confirm() {
    if (!action || busy) return;
    setBusy(true);
    setActionError(null);
    setNotice(undefined);
    try {
      setIdea(action === "cancel" ? await cancelIdea(uid as string) : await deleteIdea(uid as string));
      setAction(null);
    } catch (e) {
      setActionError(isApiError(e) ? e.message : "Erro inesperado.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeading title={`Ideia ${idea.ideaNumber}`} description="Dados da ficha cadastrada." />

      {notice ? <Alert kind="success">{notice}</Alert> : null}

      <div className="border-2 border-steel-900 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <StatusBadge status={idea.status} />
          {idea.status === "active" ? (
            <div className="flex flex-wrap gap-2">
              <Link
                to={`/ideas/${idea.uid}/edit`}
                className="border-2 border-steel-900 px-4 py-2 text-sm font-bold uppercase tracking-wider hover:bg-steel-100"
              >
                Editar
              </Link>
              <Button onClick={() => setAction("cancel")}>Cancelar ideia</Button>
              <Button variant="danger" onClick={() => setAction("delete")}>Excluir</Button>
            </div>
          ) : null}
        </div>

        <dl className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="RE do autor">{idea.authorRe}</Field>
            <Field label="Data da ficha">{formatDate(idea.ideaDate)}</Field>
            <Field label="Digitada em">{formatDateTime(idea.createdAt)}</Field>
          </div>
          <Field label="O que pode ser melhorado">{idea.improvementArea}</Field>
          <Field label="Como é feito hoje">{idea.currentProcess}</Field>
          <Field label="Como pode ser melhorado">{idea.proposedImprovement}</Field>
          <Field label="Qual é o benefício">{idea.expectedBenefit}</Field>
          {idea.updatedAt ? <Field label="Última alteração">{formatDateTime(idea.updatedAt)}</Field> : null}
        </dl>
      </div>

      <Link to="/ideas" className="inline-block underline">← Voltar para a lista</Link>

      {action ? (
        <Modal
          title={ACTIONS[action].title}
          onClose={() => !busy && setAction(null)}
          footer={
            <>
              <Button onClick={() => setAction(null)} disabled={busy}>Voltar</Button>
              <Button variant="danger" onClick={() => void confirm()} disabled={busy}>
                {busy ? "Aguarde…" : ACTIONS[action].button}
              </Button>
            </>
          }
        >
          <p>
            Ideia {idea.ideaNumber}. {ACTIONS[action].text}
          </p>
          {actionError ? <div className="mt-3"><Alert kind="error">{actionError}</Alert></div> : null}
        </Modal>
      ) : null}
    </div>
  );
}
