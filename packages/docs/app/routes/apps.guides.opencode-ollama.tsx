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
import { ollamaGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: ollamaGuide.title + " | Agent-Native" },
  { name: "description", content: ollamaGuide.description },
];
const media = "/store-preview/guides/opencode-ollama/";
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="opencode" title={ollamaGuide.title}>
        <p>
          OpenCode can edit your project with a model that runs on your own
          computer. There are no usage fees, and your code doesn’t go to a
          hosted model. It’s slower than a hosted model, so start with small,
          specific changes.
        </p>
      </TaskHero>
      <TaskStep
        title="1. Download a model in Ollama"
        src={media + "get-model"}
        caption="Bonsai 2 27B selected in Ollama after the download."
      >
        <p>
          Install{" "}
          <a
            href="https://ollama.com/download"
            target="_blank"
            rel="noopener noreferrer"
          >
            Ollama
          </a>{" "}
          and open it. On a Mac with 16 GB of memory, the model that worked best
          for us was Bonsai 2 27B, a 7.6 GB download. Run this in Terminal:
        </p>
        <TaskCode name="ollamaPull" />
        <p>
          Pick a model without <code>:cloud</code> in its name. Those run on
          Ollama’s servers.
        </p>
      </TaskStep>
      <TaskStep
        title="2. Raise the context length to 32k"
        src={media + "context"}
        caption="Moving Context length from 4k to 32k in Ollama’s settings."
      >
        <p>
          Choose <strong>Ollama → Settings…</strong> and drag{" "}
          <strong>Context length</strong> to <strong>32k</strong>. On our 16 GB
          Mac it started at 4k. OpenCode’s own instructions use more than that
          before it reads any of your code, so the model can lose track of what
          you asked.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Turn off the model’s long thinking"
        src={media + "settings-file.webp"}
        alt="The record-shelf project folder with opencode.json beside index.html"
        width={1280}
        height={800}
        caption="Save opencode.json beside your project’s own files."
      >
        <p>
          Bonsai can spend minutes thinking before it edits anything, and
          sometimes it never gets to the edit. Save this as{" "}
          <code>opencode.json</code> in your project folder:
        </p>
        <TaskCode name="ollamaConfig" label="opencode.json" />
        <p>
          You don’t need to restart OpenCode. In version 2.5.1 on a 16 GB M4
          Mac, our example worked in all six tries with thinking off and in
          three of six without this file.
        </p>
      </TaskStep>
      <TaskStep
        title="4. Choose the model in OpenCode"
        src={media + "choose-model"}
        caption="Choosing Bonsai from the Ollama group in OpenCode."
      >
        <TaskGet app="opencode" />
        <p>
          Open your project folder and start a new session. Click the model name
          below the message box. Your downloaded models are at the top of{" "}
          <strong>Select model</strong>, under <strong>Ollama</strong>. Pick
          Bonsai and check that its name now shows below the message box,
          because OpenCode can start on a free hosted model. If the group is
          missing, check that Ollama is open.
        </p>
      </TaskStep>
      <TaskStep
        title="5. Ask for one small change"
        src={media + "request"}
        caption="OpenCode adds the search box with Bonsai. This run took 3 minutes 11 seconds, and we cut the wait."
      >
        <p>
          Say what to change, where it goes and what must stay the same. Local
          models do better when you name the files too. To follow along,
          download the{" "}
          <a download href={media + "record-shelf.zip"}>
            record shelf project
          </a>{" "}
          and send this:
        </p>
        <TaskCode name="ollamaRequest" />
        <p>
          Give it time, even after the files change. OpenCode may keep checking
          its work. Ours took between 2 and 5 minutes, and yours may take
          longer. Start a new session for your next task, because a long chat
          can outgrow the 32k you set in Ollama.
        </p>
      </TaskStep>
      <TaskStep
        title="6. Check the change, then try it"
        src={media + "review"}
        caption="The changed lines in Review, then the new search box in Safari."
      >
        <p>
          Open the side panel and choose <strong>Review</strong> to see which
          lines changed. Your new <code>opencode.json</code> is listed there
          too. Then open <code>index.html</code> in your browser and search for
          “ada”. You should see two records and the count should match.
        </p>
        <p>
          Don’t like the result? Type <code>/undo</code> and pick it from the
          menu to take back the last request and its edits.
        </p>
      </TaskStep>
      <TaskStep
        title="If the model gets stuck"
        src={media + "retry"}
        caption="Stopping a request partway, then taking back its edits with /undo."
      >
        <p>
          Click <strong>Stop</strong>, then open <strong>Review</strong> to see
          any half-finished edits. To take them back, type <code>/undo</code>{" "}
          and pick <strong>/undo</strong> from the menu that appears. In our
          test, this removed the model’s edits and kept a change we had made
          ourselves in the same file.
        </p>
        <p>
          Start a new session and try a smaller request. If a new session seems
          frozen, check that an older one isn’t still running. It can keep the
          new request waiting.
        </p>
      </TaskStep>
      <TaskStep
        title="Prefer the terminal?"
        src={media + "terminal"}
        caption="Filtering past the cloud suggestions to open OpenCode with Bonsai."
      >
        <p>With Ollama open, run this in your project folder:</p>
        <TaskCode name="ollamaLaunch" />
        <p>
          The first suggestions are cloud models, so don’t press Enter yet. Type{" "}
          <code>bonsai</code>, then press Enter. OpenCode opens with the model’s
          name below the message box. If you see “could not read OpenCode
          configuration”, quit any other copy of OpenCode and try again.
        </p>
        <p>
          This opened OpenCode 2.7.0 for us, and it read the same settings file.
          It was less reliable than the desktop app, though. Without the file,
          the request worked in two of three tries. Our one try with it took 10
          minutes and left a typo that broke the page, so check the result in
          your browser before you keep it.
        </p>
      </TaskStep>
      <FurtherReading
        links={[
          ["Compare OpenCode and Pi", "/apps/guides/opencode-vs-pi/"],
          ["Read our OpenCode review", "/apps/reviews/opencode/"],
        ]}
      />
    </TaskGuide>
  );
}
