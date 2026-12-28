import PageHeading from "../components/PageHeading";
import { ButtonLink } from "../components/ui";

export default function NotFoundPage() {
  return (
    <PageHeading title="Página não encontrada" description="O endereço acessado não existe.">
      <ButtonLink to="/ideas" variant="primary">
        Ver as ideias
      </ButtonLink>
    </PageHeading>
  );
}
