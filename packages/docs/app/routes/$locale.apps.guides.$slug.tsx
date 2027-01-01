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
import EditPsd from "../components/store-site/edit-text-in-a-psd";
import FillPdfForm from "../components/store-site/fill-out-a-pdf-form";
import SplitPanes from "../components/store-site/ghostty-split-panes";
import GhosttyThemes from "../components/store-site/ghostty-theme-guide";
import MermaidEr from "../components/store-site/mermaid-er-diagram";
import MermaidSequence from "../components/store-site/mermaid-sequence-diagram";
import MermaidDrawing from "../components/store-site/mermaid-to-excalidraw";
import ObsidianTemplates from "../components/store-site/obsidian-templates";
import OpenAi from "../components/store-site/open-ai-file";
import WebuiDocker from "../components/store-site/open-webui-docker";
import {
  OpenCodePiTokens,
  HarnessComparison,
} from "../components/store-site/opencode-pi-tokens";
import RawExport from "../components/store-site/raw-to-jpeg";
import SqlDiagram from "../components/store-site/sql-to-er-diagram";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { StoreVersus } from "../components/store-site/store-versus";
import { TaskGuide } from "../components/store-site/task-guide";
import TraceLogo from "../components/store-site/trace-a-png-logo";
import VsSnippets from "../components/store-site/vs-code-custom-snippets";
import { localizedVersus } from "../lib/localized-versus.server";
import { taskDirectory } from "../lib/task-pages.server";

const pages = {
  combinePdfs: CombinePdfs,
  mermaidDrawing: MermaidDrawing,
  webuiDocker: WebuiDocker,
  claudeMd: ClaudeMd,
  rawExport: RawExport,
  deletePage: DeletePdfPage,
  fillForm: FillPdfForm,
  splitPanes: SplitPanes,
  ghosttyThemes: GhosttyThemes,
  mermaidEr: MermaidEr,
  obsidianTemplates: ObsidianTemplates,
  mermaidSequence: MermaidSequence,
  sqlDiagram: SqlDiagram,
  editPsd: EditPsd,
  openAi: OpenAi,
  traceLogo: TraceLogo,
  vsSnippets: VsSnippets,
};
export function loader({ params, request }: LoaderFunctionArgs) {
  const key = translatedTask(`/apps/guides/${params.slug}/`);
  const page = taskDirectory(params.locale).guides.find((g) =>
    g.path.endsWith(`/apps/guides/${params.slug}/`),
  );
  if (
    !page ||
    !key ||
    key === "index" ||
    key === "visio" ||
    !storeRequestEnabled(request)
  )
    return data(null, { status: 404 });
  if (key === "openCodePi" || key === "t3OpenCode") {
    const report = localizedVersus(params.locale, key);
    if (!report) return data(null, { status: 404 });
    return { key, page, report };
  }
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
  if (key === "openCodePi" || key === "t3OpenCode") {
    return (
      <StoreVersus
        {...loaded.report}
        afterFeatures={key === "openCodePi" ? <OpenCodePiTokens /> : null}
        afterPerformance={key === "openCodePi" ? <HarnessComparison /> : null}
      />
    );
  }
  const Page = pages[key];
  return (
    <TaskGuide>
      <Page />
    </TaskGuide>
  );
}
