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
// Preserve the exact template bytes, including the date placeholder in YAML.
const template =
  "---\ndate: {{date}}\ntype: build-log\n---\n\n# Build Log {{date}}\n\n## Focus\n- \n\n## Decisions\n| Decision | Why | Revisit if |\n| --- | --- | --- |\n|  |  |  |\n\n## Next experiment\n- Hypothesis: \n- Smallest test: \n- Stop condition: \n\n## Open questions\n- \n";
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero title={obsidianGuide.title}>
        Pick up where you left off yesterday. This template gives each day’s
        note a place for decisions, open questions and the next experiment. Set
        it up once, then open today’s note with one command.
      </TaskHero>
      <TaskStep
        title="1. Start with a ready-made template"
        src={media + "/B08-1"}
        caption="Open the template to see where the date will go."
      >
        <p>
          <strong>Trying this in a separate vault?</strong> Unzip the{" "}
          <a href={media + "/build-log-vault.zip"} download>
            sample vault
          </a>
          . In the <a href="https://obsidian.md/download">Obsidian</a> vault
          switcher, choose <strong>Open folder as vault</strong> and select{" "}
          <code>build-log-vault</code>.
        </p>
        <p>
          <strong>Already have a vault?</strong> Save{" "}
          <a
            href={
              "data:text/markdown;charset=utf-8," + encodeURIComponent(template)
            }
            download="daily-build-log.md"
          >
            daily-build-log.md
          </a>{" "}
          in your templates folder under an unused name. If you already have a
          daily template, copy the sections you want into it and keep your
          current settings.
        </p>
        <p>
          In the sample, <code>templates/</code> holds the reusable note and{" "}
          <code>logs/</code> holds each day’s copy. Add “What’s blocking the
          release?” under <strong>Open questions</strong> in the template. It
          will appear in future notes.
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
          In the sample vault, under{" "}
          <strong>Settings → Templates → Template folder location</strong>, type{" "}
          <code>templates</code> and click the matching suggestion.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Connect Daily notes to the template"
        src={media + "/B08-3"}
        caption="New notes go in logs. The template stays in its own folder."
      >
        <p>
          Open <strong>Settings → Daily notes</strong>. These paths are for the
          sample vault. Click the matching suggestion for each path. In your own
          vault, use your folders and template filename.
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
          Record a decision and how you’ll test it. For example, try this
          checkout experiment in your own log.
        </p>
        <ul className="list-disc pl-5">
          <li>
            <strong>Hypothesis:</strong> The new checkout is slower on mobile.
          </li>
          <li>
            <strong>Smallest test:</strong> Time the same purchase on a phone
            and a laptop.
          </li>
        </ul>
        <p>
          Open another note and run the command again. Your edits should still
          be there. Obsidian reopens an existing daily note without applying the
          template again.
        </p>
      </TaskStep>
      <p>
        We used Obsidian 1.16.2. You can also use the same vault to{" "}
        <a href={mermaidGuide.path}>preview a Mermaid database diagram</a>.
      </p>
    </TaskGuide>
  );
}
