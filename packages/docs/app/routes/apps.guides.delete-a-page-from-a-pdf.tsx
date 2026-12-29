import { useLoaderData } from "react-router";

import DeletePdfPage from "../components/store-site/delete-a-page-from-a-pdf";
import { TaskGuide } from "../components/store-site/task-guide";
import { pdfDeleteGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: pdfDeleteGuide.title + " | Agent-Native" },
  { name: "description", content: pdfDeleteGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <DeletePdfPage />
    </TaskGuide>
  );
}
