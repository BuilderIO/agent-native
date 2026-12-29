import { useLoaderData } from "react-router";

import MermaidEr from "../components/store-site/mermaid-er-diagram";
import { TaskGuide } from "../components/store-site/task-guide";
import { mermaidGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: mermaidGuide.title + " | Agent-Native" },
  { name: "description", content: mermaidGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <MermaidEr />
    </TaskGuide>
  );
}
