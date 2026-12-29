import { useLoaderData } from "react-router";

import OpenAi from "../components/store-site/open-ai-file";
import { TaskGuide } from "../components/store-site/task-guide";
import { aiGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: aiGuide.title + " | Agent-Native" },
  { name: "description", content: aiGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <OpenAi />
    </TaskGuide>
  );
}
