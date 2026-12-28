import { useParams } from "react-router-dom";
import PageHeading from "../components/PageHeading";
import { isIdeaUid } from "../services/api";
import NotFoundPage from "./NotFoundPage";

export default function IdeaDetailPage() {
  const { uid } = useParams<{ uid: string }>();
  if (!isIdeaUid(uid)) return <NotFoundPage />;

  return (
    <PageHeading title="Detalhes da ideia">
      Área dos detalhes
    </PageHeading>
  );
}
