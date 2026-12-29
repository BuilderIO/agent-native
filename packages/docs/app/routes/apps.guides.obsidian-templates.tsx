// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  TaskGuide,
  FurtherReading,
  TaskHero,
  TaskCode,
  TaskStep,
} from "../components/store-site/task-guide";
import { obsidianGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: obsidianGuide.title + " | Agent-Native" },
  { name: "description", content: obsidianGuide.description },
];
const media = "/store-preview/guides/obsidian-templates";
// Preserve the exact template bytes, including the date placeholder in YAML.
const template =
  '---\ndate: "{{date}}"\ntype: build-log\n---\n\n# Build Log {{date}}\n\n## Focus\n- \n\n## Decisions\n| Decision | Why | Revisit if |\n| --- | --- | --- |\n|  |  |  |\n\n## Next experiment\n- Hypothesis: \n- Smallest test: \n- Stop condition: \n\n## Open questions\n- \n';
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="obsidian" title={obsidianGuide.title}>
        Pick up where you left off yesterday. This template gives each day’s
        note a place for decisions, open questions and the next experiment. Set
        it up once, then open today’s note with one command.
      </TaskHero>
      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2">
        <div className="grid gap-4">
          <h2 className="text-2xl font-semibold">1. Choose a note to reuse</h2>
          <p>
            Open your existing Obsidian vault. In your daily template, add a
            question you want to answer each day, such as “What’s blocking the
            release?” under <strong>Open questions</strong>. Keep your other
            sections.
          </p>
          <p>
            If you don’t have a template yet, create a note with headings for
            decisions, questions and your next experiment. Or save{" "}
            <a
              href={
                "data:text/markdown;charset=utf-8," +
                encodeURIComponent(template)
              }
              download="daily-build-log.md"
            >
              daily-build-log.md
            </a>{" "}
            under an unused name in your templates folder.
          </p>
          <p>
            If daily notes already use your template, keep your settings and
            skip to step 4.
          </p>
          <p>
            In the note’s source, put the date placeholder in double quotes
            inside the properties block. This keeps it valid YAML before
            Obsidian fills in the date.
          </p>
        </div>
        <TaskCode name="dailyDate" label="daily-build-log.md" />
      </section>
      <TaskStep
        width={676}
        height={520}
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
          , choose your existing template folder. The video uses{" "}
          <code>templates</code>.
        </p>
      </TaskStep>
      <TaskStep
        width={676}
        height={520}
        title="3. Connect Daily notes to the template"
        src={media + "/B08-3"}
        caption="New notes go in logs. The template stays in its own folder."
      >
        <p>
          Open <strong>Settings → Daily notes → Template file location</strong>.
          Start typing the note’s name and select the specific note from the
          suggestions. In the video it’s <code>templates/daily-build-log</code>.
        </p>
        <p>
          Keep your existing <strong>New file location</strong> and{" "}
          <strong>Date format</strong>. The example saves each day’s copy in{" "}
          <code>logs</code> with a <code>YYYY-MM-DD</code> filename.
        </p>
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
        caption="Add a hypothesis and a small test to the dated note."
      >
        <p>
          Press <kbd>Command+P</kbd> on a Mac or <kbd>Ctrl+P</kbd> on Windows
          and run <strong>Daily notes: Open today’s daily note</strong>. If
          today’s note already exists, the template won’t change it. Check the
          new sections when you create the next daily note.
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
        Prefer a separate practice vault? Unzip{" "}
        <a href={media + "/build-log-vault.zip"} download>
          the sample vault
        </a>
        , choose <strong>Open folder as vault</strong> in Obsidian and select{" "}
        <code>build-log-vault</code>. The <code>templates</code> folder holds
        the reusable note. Use <code>logs</code> for daily copies. We used
        Obsidian 1.16.2.{" "}
      </p>
      <FurtherReading
        links={[
          [
            "Daily notes in Obsidian",
            "https://help.obsidian.md/plugins/daily-notes",
          ],
          ["Template variables", "https://help.obsidian.md/plugins/templates"],
        ]}
      />
    </TaskGuide>
  );
}
