import { useLoaderData } from "react-router";

import MermaidSequence from "../components/store-site/mermaid-sequence-diagram";
import { TaskGuide } from "../components/store-site/task-guide";
import { sequenceGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: sequenceGuide.title + " | Agent-Native" },
  { name: "description", content: sequenceGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <MermaidSequence />
    </TaskGuide>
  );
}
