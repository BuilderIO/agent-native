// i18n-raw-literal-disable-file: English editorial guides have no localized route.

import { useLoaderData } from "react-router";

import {
  TaskGuide,
  FurtherReading,
  TaskHero,
  TaskStep,
  TaskCode,
} from "../components/store-site/task-guide";
import { claudeGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: claudeGuide.title + " | Agent-Native" },
  { name: "description", content: claudeGuide.description },
];
const media = "/store-preview/guides/claude-md";
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="claude" title={claudeGuide.title}>
        Put the rules you keep repeating in <code>CLAUDE.md</code> at your
        project root. Pick the example that fits your repo and merge it into the
        file you already have.
      </TaskHero>
      {(
        [
          [
            "Start with a bug fix",
            "This complete file gives a JavaScript team a way to tell whether a fix worked. Replace node --test with the command your project uses.",
            "bugRules",
          ],
          [
            "Check UI changes",
            "Add this section when a design needs to work across screen sizes. Pick widths and content that tend to break your layout.",
            "uiRules",
          ],
          [
            "Plan database changes",
            "Add this section to flag affected code and irreversible data loss before work on a migration starts.",
            "dbRules",
          ],
        ] as const
      ).map(([heading, body, name]) => (
        <section
          key={name}
          className="grid items-start gap-5 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10"
        >
          <div>
            <h2 className="mb-3 text-2xl font-semibold">{heading}</h2>
            <p>{body}</p>
          </div>
          <TaskCode name={name} label="CLAUDE.md" />
        </section>
      ))}
      <TaskStep
        title="Check which instructions loaded"
        width={380}
        height={88}
        src={media + "/context"}
        caption="Look for CLAUDE.md under Memory files. Your token count will vary."
      >
        <p>
          From the project root, run <code>claude</code>. Inside the new
          session, enter <code>/context all</code>. Look under{" "}
          <strong>Memory files</strong> for your project’s{" "}
          <code>CLAUDE.md</code>.
        </p>
        <p>
          The listing confirms the file loaded. Instructions guide Claude’s
          choices but don’t enforce them. Review the actual changes and test
          output.
        </p>
        <p>
          If the file is missing, run <code>pwd</code> in your terminal. Check
          the spelling of <code>CLAUDE.md</code> or{" "}
          <code>.claude/CLAUDE.md</code> and restart Claude from the right
          folder. If the file is a symlink, check that its target opens.
        </p>
        <p>
          Parent instructions load at startup. For a nested folder, ask Claude
          to read a file there and check again. Use <code>/memory</code> to
          distinguish paths with the same filename.
        </p>
        <p>
          If you use <code>AGENTS.md</code>, look for that name too. Depending
          on the version and settings, a parent <code>CLAUDE.md</code> or{" "}
          <code>CLAUDE.local.md</code> can take precedence.
        </p>
      </TaskStep>
      <FurtherReading
        links={[
          [
            "How Claude Code loads project instructions",
            "https://code.claude.com/docs/en/memory#agentsmd",
          ],
          [
            "Compare Claude Code alternatives",
            "/apps/alternatives/claude-code/",
          ],
        ]}
      />
    </TaskGuide>
  );
}
