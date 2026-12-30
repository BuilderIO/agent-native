import { useLoaderData } from "react-router";

import GhosttyThemes from "../components/store-site/ghostty-theme-guide";
import { TaskGuide } from "../components/store-site/task-guide";
import { ghosttyThemesGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: ghosttyThemesGuide.title + " | Agent-Native" },
  { name: "description", content: ghosttyThemesGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <GhosttyThemes />
    </TaskGuide>
  );
}
