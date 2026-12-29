import { useLoaderData } from "react-router";

import RawExport from "../components/store-site/raw-to-jpeg";
import { TaskGuide } from "../components/store-site/task-guide";
import { rawGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: rawGuide.title + " | Agent-Native" },
  { name: "description", content: rawGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <RawExport />
    </TaskGuide>
  );
}
