// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  TaskGuide,
  FurtherReading,
  TaskHero,
  TaskStep,
  TaskCode,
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
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="mermaid" title={mermaidGuide.title}>
        When your database changes, edit a few lines of Markdown instead of
        redrawing the diagram. In this example, you’ll add a table to track
        webhook retries.
      </TaskHero>
      <TaskStep
        title="1. Define your tables and keys"
        src={media + "/step1"}
        caption="One workspace can register several webhook endpoints."
      >
        <p>
          Start with two tables in your schema. In this example, one workspace
          can register many webhook endpoints. To try it, open{" "}
          <a
            href="/apps/store/mermaid/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Mermaid Live Editor
          </a>
          . In the <strong>Code</strong> pane on the left, select all the sample
          text and paste the code below.
        </p>
        <TaskGet app="mermaid" />
        <p>
          <code>erDiagram</code> starts an entity relationship diagram. You’ll
          see two tables joined by a line labeled “registers”. The{" "}
          <code>||</code> means exactly one workspace. The <code>{"o{"}</code>{" "}
          means zero or more endpoints.
        </p>
        <p>
          <code>PK</code> marks a primary key, <code>UK</code> a unique key and{" "}
          <code>FK</code> a foreign key. The relationship line draws the
          connection. An <code>FK</code> marker alone won’t draw it.
        </p>
        <TaskCode name="base" />
      </TaskStep>
      <TaskStep
        title="2. Connect related tables"
        src={media + "/step2"}
        caption="The third table appears below the endpoint without moving any boxes by hand."
      >
        <p>
          Add a relationship line for each pair of related tables. For example,
          to track webhook retries, give each attempt its own row and link it
          back to the endpoint.
        </p>
        <p>
          To try it, append the next block on a new line below the final closing
          brace in the same <strong>Code</strong> pane.
        </p>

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
        <TaskCode name="attempts" />
      </TaskStep>
      <TaskStep
        title="3. Preview the diagram in Markdown"
        src={media + "/step3"}
        caption="Obsidian renders the three tables in the note. The red box was added to the video."
      >
        <p>
          In any Markdown editor with Mermaid support, put{" "}
          <code>{"```mermaid"}</code> on the line above your diagram and{" "}
          <code>{"```"}</code> on the line below it. These fences tell the
          preview to render the text between them as a diagram.
        </p>
        <p>
          For the Obsidian example, save{" "}
          <a href={media + "/data-model.md"} download>
            data-model.md
          </a>{" "}
          in your vault under an unused name.
        </p>
        <p>
          In Obsidian, press <kbd>Command+O</kbd> on Mac or <kbd>Ctrl+O</kbd> on
          Windows, search for the name you saved (<strong>data-model</strong> if
          unchanged) and open the note. Switch to <strong>Reading view</strong>.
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
      <TaskStep
        title="Check both relationships"
        width={480}
        height={664}
        src={media + "/relationships.webp"}
        alt="Workspace registers endpoints. Each endpoint logs zero or more delivery attempts."
        caption="Each endpoint belongs to one workspace. Each delivery attempt belongs to one endpoint."
      >
        <p>
          Start at the bottom. A delivery attempt’s <code>endpoint_id</code>{" "}
          points to <code>WEBHOOK_ENDPOINT.id</code>. Follow that endpoint’s{" "}
          <code>workspace_id</code> to <code>WORKSPACE.id</code>.
        </p>
        <p>
          Check both key pairs and the counts at each end against your schema.
          The example has three tables and two lines.
        </p>
        <p>
          Using AI? Give it only a sanitized schema and ask “Turn these CREATE
          TABLE statements into a Mermaid erDiagram. Draw only declared foreign
          keys and flag any uncertain cardinality.” Verify the result before
          keeping it.
        </p>
        <p>
          Already have a SQL schema?{" "}
          <a href={sqlGuide.path}>Import it into drawDB</a> instead of writing
          the tables by hand.
        </p>
      </TaskStep>
      <FurtherReading
        links={[
          [
            "Mermaid relationship syntax",
            "https://mermaid.js.org/syntax/entityRelationshipDiagram.html",
          ],
          ["Mermaid Live Editor review", "/apps/reviews/mermaid/"],
        ]}
      />
    </TaskGuide>
  );
}
