// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useStorePath } from "./store-site-flag";
import {
  TaskCode,
  TaskGet,
  FurtherReading,
  TaskHero,
  TaskStep,
} from "./task-guide";
import { sqlGuide } from "./task-pages";

const media = "/store-preview/guides/sql-to-er-diagram";
export default function SqlDiagram() {
  const storePath = useStorePath();
  return (
    <>
      <TaskHero app="drawdb" title={sqlGuide.title}>
        An entity relationship (ER) diagram shows how tables connect. Try this{" "}
        <a href={media + "/05.sql"} download>
          sample SQL file
        </a>{" "}
        in{" "}
        <a
          href={storePath("/apps/store/drawdb/")}
          target="_blank"
          rel="noopener noreferrer"
        >
          drawDB
        </a>{" "}
        to see how customers, orders and order items fit together.
      </TaskHero>
      <TaskStep
        title="1. Import the SQL schema"
        src={media + "/step1-import-sql"}
        caption="Look for three tables and two relationships."
      >
        <p>
          For your own project, start with the <code>CREATE TABLE</code>{" "}
          statements. You don’t need customer records or <code>INSERT</code>{" "}
          statements. Include the tables the foreign keys point to and any
          separate <code>ALTER TABLE</code> statements that add foreign keys.
        </p>
        <p>
          In a blank drawDB diagram, choose{" "}
          <strong>File → Import from SQL</strong>, then click{" "}
          <strong>Upload file</strong>.
        </p>
        <TaskGet app="drawdb" />
        <p>
          Click the upload area, select your schema file (
          <strong>05.sql</strong> in the example) and click{" "}
          <strong>Import</strong>. Zoom out and drag the tables apart by their
          headers until you can see both lines.
        </p>
      </TaskStep>
      <TaskStep
        width={656}
        height={496}
        title="2. Trace the foreign keys"
        src={media + "/step2-verify-fk-links"}
        caption="The selected line turns blue. First follow the order to its customer, then the item to its order."
      >
        <p>
          Trace a foreign key from the referencing column to the key it points
          to. In the sample, click the line from <code>orders.customer_id</code>{" "}
          to <code>customers.id</code> to see who placed the order. Then follow{" "}
          <code>order_items.order_id</code> to <code>orders.id</code>. The{" "}
          <strong>1</strong> marks one order. The <strong>n</strong> means many
          items can belong to it.
        </p>
        <p>
          If either line is missing, check the corresponding{" "}
          <code>FOREIGN KEY</code> clause. A column name alone doesn’t define a
          relationship. Look for the first clause in the orders table and the
          second in order_items.
        </p>
        <TaskCode name="foreignKeys" />
      </TaskStep>
      <TaskStep
        title="3. Save and share the diagram"
        src={media + "/step3-export-png"}
        caption="The saved PNG shows all three tables and both relationships."
      >
        <p>
          Choose <strong>File → Save</strong>. Check that{" "}
          <strong>Last saved</strong> updates above the diagram.
        </p>
        <p>
          Leave space around the tables, then choose{" "}
          <strong>File → Export as → PNG</strong>. In the preview, click{" "}
          <strong>Export</strong>, then <strong>Save</strong>.
        </p>
        <p>
          Open the PNG and check all four edges and both relationship lines. If
          a table is cut off, zoom out, center the diagram and export again.{" "}
          <a
            href={media + "/schema.png"}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open the full-size example PNG
          </a>
          .
        </p>
        <p>
          If you also need the SQL, choose <strong>File → Export SQL</strong>.
          Click the blue <strong>Export</strong> button. If a save window opens,
          choose a folder and click <strong>Save</strong>.
        </p>
        <p>
          Open the saved <code>.sql</code> file in a text editor. In our export,
          drawDB put the two foreign keys in <code>ALTER TABLE</code> statements
          at the bottom of the file. Find both <code>REFERENCES</code> clauses
          and compare the table and column names with the example above. A file
          can contain all three tables and still be missing a link.
        </p>
      </TaskStep>
      <FurtherReading
        links={[
          ["SQL dialects and team editing in drawDB", "/apps/reviews/drawdb/"],
          [
            "Write an ER diagram in Markdown",
            "/apps/guides/mermaid-er-diagram/",
          ],
        ]}
      />
    </>
  );
}
