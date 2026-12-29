// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  FurtherReading,
  TaskCode,
  TaskGuide,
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
        Start Open WebUI with one Docker command, then open{" "}
        <code>http://127.0.0.1:3000</code> in your browser. Reuse the Docker
        volume to keep your chats when you replace the container.
      </TaskHero>
      <TaskStep
        title="1. Start Open WebUI"
        width={960}
        height={600}
        src={media + "/open-webui-start"}
        caption="The video uses port 3001 because port 3000 was in use."
      >
        <p>
          With Docker Engine 28 or later running on your Mac, paste this command
          into Terminal for a new installation. If port 3000 is busy, change
          only <code>3000</code> to <code>3001</code> before running it.
        </p>
        <div className="min-w-0 [&_pre]:overflow-x-auto [&_pre]:whitespace-pre! md:[&_pre]:text-[13px]!">
          <TaskCode name="webuiRun" label="Terminal" />
        </div>
        <p>
          Docker downloads the image and starts the container in the background.
          Run <code>docker ps</code> to check the container. If the status says{" "}
          <strong>starting</strong>, repeat the check. When it says{" "}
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
        caption="Llama 3.2 answers a question about Kyoto with a three-row table."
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
        <TaskCode name="webuiPull" label="Terminal" />
        <p>
          Refresh Open WebUI, choose the model and send a message. Use a regular
          chat if you want to reopen it from the sidebar later.
        </p>
      </TaskStep>
      <section className="grid items-start gap-5 border-t border-[var(--b-border-subtle)] py-8 md:grid-cols-2 md:gap-10">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">
            Restart without losing your chats
          </h2>
          <p>
            Run <code>docker restart open-webui</code>. Once{" "}
            <code>docker ps</code> shows the container is healthy, reload the
            page and open your conversation.
          </p>
          <p>
            The <code>main</code> image tag changes over time. Before updating,{" "}
            <a
              href="https://docs.openwebui.com/getting-started/updating/#backup--restore"
              target="_blank"
              rel="noopener noreferrer"
            >
              back up the data volume
            </a>
            . Keep the backup private because it includes your signing key.
          </p>
          <p>
            Prefer to skip Docker? The{" "}
            <a href="/apps/reviews/open-webui/">
              Agent-Native edition of Open WebUI
            </a>{" "}
            runs only on your computer and leaves out document search.
          </p>
        </div>
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Troubleshooting</h2>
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
            unused <code>open-webui</code> container in <strong>Created</strong>{" "}
            state. Only then remove it with <code>docker rm open-webui</code>{" "}
            before retrying.
          </p>
          <p>
            <strong>Page won’t open?</strong> Check the last 30 lines of the
            startup log.
          </p>
          <TaskCode name="webuiLogs" label="Terminal" />
          <p>
            <strong>Model missing?</strong> If <code>ollama list</code> shows
            it, check the Ollama URL under{" "}
            <strong>Admin Settings → Connections</strong>. Use{" "}
            <code>http://host.docker.internal:11434</code> to reach Ollama on
            your Mac. Inside the container, <code>localhost</code> points to the
            container itself.
          </p>
        </div>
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
          [
            "How Docker publishes ports",
            "https://docs.docker.com/engine/network/port-publishing/",
          ],
        ]}
      />
    </TaskGuide>
  );
}
