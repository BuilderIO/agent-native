// i18n-raw-literal-disable-file: English editorial guides have no localized route.

import { useLoaderData } from "react-router";

import {
  TaskGuide,
  FurtherReading,
  TaskHero,
  TaskStep,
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
        If Claude Code seems to miss a project rule, check which instructions it
        loaded before you rewrite the rule.
      </TaskHero>
      <TaskStep
        title="Check your project instructions"
        width={760}
        height={380}
        src={media + "/B12-1"}
        caption="The example project’s CLAUDE.md lists the test command."
      >
        <p>
          Open <code>CLAUDE.md</code> in your project root. Pick a rule to
          check. If the file is missing, create it and save a short instruction
          with your test command.
        </p>
        <p>
          For example, the Node project in the video says “Run{" "}
          <code>node --test</code> after every edit to <code>src/</code>.” Use
          your own command and folder.
        </p>
      </TaskStep>
      <section className="grid gap-6 py-6 md:grid-cols-2">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Check a new session</h2>
          <p>
            From the project root, run <code>claude</code>. Inside the new
            session, enter <code>/context all</code>. Look under{" "}
            <strong>Memory files</strong> for your project’s{" "}
            <code>CLAUDE.md</code>.
          </p>
          <p>
            If it’s missing, check the filename and the folder you started in.
            The listing confirms that the file loaded. Check the next change
            separately to see whether Claude followed your rule.
          </p>
        </div>
        <figure>
          <img
            loading="lazy"
            decoding="async"
            className="h-auto w-full max-w-[392px]"
            width={392}
            height={84}
            src={media + "/B12-2-context-still.webp"}
            alt="Memory files lists CLAUDE.md with 173 tokens."
          />
          <figcaption className="mt-2 text-sm">
            The token count depends on your file.
          </figcaption>
        </figure>
      </section>
      <FurtherReading
        links={[
          [
            "How Claude Code loads project instructions",
            "https://code.claude.com/docs/en/memory",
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
