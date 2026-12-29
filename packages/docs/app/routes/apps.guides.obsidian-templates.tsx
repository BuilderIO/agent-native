// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  TaskGuide,
  TaskHero,
  TaskStep,
} from "../components/store-site/task-guide";
import {
  obsidianGuide,
  mermaidGuide,
} from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: obsidianGuide.title + " | Agent-Native" },
  { name: "description", content: obsidianGuide.description },
];
const media = "/store-preview/guides/obsidian-templates";
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero title={obsidianGuide.title}>
        Start each day with a dated note for decisions, open questions and your
        next experiment. Try it in a separate{" "}
        <a href="https://obsidian.md/download">Obsidian</a> vault so your own
        notes stay untouched.
      </TaskHero>
      <TaskStep
        title="1. Open the sample vault"
        src={media + "/B08-1"}
        caption="Open the template to see where the date will go."
      >
        <p>
          Download and unzip the{" "}
          <a href={media + "/build-log-vault.zip"} download>
            build log vault
          </a>
          . In Obsidian’s vault switcher, choose{" "}
          <strong>Open folder as vault</strong> and select{" "}
          <code>build-log-vault</code>.
        </p>
        <p>
          In the file explorer, look for <code>logs</code> and{" "}
          <code>templates/daily-build-log.md</code>. The template uses{" "}
          <code>{"{{date}}"}</code> twice, once in the note’s properties and
          once in the heading.
        </p>
      </TaskStep>
      <TaskStep
        title="2. Choose the template folder"
        src={media + "/B08-2"}
        caption="Templates looks in the templates folder for reusable notes."
      >
        <p>
          Open <strong>Settings → Core plugins</strong>. Make sure{" "}
          <strong>Templates</strong> and <strong>Daily notes</strong> are on.
          Both come with Obsidian.
        </p>
        <p>
          Under <strong>Settings → Templates → Template folder location</strong>
          , type <code>templates</code> and click the matching suggestion.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Connect Daily notes to the template"
        src={media + "/B08-3"}
        caption="New notes go in logs. The template stays in its own folder."
      >
        <p>
          Open <strong>Settings → Daily notes</strong>. Click the matching
          suggestion for each path.
        </p>
        <ul className="list-disc pl-5">
          <li>
            <strong>New file location</strong> → <code>logs</code>
          </li>
          <li>
            <strong>Template file location</strong> →{" "}
            <code>templates/daily-build-log</code>
          </li>
          <li>
            <strong>Date format</strong> → <code>YYYY-MM-DD</code>
          </li>
        </ul>
        <p>
          If you see “Template file &quot;templates&quot; not found”, you chose
          the folder. Select the file inside it, then try opening today’s note
          again.
        </p>
      </TaskStep>
      <TaskStep
        title="4. Create today’s log"
        width={760}
        height={700}
        src={media + "/B08-4"}
        caption="Open today’s log from the command palette, then add a hypothesis and a small test."
      >
        <p>
          Press <strong>Command+P</strong> on a Mac or <strong>Ctrl+P</strong>{" "}
          on Windows and run{" "}
          <strong>Daily notes: Open today’s daily note</strong>. Look in{" "}
          <code>logs</code> for today’s date. The heading should include the
          same date.
        </p>
        <p>
          Record a decision and how you’ll test it. For example, if a shared
          template saves setup time, can you start tomorrow’s log with one
          command?
        </p>
        <p>
          Open another note and run the command again. Your edits should still
          be there. To add a recurring question like “What blocked the build?”,
          edit the template. That changes future logs and leaves existing ones
          alone.
        </p>
      </TaskStep>
      <p>
        We used Obsidian 1.16.2. You can also use the same vault to{" "}
        <a href={mermaidGuide.path}>preview a Mermaid database diagram</a>.
      </p>
    </TaskGuide>
  );
}
