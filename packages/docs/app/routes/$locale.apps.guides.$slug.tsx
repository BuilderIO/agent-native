import {
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import { translatedTask } from "../components/docs-locale";
import DeletePdfPage from "../components/store-site/delete-a-page-from-a-pdf";
import FillPdfForm from "../components/store-site/fill-out-a-pdf-form";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { TaskGuide } from "../components/store-site/task-guide";
import { taskDirectory } from "../lib/task-pages.server";

const pages = { deletePage: DeletePdfPage, fillForm: FillPdfForm };
export function loader({ params, request }: LoaderFunctionArgs) {
  const key = translatedTask(`/apps/guides/${params.slug}/`);
  const page = taskDirectory(params.locale).guides.find((g) =>
    g.path.endsWith(`/apps/guides/${params.slug}/`),
  );
  if (!page || !key || key === "index" || !storeRequestEnabled(request))
    throw new Response(null, { status: 404 });
  return { key, page };
}
export const meta: MetaFunction<typeof loader> = ({ loaderData: data }) =>
  data
    ? [
        { title: data.page.title + " | Agent-Native" },
        { name: "description", content: data.page.description },
      ]
    : [];
export default function LocalizedGuide() {
  const { key } = useLoaderData<typeof loader>();
  const Page = pages[key];
  return (
    <TaskGuide>
      <Page />
    </TaskGuide>
  );
}
