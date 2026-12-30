import { useLoaderData } from "react-router";

import FillPdfForm from "../components/store-site/fill-out-a-pdf-form";
import { TaskGuide } from "../components/store-site/task-guide";
import { pdfFormGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: pdfFormGuide.title + " | Agent-Native" },
  { name: "description", content: pdfFormGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <FillPdfForm />
    </TaskGuide>
  );
}
