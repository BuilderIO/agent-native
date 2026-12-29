import { useLoaderData } from "react-router";

import { TaskGuide } from "../components/store-site/task-guide";
import { snippetGuide } from "../components/store-site/task-pages";
import VsSnippets from "../components/store-site/vs-code-custom-snippets";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: snippetGuide.title + " | Agent-Native" },
  { name: "description", content: snippetGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <VsSnippets />
    </TaskGuide>
  );
}
