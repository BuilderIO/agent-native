import { useLoaderData } from "react-router";

import CombinePdfs from "../components/store-site/combine-pdfs";
import { TaskGuide } from "../components/store-site/task-guide";
import { pdfGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: pdfGuide.title + " | Agent-Native" },
  { name: "description", content: pdfGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <CombinePdfs />
    </TaskGuide>
  );
}
