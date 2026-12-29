import {
  data,
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import { translatedTask } from "../components/docs-locale";
import ClaudeMd from "../components/store-site/claude-md";
import CombinePdfs from "../components/store-site/combine-pdfs";
import DeletePdfPage from "../components/store-site/delete-a-page-from-a-pdf";
import FillPdfForm from "../components/store-site/fill-out-a-pdf-form";
import MermaidEr from "../components/store-site/mermaid-er-diagram";
import MermaidSequence from "../components/store-site/mermaid-sequence-diagram";
import MermaidDrawing from "../components/store-site/mermaid-to-excalidraw";
import ObsidianTemplates from "../components/store-site/obsidian-templates";
import WebuiDocker from "../components/store-site/open-webui-docker";
import RawExport from "../components/store-site/raw-to-jpeg";
import SqlDiagram from "../components/store-site/sql-to-er-diagram";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { TaskGuide } from "../components/store-site/task-guide";
import VsSnippets from "../components/store-site/vs-code-custom-snippets";
import { taskDirectory } from "../lib/task-pages.server";

const pages = {
  combinePdfs: CombinePdfs,
  mermaidDrawing: MermaidDrawing,
  webuiDocker: WebuiDocker,
  claudeMd: ClaudeMd,
  rawExport: RawExport,
  deletePage: DeletePdfPage,
  fillForm: FillPdfForm,
  mermaidEr: MermaidEr,
  obsidianTemplates: ObsidianTemplates,
  mermaidSequence: MermaidSequence,
  sqlDiagram: SqlDiagram,
  vsSnippets: VsSnippets,
};
export function loader({ params, request }: LoaderFunctionArgs) {
  const key = translatedTask(`/apps/guides/${params.slug}/`);
  const page = taskDirectory(params.locale).guides.find((g) =>
    g.path.endsWith(`/apps/guides/${params.slug}/`),
  );
  if (!page || !key || key === "index" || !storeRequestEnabled(request))
    return data(null, { status: 404 });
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
  const loaded = useLoaderData<typeof loader>();
  if (!loaded) return <h1>404</h1>;
  const { key } = loaded;
  const Page = pages[key];
  return (
    <TaskGuide>
      <Page />
    </TaskGuide>
  );
}
