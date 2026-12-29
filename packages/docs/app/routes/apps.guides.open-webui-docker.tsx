// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  FurtherReading,
  TaskCode,
  TaskGuide,
  TaskGet,
  TaskHero,
  TaskStep,
} from "../components/store-site/task-guide";
import { dockerGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: dockerGuide.title + " | Agent-Native" },
  { name: "description", content: dockerGuide.description },
];

const media = "/store-preview/guides/open-webui-docker";

export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="webui" title={dockerGuide.title}>
        You need Docker running on your Mac. The command below downloads Open
        WebUI for you, so you can run it in Terminal from any folder. You don’t
        need to install Open WebUI or clone its repository first.
      </TaskHero>
      <TaskStep
        title="1. Start Open WebUI"
        width={960}
        height={600}
        src={media + "/open-webui-start"}
        caption="The video uses port 3001 because port 3000 was in use."
      >
        <p>
          New to Docker?{" "}
          <a
            href="https://docs.docker.com/desktop/setup/install/mac-install/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Download Docker Desktop for Mac
          </a>
          , open the disk image and drag Docker to Applications. Open Docker and
          wait for the engine to start.
        </p>
        <p>
          With Docker Engine 28 or later running, open Terminal and paste this
          command. If port 3000 is busy, change <code>3000</code> to{" "}
          <code>3001</code> here and in the browser address.
        </p>
        <div className="min-w-0 [&_pre]:overflow-x-auto [&_pre]:whitespace-pre! md:[&_pre]:text-[13px]!">
          <TaskCode name="webuiRun" framed />
        </div>
        <p>
          The first download can take a few minutes. Run <code>docker ps</code>{" "}
          until the status changes from <strong>starting</strong> to{" "}
          <strong>healthy</strong>, open{" "}
          <a
            href="http://127.0.0.1:3000/"
            target="_blank"
            rel="noopener noreferrer"
          >
            http://127.0.0.1:3000
          </a>
          . The first account you create becomes the administrator.
        </p>
        <p>
          The port is local to your Mac. The <code>open-webui</code> volume
          stores your chats, settings and signing key. Keep that volume if you
          replace the container.
        </p>
      </TaskStep>
      <TaskStep
        title="2. Choose a model and send a message"
        width={960}
        height={600}
        src={media + "/open-webui-chat"}
        caption="Llama 3.2 suggests places to visit in Kyoto."
      >
        <p>
          Open WebUI supplies the chat interface. You supply the model. If you
          already have a provider connected, select one of its models in a new
          chat.
        </p>
        <p>
          For a local model, start{" "}
          <a
            href="https://ollama.com/download"
            target="_blank"
            rel="noopener noreferrer"
          >
            Ollama
          </a>{" "}
          on your Mac. Run <code>ollama list</code> in Terminal. If the list is
          empty, download a model such as Llama 3.2.
        </p>
        <TaskCode name="webuiPull" framed />
        <p>
          Refresh Open WebUI, choose the model and send a message. Use a regular
          chat if you want to reopen it from the sidebar later.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Customize Open WebUI"
        badge="Optional"
        src="/store-preview/mods/open-webui-compare-answers.webp"
        alt="Compare answers marks removed words in red and additions in green."
        width={880}
        height={550}
        caption="Compare answers highlights what changed between two replies to the same prompt."
      >
        <p>
          Open WebUI is open source. With{" "}
          <a
            href="/apps/store/open-webui/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Agent-Native
          </a>
          , you can ask for changes in plain English. Try “Add a button to copy
          just the commands from a reply.”
        </p>
        <p>
          Two ready-made mods help with code.{" "}
          <a href="/apps/mods/open-webui-compare-answers/">Compare answers</a>{" "}
          highlights changes between replies.{" "}
          <a href="/apps/mods/open-webui-collect-code/">Collect code</a> saves
          all the code blocks in a reply as one Markdown file.
        </p>
        <p>
          Choose <strong>Get Open WebUI</strong> below, then{" "}
          <strong>Get via Agent-Native</strong>. You’ll customize a separate
          desktop app. Your Docker setup stays as it is.
        </p>
        <TaskGet app="open-webui" />
      </TaskStep>
      <section className="border-t border-[var(--b-border-subtle)] py-8">
        <h2 className="mb-6 text-2xl font-semibold">Troubleshooting</h2>
        <div className="grid items-start gap-6 md:grid-cols-2 md:gap-x-14">
          <div className="min-w-0 space-y-3">
            <p>
              <strong>Name already in use?</strong> Check{" "}
              <code>docker ps -a</code>. If this is your existing installation,
              use its port and run <code>docker start open-webui</code> if it’s
              stopped.
            </p>
            <p>
              <strong>Port 3000 busy?</strong> Use{" "}
              <code>127.0.0.1:3001:8080</code> instead and open{" "}
              <code>http://127.0.0.1:3001</code>. If the failed attempt left a
              container, use <code>docker ps -a</code> to confirm it’s the new,
              unused <code>open-webui</code> container in{" "}
              <strong>Created</strong> state. Only then remove it with{" "}
              <code>docker rm open-webui</code> before retrying.
            </p>
          </div>
          <div className="min-w-0 space-y-3">
            <p>
              <strong>Page won’t open?</strong> Check the last 30 lines of the
              startup log.
            </p>
            <TaskCode name="webuiLogs" framed />
            <p>
              <strong>Model missing?</strong> If <code>ollama list</code> shows
              it, check the Ollama URL under{" "}
              <strong>Admin Settings → Connections</strong>. Use{" "}
              <code>http://host.docker.internal:11434</code> to reach Ollama on
              your Mac. Inside the container, <code>localhost</code> points to
              the container itself.
            </p>
          </div>
        </div>
        <p className="mt-6">
          <strong>Restarting or updating?</strong> Run{" "}
          <code>docker restart open-webui</code> to restart. Before replacing
          the container,{" "}
          <a
            href="https://docs.openwebui.com/getting-started/updating/#backup--restore"
            target="_blank"
            rel="noopener noreferrer"
          >
            back up the data volume
          </a>{" "}
          and reuse it with the new container. Keep the backup private because
          it includes your signing key.
        </p>
      </section>
      <FurtherReading
        links={[
          [
            "Open WebUI installation options",
            "https://docs.openwebui.com/getting-started/quick-start/",
          ],
          [
            "Troubleshoot an Ollama connection",
            "https://docs.openwebui.com/troubleshooting/models-unreachable/#connection-to-ollama-server",
          ],
          ["Open WebUI review", "/apps/reviews/open-webui/"],
        ]}
      />
    </TaskGuide>
  );
}
