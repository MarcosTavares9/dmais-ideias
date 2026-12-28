import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import IdeaForm from "../components/IdeaForm";
import PageHeading from "../components/PageHeading";
import { Alert, Loading } from "../components/ui";
import { getIdea, isApiError, isIdeaUid, updateIdea, type Idea } from "../services/api";
import NotFoundPage from "./NotFoundPage";

export default function EditIdeaPage() {
  const { uid } = useParams<{ uid: string }>();
  const navigate = useNavigate();
  const [idea, setIdea] = useState<Idea | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isIdeaUid(uid)) return;
    const controller = new AbortController();
    getIdea(uid, controller.signal)
      .then(setIdea)
      .catch((e: unknown) => {
        if (isApiError(e) && e.kind === "aborted") return;
        setError(isApiError(e) ? e.message : "Erro inesperado.");
      });
    return () => controller.abort();
  }, [uid]);

  if (!isIdeaUid(uid)) return <NotFoundPage />;
  if (error) return <Alert kind="error">{error}</Alert>;
  if (!idea) return <Loading />;
  if (idea.status !== "active") {
    return <Alert kind="info">Somente ideias ativas podem ser editadas.</Alert>;
  }

  const { authorRe, improvementArea, currentProcess, proposedImprovement, expectedBenefit, ideaDate } = idea;

  return (
    <PageHeading title={`Editar ficha nº ${idea.ideaNumber}`} description="Corrija os dados digitados.">
      <IdeaForm
        initial={{ authorRe, improvementArea, currentProcess, proposedImprovement, expectedBenefit, ideaDate }}
        submitLabel="Salvar alterações"
        onSubmit={(input, confirmUid) => updateIdea(uid, input, undefined, confirmUid)}
        onSaved={(saved) => navigate(`/ideas/${saved.uid}`, { state: { notice: "Alterações salvas." } })}
        onCancel={() => navigate(`/ideas/${uid}`)}
      />
    </PageHeading>
  );
}
