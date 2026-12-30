import {
  data,
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { TaskGuide } from "../components/store-site/task-guide";
import { taskDirectory } from "../lib/task-pages.server";
export function loader({ params, request }: LoaderFunctionArgs) {
  if (!storeRequestEnabled(request)) return data(null, { status: 404 });
  return taskDirectory(params.locale);
}
export const meta: MetaFunction<typeof loader> = ({ loaderData: data }) =>
  data
    ? [
        { title: data.index.title + " | Agent-Native" },
        { name: "description", content: data.index.description },
      ]
    : [];
export default function Guides() {
  const loaded = useLoaderData<typeof loader>();
  if (!loaded) return <h1>404</h1>;
  const { index: taskIndex, guides: taskGuides } = loaded;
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
