import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import EditIdeaPage from "./pages/EditIdeaPage";
import HomePage from "./pages/HomePage";
import IdeaDetailPage from "./pages/IdeaDetailPage";
import IdeaListPage from "./pages/IdeaListPage";
import NewIdeaPage from "./pages/NewIdeaPage";
import NotFoundPage from "./pages/NotFoundPage";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="ideas" element={<IdeaListPage />} />
        <Route path="ideas/new" element={<NewIdeaPage />} />
        <Route path="ideas/:uid" element={<IdeaDetailPage />} />
        <Route path="ideas/:uid/edit" element={<EditIdeaPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
