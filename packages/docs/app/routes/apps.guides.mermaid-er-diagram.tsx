// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  TaskGuide,
  TaskHero,
  TaskStep,
  TaskGet,
} from "../components/store-site/task-guide";
import {
  mermaidGuide,
  obsidianGuide,
  sqlGuide,
} from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: mermaidGuide.title + " | Agent-Native" },
  { name: "description", content: mermaidGuide.description },
];
const media = "/store-preview/guides/mermaid-er-diagram";
const base =
  'erDiagram\n    WORKSPACE ||--o{ WEBHOOK_ENDPOINT : "registers"\n\n    WORKSPACE {\n        uuid id PK\n        string slug UK "URL-safe identifier"\n        timestamp created_at\n    }\n\n    WEBHOOK_ENDPOINT {\n        uuid id PK\n        uuid workspace_id FK\n        string target_url\n        boolean active\n    }';
const attempts =
  '    WEBHOOK_ENDPOINT ||--o{ DELIVERY_ATTEMPT : "logs"\n\n    DELIVERY_ATTEMPT {\n        uuid id PK\n        uuid endpoint_id FK\n        int status_code "HTTP response code"\n        timestamp attempted_at\n    }';
function Example({ children }: { children: string }) {
  return (
    <pre className="min-w-0 whitespace-pre-wrap rounded-lg bg-black/5 p-3 text-sm [overflow-wrap:anywhere]">
      <code>{children}</code>
    </pre>
  );
}
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero title={mermaidGuide.title}>
        Keep a database diagram beside your code. Use{" "}
        <a
          href="/apps/store/mermaid/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Mermaid Live Editor
        </a>{" "}
        to map webhook deliveries, then preview the diagram in a local Markdown
        note.
      </TaskHero>
      <TaskStep
        title="1. Define the first two tables"
        src={media + "/step1"}
        caption="One workspace can register several webhook endpoints."
      >
        <p>
          Replace the sample in <strong>Code</strong> with this block.
        </p>
        <TaskGet app="mermaid" />
        <Example>{base}</Example>
        <p>
          The two bars mean exactly one. The circle and fork mean zero or more.
          Each endpoint belongs to one workspace, even if that workspace has no
          other endpoints.
        </p>
        <p>
          <code>PK</code> marks the primary key, <code>UK</code> a unique key
          and <code>FK</code> a foreign key.
        </p>
      </TaskStep>
      <TaskStep
        title="2. Add delivery attempts"
        src={media + "/step2"}
        caption="The third table appears below the endpoint without moving any boxes by hand."
      >
        <p>
          Paste this on a new line after the last closing brace in{" "}
          <strong>Code</strong>.
        </p>
        <Example>{attempts}</Example>
        <p>
          Each retry gets a new <code>id</code> but keeps the same{" "}
          <code>endpoint_id</code>. Try adding <code>int retry_number</code>{" "}
          inside the last pair of braces. Look for the new row in the diagram.
        </p>
        <p>
          <a href={media + "/webhook-schema.mmd"} download>
            Download the complete Mermaid source
          </a>{" "}
          to compare with yours.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Preview the diagram in Markdown"
        src={media + "/step3"}
        caption="Obsidian renders the three tables in the note. The red box was added to the video."
      >
        <p>
          Save{" "}
          <a href={media + "/data-model.md"} download>
            data-model.md
          </a>{" "}
          inside an Obsidian vault. To use your own version, replace the example
          between the two lines of backticks. Keep the opening{" "}
          <code>{"```mermaid"}</code> and closing <code>{"```"}</code> on
          separate lines.
        </p>
        <p>
          In Obsidian, press <strong>Command+O</strong> on Mac or{" "}
          <strong>Ctrl+O</strong> on Windows, type <strong>data-model</strong>{" "}
          and open the note. Switch to <strong>Reading view</strong>.
        </p>
        <p>
          If you see plain code, check the opening line for <code>mermaid</code>
          . If you see a syntax error, check that each table ends with a closing
          brace.
        </p>
        <p>
          New to Obsidian? Try the{" "}
          <a href={obsidianGuide.path}>sample vault in our daily notes guide</a>
          .
        </p>
      </TaskStep>
      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-8 md:grid-cols-2">
        <div className="grid gap-4">
          <h2 className="text-2xl font-semibold">Check both relationships</h2>
          <p>
            Start at the bottom. A delivery attempt’s <code>endpoint_id</code>{" "}
            points to <code>WEBHOOK_ENDPOINT.id</code>. Follow that endpoint’s{" "}
            <code>workspace_id</code> to <code>WORKSPACE.id</code>.
          </p>
          <p>
            Mermaid draws the lines you write. Marking a field <code>FK</code>{" "}
            alone won’t draw a line or enforce a constraint. Check each pair
            against the schema. If you already have SQL, you can{" "}
            <a href={sqlGuide.path}>import the tables into drawDB</a>.
          </p>
          <p>
            For other diagram types and export options, read our{" "}
            <a href="/apps/reviews/mermaid/">Mermaid Live Editor review</a>.
          </p>
        </div>
        <figure>
          <img
            loading="lazy"
            decoding="async"
            className="mx-auto w-full max-w-[360px]"
            width={480}
            height={664}
            src={media + "/relationships.webp"}
            alt="Workspace registers endpoints. Each endpoint logs zero or more delivery attempts."
          />
          <figcaption className="mt-2 text-sm">
            Each endpoint belongs to one workspace. Each delivery attempt
            belongs to one endpoint.
          </figcaption>
        </figure>
      </section>
    </TaskGuide>
  );
}
