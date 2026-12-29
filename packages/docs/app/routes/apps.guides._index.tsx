import { useLoaderData } from "react-router";

import { TaskGuide } from "../components/store-site/task-guide";
import { taskIndex, taskGuides } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: taskIndex.title + " | Agent-Native" },
  { name: "description", content: taskIndex.description },
];
export default function Guides() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <h1 className="text-4xl font-semibold tracking-tight">
        {taskIndex.title}
      </h1>
      <p className="my-5">{taskIndex.description}</p>
      {taskGuides.map((g) => (
        <section
          className="border-t border-[var(--b-border-subtle)] py-6"
          key={g.path}
        >
          <h2 className="text-2xl font-medium">
            <a href={g.path}>{g.title}</a>
          </h2>
          <p className="mt-2 max-w-[70ch]">{g.description}</p>
        </section>
      ))}
    </TaskGuide>
  );
}
