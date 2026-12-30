// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import { ReviewMods } from "../components/store-site/store-mods";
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
      <TaskHero
        app="opencode"
        title={ollamaGuide.title}
        clip={{
          title: "Using a local model",
          src: media + "hero",
          width: 1000,
          height: 660,
          caption:
            "Bonsai answering in OpenCode, in real time. The model was already loaded, so your first message will take longer.",
        }}
      >
        <p>
          Pick a model you’ve downloaded in Ollama, and OpenCode can use it to
          edit your project. With the local model selected, the model runs on
          your computer without per-request fees.
        </p>
      </TaskHero>
      <TaskStep
        title="1. Download a model in Ollama"
        src={media + "get-model"}
        width={840}
        height={440}
        caption="Once the download finishes, you can also find Bonsai in Ollama’s model menu."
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
          for us was Bonsai 2 27B, a 7.6 GB download. Run this in Terminal to
          download it:
        </p>
        <TaskCode name="ollamaPull" />
        <p>
          When it finishes, <code>ollama list</code> should show{" "}
          <code>bonsai-2:27b</code>. If you pick another model, avoid names with{" "}
          <code>:cloud</code>. Those run on Ollama’s servers.
        </p>
      </TaskStep>
      <TaskStep
        title="2. Raise the context length to 32k"
        src={media + "context"}
        width={940}
        height={448}
        caption="Moving Context length from 4k to 32k in Ollama’s settings."
      >
        <p>
          Choose <strong>Ollama → Settings…</strong> and drag{" "}
          <strong>Context length</strong> to <strong>32k</strong>. On our 16 GB
          Mac it started at 4k. OpenCode’s own instructions use more than that
          before it reads any of your code, so the model can lose track of what
          you asked.
        </p>
        <p>
          After your first message in OpenCode, run <code>ollama ps</code>. It
          should show 32768 under Context. OpenCode’s menu may say 262K, but
          that’s the most the model supports, not what Ollama loaded.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Get OpenCode and choose the model"
        src={media + "install"}
        width={956}
        height={602}
        caption="Getting OpenCode in Agent-Native. It took about 6 seconds, and part of the wait is cut."
      >
        <TaskGet app="opencode" />
        <p>
          Open your project folder and start a new session. Click the model name
          below the message box. Your downloaded models are at the top of{" "}
          <strong>Select model</strong>, under <strong>Ollama</strong>. Pick
          Bonsai and check that the message box now says{" "}
          <strong>Ollama / bonsai-2:27b</strong>, because OpenCode can start on
          a free hosted model. If the group is missing, check that Ollama is
          open.
        </p>
      </TaskStep>
      <TaskStep
        title="4. Turn off the model’s long thinking"
        src={media + "settings-file.webp"}
        alt="The record-shelf project folder with opencode.json beside index.html"
        width={696}
        height={176}
        caption="Save opencode.json beside your project’s own files."
      >
        <p>
          Commit your work in Git first. OpenCode needs a Git project to show
          and undo changes.
        </p>
        <p>
          Bonsai can spend minutes thinking before it edits anything, and
          sometimes it never gets to the edit. Save this as{" "}
          <code>opencode.json</code> in your project folder:
        </p>
        <TaskCode name="ollamaConfig" label="opencode.json" />
        <p>
          If you already have that file, add the <code>provider</code> part to
          it. If you chose another model, use its name from{" "}
          <code>ollama list</code>. You don’t need to restart OpenCode. With
          thinking off, our edits finished in a few minutes. Without this file,
          some got stuck.
        </p>
      </TaskStep>
      <TaskStep
        title="5. Ask for one small change"
        src={media + "request"}
        width={980}
        height={650}
        caption="OpenCode adds the search box with Bonsai. The wait of about 3½ minutes is cut."
      >
        <p>
          Say what to change, where it goes and what must stay the same. Local
          models do better when you name the files too. This is what we sent for
          a small web page:
        </p>
        <TaskCode name="ollamaRequest" />
        <p>
          Give it time, even after the files change. OpenCode may keep checking
          its work. Small edits took us a few minutes. Start a new session for
          your next task, because a long chat can outgrow the 32k you set in
          Ollama.
        </p>
      </TaskStep>
      <TaskStep
        title="6. Check the change, then try it"
        src={media + "review"}
        width={1280}
        height={752}
        caption="Review lists each changed file and its new lines."
      >
        <p>
          Open the side panel and choose <strong>Review</strong> to see which
          lines changed. Your new <code>opencode.json</code> is listed there
          too. Then run your project and try the change yourself. A local model
          can say it’s finished when the page is broken.
        </p>
        <p>
          Don’t like the result? Use <code>/undo</code> as shown below, then
          check your files.
        </p>
      </TaskStep>
      <TaskStep
        title="If the model gets stuck"
        src={media + "retry"}
        width={1280}
        height={752}
        caption="Stopping a request partway, then taking back its edits with /undo."
      >
        <p>
          Click <strong>Stop</strong>, then open <strong>Review</strong> to see
          any half-finished edits. To take them back, type <code>/undo</code>{" "}
          and pick <strong>/undo</strong> from the menu that appears. OpenCode
          says <strong>Reverted</strong> and puts your request back in the
          message box. In our test, a change we had made ourselves in the same
          file stayed. Review may still show the old lines, so check the files
          themselves before you go on.
        </p>
        <p>
          If you try again, use a new session and a smaller request. If it seems
          frozen, check that an older one isn’t still running. It can keep the
          new request waiting.
        </p>
      </TaskStep>
      <TaskStep
        title="Prefer the terminal?"
        src={media + "terminal"}
        width={1092}
        height={626}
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
          It reads the same settings file. One of our tries here left a typo
          that broke the page, so test the result before you keep it.
        </p>
      </TaskStep>
      <details className="mb-8 rounded-xl border border-[var(--b-border-subtle)] p-5 text-sm">
        <summary className="cursor-pointer font-semibold">
          Try our example, and how we tested
        </summary>
        <div className="mt-4 grid max-w-[78ch] gap-3 text-[var(--b-text-secondary)] [&_a]:underline!">
          <p>
            Download the{" "}
            <a download href={media + "record-shelf.zip"}>
              record shelf project
            </a>
            . In its folder, run this so OpenCode can show and undo the changes:
          </p>
          <TaskCode name="ollamaGit" />
          <p>
            Open the folder in OpenCode and send the request from step 5. Open{" "}
            <code>index.html</code> in your browser and search for “ada”. You
            should see two records, and the count should match.
          </p>
          <p>
            We sent that request on Macs with an M4 chip and 16 GB of memory,
            using Ollama 0.40.26 with a 32k context length, and stopped each try
            after 15 minutes. In the desktop app (OpenCode 2.5.1), it worked in
            all seven tries with thinking off, taking between 2 and 5 minutes.
            The first five kept the settings in OpenCode’s own config folder.
            The last two used the file in the project folder, exactly as in step
            4. Without the settings it worked in three of six. One of those
            failures was a retry, and its log didn’t record the context length.
          </p>
          <p>
            In the terminal, which opened a newer version (OpenCode 2.7.0), it
            worked in two of three tries without the file. We tried it once with
            the file, and the finished edit had a syntax error. One try can’t
            show whether the version, the setting or the model was the cause.
          </p>
        </div>
      </details>
      <ReviewMods
        appId="opencode"
        name="OpenCode"
        prompt="Show the model name and how long each request took under every OpenCode reply, so I can compare local models."
      />
      <FurtherReading
        links={[
          ["Compare OpenCode and Pi", "/apps/guides/opencode-vs-pi/"],
          ["Pick OpenCode plugins", "/apps/guides/opencode-plugins/"],
          ["Read our OpenCode review", "/apps/reviews/opencode/"],
        ]}
      />
    </TaskGuide>
  );
}
