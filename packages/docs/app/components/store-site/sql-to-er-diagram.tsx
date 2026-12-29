// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useStorePath } from "./store-site-flag";
import { TaskGet, TaskHero, TaskStep } from "./task-guide";
import { sqlGuide } from "./task-pages";

const media = "/store-preview/guides/sql-to-er-diagram";
export default function SqlDiagram() {
  const storePath = useStorePath();
  return (
    <>
      <TaskHero app="drawdb" title={sqlGuide.title}>
        An entity relationship (ER) diagram shows how tables connect. Open this{" "}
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
          In a blank drawDB diagram, choose{" "}
          <strong>File → Import from SQL</strong>, then click{" "}
          <strong>Upload file</strong>.
        </p>
        <TaskGet app="drawdb" />
        <p>
          Click the upload area, select <strong>05.sql</strong> and click{" "}
          <strong>Import</strong>. Zoom out and drag the tables apart by their
          headers until you can see both lines.
        </p>
      </TaskStep>
      <TaskStep
        width={656}
        height={496}
        title="2. Follow both foreign keys"
        src={media + "/step2-verify-fk-links"}
        caption="The selected line turns blue. First follow the order to its customer, then the item to its order."
      >
        <p>
          Start at <code>order_items</code>. Each item belongs to one order, but
          several items can share the same <code>order_id</code>. That’s what
          the <strong>1</strong> and <strong>n</strong> at the ends of the line
          mean.
        </p>
        <p>
          Click each line. <code>order_items.order_id</code> points to{" "}
          <code>orders.id</code>. Follow <code>orders.customer_id</code> to{" "}
          <code>customers.id</code> to see which customer placed that order.
        </p>
        <p>
          If either line is missing, check the corresponding{" "}
          <code>FOREIGN KEY</code> clause. A column name alone doesn’t define a
          relationship. Look for the first clause in the orders table and the
          second in order_items.
        </p>
        <pre className="whitespace-pre-wrap rounded-lg bg-black/5 p-3 text-sm">
          <code>
            {
              "FOREIGN KEY (customer_id)\n  REFERENCES customers(id)\n\nFOREIGN KEY (order_id)\n  REFERENCES orders(id)"
            }
          </code>
        </pre>
        <p>
          For your own project, start with the <code>CREATE TABLE</code>{" "}
          statements. You don’t need customer records or <code>INSERT</code>{" "}
          statements. Include the tables the foreign keys point to and any
          separate <code>ALTER TABLE</code> statements that add foreign keys.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Save the diagram and export the SQL"
        src={media + "/step3-save-export"}
        caption="Check the SQL for all three tables in the preview before you export."
      >
        <p>
          Choose <strong>File → Save</strong>. Check that{" "}
          <strong>Last saved</strong> updates above the diagram.
        </p>
        <p>
          To save the SQL separately, choose <strong>File → Export SQL</strong>.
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
      <p className="py-8">
        For more on SQL dialects, PostgreSQL views and team editing, read our{" "}
        <a href={storePath("/apps/reviews/drawdb/")}>drawDB review</a>.
      </p>
    </>
  );
}
