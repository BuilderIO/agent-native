import { useLoaderData } from "react-router";

import MermaidDrawing from "../components/store-site/mermaid-to-excalidraw";
import { TaskGuide } from "../components/store-site/task-guide";
import { excalidrawGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: excalidrawGuide.title + " | Agent-Native" },
  { name: "description", content: excalidrawGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <MermaidDrawing />
    </TaskGuide>
  );
}
