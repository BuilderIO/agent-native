import { useLoaderData } from "react-router";

import SqlDiagram from "../components/store-site/sql-to-er-diagram";
import { TaskGuide } from "../components/store-site/task-guide";
import { sqlGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: sqlGuide.title + " | Agent-Native" },
  { name: "description", content: sqlGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <SqlDiagram />
    </TaskGuide>
  );
}
