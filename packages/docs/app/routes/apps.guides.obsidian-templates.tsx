import { useLoaderData } from "react-router";

import ObsidianTemplates from "../components/store-site/obsidian-templates";
import { TaskGuide } from "../components/store-site/task-guide";
import { obsidianGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: obsidianGuide.title + " | Agent-Native" },
  { name: "description", content: obsidianGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <ObsidianTemplates />
    </TaskGuide>
  );
}
