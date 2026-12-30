import { useLoaderData } from "react-router";

import SplitPanes from "../components/store-site/ghostty-split-panes";
import { TaskGuide } from "../components/store-site/task-guide";
import { ghosttyGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: ghosttyGuide.title + " | Agent-Native" },
  { name: "description", content: ghosttyGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <SplitPanes />
    </TaskGuide>
  );
}
