import { useLoaderData } from "react-router";

// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import {
  TaskGuide,
  FurtherReading,
  TaskHero,
  TaskStep,
  TaskGet,
  TaskCode,
  TaskStill,
} from "../components/store-site/task-guide";
import { piGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: piGuide.title + " | Agent-Native" },
  { name: "description", content: piGuide.description },
];
const media = "/store-preview/guides/opencode-vs-pi/";
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="opencode" title={piGuide.title}>
        <strong>Choose OpenCode</strong> if you want to inspect changes beside
        the chat and undo a bad edit. <strong>Choose Pi</strong> if you want to
        start with a small terminal toolkit and add features with short
        extensions. You can also branch a conversation while keeping your edits.
      </TaskHero>
      <table className="w-full table-fixed text-left text-sm sm:text-base [&_tr]:border-b [&_tr]:border-[var(--b-border-subtle)] [&_th]:py-3 [&_td]:py-3 [&_td]:ps-2">
        <thead>
          <tr>
            <th scope="col">Task</th>
            <th className="ps-2" scope="col">
              OpenCode
            </th>
            <th className="ps-2" scope="col">
              Pi
            </th>
          </tr>
        </thead>
        <tbody>
          {[
            [
              "Go back a turn",
              "/undo can restore files in Git",
              "/tree keeps file edits",
            ],
            ["Plan first", "Switch to Plan", "Add a planning extension"],
            [
              "Delegate work",
              "Built-in helper agents",
              "Add a subagent extension",
            ],
            [
              "Ask before running commands",
              "Set a permission rule",
              "Use an extension",
            ],
            ["Pick an interface", "Terminal or graphical app", "Terminal"],
            [
              "Use a Claude subscription",
              "Yes, through Claude Code",
              "Not on Pi’s list of plans",
            ],
          ].map(([task, oc, pi]) => (
            <tr key={task}>
              <th className="font-medium" scope="row">
                {task}
              </th>
              <td>{oc}</td>
              <td>{pi}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <section className="grid max-w-3xl gap-4 py-8">
        <h2 className="text-2xl font-semibold">
          What happens to your files when you go back?
        </h2>
        <p>
          <strong>OpenCode restored the file.</strong> We ran <code>/undo</code>{" "}
          and the last prompt returned to the input box. The original text was
          back on disk and Git showed no changes.
        </p>
        <p>
          <strong>Pi kept the edit.</strong> We opened <code>/tree</code> and
          selected the earlier prompt. The conversation moved back, but the file
          kept the new text. That’s useful when you want to try a different
          follow-up on the same code.
        </p>
        <p>
          We checked this on a Mac with OpenCode 2.5.1 and Pi 1.12.0 in the
          terminal. Each agent replaced “initial” with “updated-by-agent” in{" "}
          <code>hello.txt</code> in its own copy of the same Git project. On
          December 29, <code>/undo</code> also restored the file in OpenCode
          2.7.0.
        </p>
        <p>
          Commit work you want to keep first. OpenCode relies on{" "}
          <a
            className="underline"
            target="_blank"
            rel="noopener noreferrer"
            href="https://opencode.ai/docs/snapshots/"
          >
            Git snapshots
          </a>
          . They skip ignored files, new files over 2 MiB and files outside the
          active folder. Undo can overwrite later edits and can’t reverse a
          database change.
        </p>
      </section>
      <section className="grid max-w-3xl gap-4 py-8">
        <h2 className="text-2xl font-semibold">
          What do OpenCode and Pi cost?
        </h2>
        <p>
          <strong>Both apps are free.</strong> You pay for the AI model, unless
          you run one on your own computer. These are the plans each maker
          listed on December 29, 2026. We haven’t tested signing in with them.
        </p>
        <ul className="list-disc space-y-3 ps-5">
          <li>
            <strong>ChatGPT:</strong> OpenCode lists{" "}
            <a
              className="underline"
              href="https://opencode.ai/docs/providers/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Plus and Pro
            </a>
            . Pi lists{" "}
            <a
              className="underline"
              href="https://docs.earendil.com/pi/latest/subscriptions"
              target="_blank"
              rel="noopener noreferrer"
            >
              Go, Plus, Pro and Business
            </a>
            . What you use counts toward your plan’s limits.
          </li>
          <li>
            <strong>Claude:</strong> OpenCode can use your subscription{" "}
            <a
              className="underline"
              href="https://opencode.ai/docs/claude-agent/"
              target="_blank"
              rel="noopener noreferrer"
            >
              through Claude Code
            </a>
            , which you install and sign in to first. Pi doesn’t list Claude
            subscriptions. It accepts an{" "}
            <a
              className="underline"
              href="https://docs.earendil.com/pi/latest/providers"
              target="_blank"
              rel="noopener noreferrer"
            >
              Anthropic API key
            </a>
            , which is billed by use.
          </li>
          <li>
            <strong>OpenCode Go:</strong>{" "}
            <a
              className="underline"
              href="https://opencode.ai/docs/console/go/"
              target="_blank"
              rel="noopener noreferrer"
            >
              $10 a month
            </a>{" "}
            for a set of open models, or $40 for Go Plus with higher limits. Tax
            may be extra. You can also{" "}
            <a
              className="underline"
              href="https://opencode.ai/docs/console/harnesses/pi/"
              target="_blank"
              rel="noopener noreferrer"
            >
              use it in Pi
            </a>
            .
          </li>
        </ul>
      </section>
      <TaskStep
        title="Use OpenCode with a local model"
        src={media + "opencode-gui-setup"}
        width={400}
        height={116}
        caption="Choose llama3.2:3b under Ollama in the model picker."
      >
        <p>
          Get OpenCode through Agent-Native for the graphical app. It starts
          with a fresh profile. With{" "}
          <a
            className="underline"
            href="https://ollama.com/download"
            target="_blank"
            rel="noopener noreferrer"
          >
            Ollama
          </a>{" "}
          running, use <code>ollama pull llama3.2:3b</code> in Terminal to
          download a small model for learning the controls. OpenCode found ours
          automatically. This model made mistakes on both tasks below.
        </p>
        <TaskGet app="opencode" />
        <p>
          Click <strong>Add project</strong>, choose a Git folder and click{" "}
          <strong>Select folder</strong>. Start a <strong>New session</strong>.{" "}
          <strong>Before typing anything</strong>, open the model picker below
          the prompt and choose your Ollama model. Our session started with a
          hosted model selected.
        </p>
      </TaskStep>
      <TaskStep
        title="Review changes on disk and undo a bad edit"
        src={media + "opencode-gui-edit-undo"}
        width={564}
        height={188}
        caption="OpenCode replaced two lines with one. Red shows what it removed."
      >
        <p>
          We asked for one extra line in <code>hello.txt</code>. When we clicked{" "}
          <strong>Toggle review</strong> and opened the file, we saw that the
          model had replaced both existing lines.
        </p>
        <p>
          We typed <code>/undo</code> and pressed <kbd>Return</kbd>. Git showed
          the original file was back, even though Review still showed the old
          changes. If that happens, open the file in your editor and run{" "}
          <code>git diff</code> in the project folder.
        </p>
      </TaskStep>
      <section className="grid gap-6 border-t border-[var(--b-border-subtle)] py-8">
        <h2 className="text-2xl font-semibold">
          How do you make each agent ask before running commands?
        </h2>
        <p className="max-w-3xl">
          With the default settings, neither agent asked before it changed{" "}
          <code>hello.txt</code>. Both also ran our tests without asking when we
          started them with a single command. We tested the examples below in
          the terminal on a Mac. They add a prompt for shell commands only. Both
          agents can still edit files without asking, so commit your work first.
        </p>
        <div className="grid items-start gap-6 md:grid-cols-2">
          <div className="grid min-w-0 gap-4">
            <h3 className="text-xl font-semibold">
              OpenCode uses a project rule
            </h3>
            <p>
              Save this as <code>opencode.jsonc</code> in the project root and
              restart OpenCode. If you already have a permissions list, keep it.
              Insert the shell rule after any general <code>*</code> rule and
              before more specific shell rules. The{" "}
              <a
                href="https://opencode.ai/docs/permissions/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                last matching rule wins
              </a>
              . Putting this rule last could turn a blocked command into one you
              can approve. Keep existing blocks in place.
            </p>
            <TaskStill
              src={media + "opencode-choice.webp"}
              width={568}
              height={216}
              alt="OpenCode highlights Reject for touch denied-proof.txt"
              caption="Allow once is selected first. To decline, move to Reject before pressing Return."
            />
          </div>
          <TaskCode name="askOpenCode" label="opencode.jsonc" />
        </div>
        <div className="grid items-start gap-6 md:grid-cols-2">
          <div className="grid min-w-0 gap-4">
            <h3 className="text-xl font-semibold">Pi uses a short extension</h3>
            <p>
              Save this as{" "}
              <code className="break-words">
                ~/.pi/agent/extensions/ask-first.ts
              </code>{" "}
              and run <code>/reload</code> in Pi. This location applies to all
              your Pi projects. Read extensions before installing them because
              they run with your account’s access.
            </p>
            <p>
              This extension checks only Pi’s bash tool. It shows the command
              before Pi runs it. Without an interactive prompt it blocks the
              command.
            </p>
            <TaskStill
              src={media + "pi-choice.webp"}
              width={412}
              height={172}
              alt="Pi asks whether to run touch denied-proof.txt with No selected"
              caption="Choose No to block the command."
            />
          </div>
          <TaskCode name="askPi" label="ask-first.ts" />
        </div>
        <p className="max-w-3xl">
          In OpenCode, stay in the project where you saved{" "}
          <code>opencode.jsonc</code>. In Pi, open an empty folder. Check that
          neither <code>denied-proof.txt</code> nor{" "}
          <code>approved-proof.txt</code> exists before you start.
        </p>
        <p className="max-w-3xl">
          On a Mac, ask the agent to run <code>touch denied-proof.txt</code>{" "}
          with its shell tool and decline. Then ask it to run{" "}
          <code>touch approved-proof.txt</code> and approve once. Check the
          folder. Only <code>approved-proof.txt</code> should appear. That’s
          what we saw in both projects, even though the model in Pi reported an
          error for the command we declined.
        </p>
        <p className="max-w-3xl">
          To undo the customization, remove the rule you added and restart
          OpenCode, or move <code>ask-first.ts</code> out of the extensions
          folder and run <code>/reload</code> in Pi.
        </p>
      </section>
      <section className="grid max-w-3xl gap-4 py-8">
        <h2 className="text-2xl font-semibold">
          Can they finish a coding task with a small local model?
        </h2>
        <p>
          <strong>Neither agent finished our parser change.</strong> We asked
          each to add weeks and days to a duration parser, update the tests and
          run them. We tried once with Llama 3.2 3B and once with Qwen3 8B per
          agent, with thinking off. All four runs left the files untouched. The
          input “1w 2d” should return 777,600 seconds. It still caused an error.
        </p>
        <p>
          With Qwen, both agents said they’d finished. The old tests passed
          because the code hadn’t changed. One test still required the parser to
          reject “10w”. Check <code>git diff</code> for the new tests before
          trusting a passing result.
        </p>
        <p>
          <a
            className="underline"
            href={media + "parser-comparison.zip"}
            download
          >
            Download the parser, prompt and 15 checks
          </a>
          . You’ll need Node.js. Give each agent a fresh copy of the parser
          folder. After inspecting the edits, run <code>node verify.mjs</code>{" "}
          beside the README. The original passes 10 checks. Look for 15 and
          check that the agent added tests of its own.
        </p>
        <h2 className="mt-5 text-2xl font-semibold">
          Does Pi use fewer tokens?
        </h2>
        <p>
          <strong>Yes, on the edit both agents finished.</strong> For the simple
          file edit with Llama 3.2 3B, Ollama reported 2,049 tokens in total for
          Pi and 6,544 for OpenCode. Pi described four tools to the model and
          OpenCode described twelve. The first coding requests used 1,297 and
          4,376 input tokens respectively. Totals include OpenCode’s separate
          title request.
        </p>
        <p>
          The parser results are harder to compare because neither agent
          finished. With Qwen, Pi used 4,483 tokens and OpenCode used 10,675.
          With Llama, Pi used 5,545 and OpenCode used 5,408. OpenCode stopped
          after one coding request without using a tool, while Pi made four
          requests and attempted an edit.
        </p>
      </section>
      <FurtherReading
        links={[
          ["OpenCode review", "/apps/reviews/opencode/"],
          ["Install OpenCode in the terminal", "https://opencode.ai/docs/"],
          [
            "Install Pi and explore extensions",
            "https://github.com/earendil-works/pi/tree/main/packages/coding-agent",
          ],
        ]}
      />
    </TaskGuide>
  );
}
