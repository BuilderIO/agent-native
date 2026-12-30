import { useLoaderData } from "react-router";

import WebuiDocker from "../components/store-site/open-webui-docker";
import { TaskGuide } from "../components/store-site/task-guide";
import { dockerGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: dockerGuide.title + " | Agent-Native" },
  { name: "description", content: dockerGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <WebuiDocker />
    </TaskGuide>
  );
}
