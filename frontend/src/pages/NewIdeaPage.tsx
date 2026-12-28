import { useNavigate } from "react-router-dom";
import IdeaForm from "../components/IdeaForm";
import PageHeading from "../components/PageHeading";
import { createIdea } from "../services/api";

export default function NewIdeaPage() {
  const navigate = useNavigate();

  return (
    <PageHeading title="Nova ideia" description="Digite os dados da ficha de papel.">
      <IdeaForm
        submitLabel="Cadastrar ideia"
        onSubmit={(input, confirmUid) => createIdea(input, undefined, confirmUid)}
        onSaved={(idea) => navigate(`/ideas/${idea.uid}`, { state: { notice: `Ficha nº ${idea.ideaNumber} cadastrada.` } })}
        onCancel={() => navigate("/ideas")}
      />
    </PageHeading>
  );
}
