// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useState } from "react";
import { useLoaderData } from "react-router";

import {
  FurtherReading,
  TaskCode,
  TaskGuide,
  TaskHero,
  TaskStill,
} from "../components/store-site/task-guide";
import { dockerGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: dockerGuide.title + " | Agent-Native" },
  { name: "description", content: dockerGuide.description },
];

const reopenedChat = "/store-preview/guides/open-webui-docker/reopen.webp";

export default function Page() {
  const [zoom, setZoom] = useState(false);
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="webui" title={dockerGuide.title}>
        For a new installation on macOS, prepare the two files below and run{" "}
        <code>docker compose up -d open-webui</code> in the folder with the{" "}
        <code>compose.yaml</code> file below. Then open{" "}
        <code>http://127.0.0.1:3000</code> in your browser.
      </TaskHero>
      <section className="grid items-start gap-5 border-t border-[var(--b-border-subtle)] py-8 md:grid-cols-2 md:gap-10">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">
            1. Save the Docker Compose file
          </h2>
          <p>
            Start Docker on your Mac. We used Colima with Docker Engine 29.5.2
            and Open WebUI 0.14.3. Run <code>docker version</code> and look
            under <strong>Server</strong> for Docker Engine 28 or later. With{" "}
            <a
              href="https://docs.docker.com/engine/network/port-publishing/"
              target="_blank"
              rel="noopener noreferrer"
            >
              older versions
            </a>
            , other computers on the same network could reach a port published
            to localhost.
          </p>
          <p>
            Already running Open WebUI? Use <code>docker ps</code> to find its
            port. Keep your existing configuration, keys and volume. If you use
            Compose, run <code>docker compose ps</code> from your existing
            folder and substitute your service name and port below.
          </p>
          <p>
            For a fresh setup, check that <code>docker compose version</code>{" "}
            prints a version. Create an empty folder and save this file there as{" "}
            <code>compose.yaml</code>.
          </p>
          <p>
            Docker forwards port 3000 on this computer to port 8080 in the
            container. The named volume stores your accounts, settings and chats
            separately from the container.
          </p>
        </div>
        <TaskCode name="webuiCompose" label="compose.yaml" />
      </section>
      <section className="grid items-start gap-5 border-t border-[var(--b-border-subtle)] py-8 md:grid-cols-2 md:gap-10">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">
            2. Start the container and open Open WebUI
          </h2>
          <p>
            In a terminal, change to the new folder. Run this once to create a
            private <code>.env</code> file with a random signing key. It won’t
            overwrite an existing file.
          </p>
          <TaskCode name="webuiKey" />
          <p>
            Keep that file private and out of version control. Keep the same key
            when replacing the container. Changing it can sign you out.
          </p>
          <p>
            Start the service. Docker downloads the image on the first run. The{" "}
            <code>-d</code> flag leaves it running in the background.
          </p>
          <TaskCode name="webuiUp" />
          <p>
            Look for <code>127.0.0.1:3000-&gt;8080/tcp</code>. If the status
            says <strong>starting</strong>, rerun{" "}
            <code>docker compose ps open-webui</code> until it says{" "}
            <strong>healthy</strong>. Then open{" "}
            <a
              href="http://127.0.0.1:3000/"
              target="_blank"
              rel="noopener noreferrer"
            >
              http://127.0.0.1:3000
            </a>
            . On a fresh installation, the first account you create becomes the
            administrator.
          </p>
        </div>
        <div className="space-y-4">
          <h3 className="text-xl font-semibold">If the page won’t open</h3>
          <p>
            If port 3000 is in use, add <code>OPEN_WEBUI_PORT=3001</code> on a
            new line in <code>.env</code>. Keep the signing key. Repeat the
            start commands and open port 3001 instead.
          </p>
          <p>
            If the container exits or stays unhealthy, read the last 30 lines of
            its startup log.
          </p>
          <TaskCode name="webuiLogs" />
        </div>
      </section>
      <section className="grid items-start gap-5 border-t border-[var(--b-border-subtle)] py-8 md:grid-cols-2 md:gap-10">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">
            3. Choose a model and send a message
          </h2>
          <p>
            If you already have a provider connected, choose one of its models.
            For local chat, start{" "}
            <a
              href="https://ollama.com/download"
              target="_blank"
              rel="noopener noreferrer"
            >
              Ollama
            </a>{" "}
            on the same computer and list its models in a terminal outside
            Docker.
          </p>
          <TaskCode name="webuiModels" />
          <p>
            If the list is empty, pull a model such as Llama 3.2 and refresh
            Open WebUI when the download finishes.
          </p>
          <TaskCode name="webuiPull" />
          <p>
            Start a regular chat with your chosen model. Send a message and wait
            for a reply. Temporary chats won’t appear in the sidebar.
          </p>
        </div>
        <div className="space-y-4">
          <h3 className="text-xl font-semibold">
            If the model list is empty in Open WebUI
          </h3>
          <p>
            In <strong>Admin Settings → Connections</strong>, check the Ollama
            URL. This file uses <code>http://host.docker.internal:11434</code>{" "}
            to reach the host. Inside the container, <code>127.0.0.1</code>{" "}
            points back to the container itself.
          </p>
          <p>
            If Ollama lists models but Open WebUI still can’t see them, check
            the{" "}
            <a
              href="https://docs.openwebui.com/troubleshooting/models-unreachable/#connection-to-ollama-server"
              target="_blank"
              rel="noopener noreferrer"
            >
              connection guide
            </a>{" "}
            before changing network settings.
          </p>
        </div>
      </section>
      <section className="grid items-start gap-5 border-t border-[var(--b-border-subtle)] py-8 md:grid-cols-2 md:gap-10">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">
            4. Restart without losing your chats
          </h2>
          <p>
            When nobody else is using the service, restart just Open WebUI from
            the same folder.
          </p>
          <TaskCode name="webuiRestart" />
          <p>
            Rerun <code>docker compose ps open-webui</code> until the service is
            healthy. Then reload the page and reopen the conversation from the
            sidebar. Check that the model, your question and the original reply
            all match.
          </p>
          <p>
            If your history looks empty, check that you signed in with the same
            account and started the same Compose project. A different project
            name can create a fresh volume. Avoid{" "}
            <code>docker compose down -v</code> because it removes project
            volumes.
          </p>
        </div>
        <div className="min-w-0 space-y-4">
          <div className="space-y-2">
            <div
              id="saved-chat"
              role="region"
              aria-label="Saved chat"
              tabIndex={zoom ? 0 : undefined}
              className={
                zoom
                  ? "overflow-x-auto rounded-lg border border-[var(--b-border-subtle)]"
                  : ""
              }
            >
              <div
                className={
                  "[&_img]:aspect-[5/1] [&_img]:object-cover [&_img]:object-[center_14%]" +
                  (zoom ? " w-[1280px] -ml-[198px]" : "")
                }
              >
                <TaskStill
                  src={reopenedChat}
                  width={2560}
                  height={1600}
                  alt="The reopened Open WebUI chat shows the original message and the reply from llama3.2:3b."
                />
              </div>
            </div>
            <button
              type="button"
              aria-controls="saved-chat"
              aria-expanded={zoom}
              className="cursor-pointer text-sm underline underline-offset-4"
              onClick={() => setZoom(!zoom)}
            >
              {zoom ? "Fit chat to width" : "Zoom in on the reply"}
            </button>
            <p className="text-sm text-[var(--b-text-secondary)]">
              After the restart, the same chat still showed the request for a
              hiking club name and Llama’s suggestion, “Trailblazers.”
            </p>
          </div>
          <h3 className="text-xl font-semibold">
            Stop Open WebUI between sessions
          </h3>
          <p>Stop the service and keep its data.</p>
          <TaskCode name="webuiStop" />
          <p>Later, start it again from the same folder.</p>
          <TaskCode name="webuiStart" />
          <p>
            The <code>main</code> image tag changes over time. Before pulling a
            newer image,{" "}
            <a
              href="https://docs.openwebui.com/getting-started/updating/#backup--restore"
              target="_blank"
              rel="noopener noreferrer"
            >
              back up the data volume
            </a>{" "}
            and keep a private copy of your <code>.env</code> file.
          </p>
        </div>
      </section>
      <FurtherReading
        links={[
          [
            "Open WebUI installation options",
            "https://docs.openwebui.com/getting-started/quick-start/",
          ],
          ["Open WebUI review", "/apps/reviews/open-webui/"],
        ]}
      />
    </TaskGuide>
  );
}
