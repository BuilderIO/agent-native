// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  FurtherReading,
  TaskCode,
  TaskGuide,
  TaskHero,
} from "../components/store-site/task-guide";
import { dockerGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: dockerGuide.title + " | Agent-Native" },
  { name: "description", content: dockerGuide.description },
];

export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="webui" title={dockerGuide.title}>
        Save the Compose file below and run{" "}
        <code>docker compose up -d open-webui</code>. Open WebUI runs in your
        browser at <code>http://127.0.0.1:3000</code>. You can connect Ollama
        once the page opens.
      </TaskHero>
      <section className="grid items-start gap-5 border-t border-[var(--b-border-subtle)] py-8 md:grid-cols-2 md:gap-10">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">
            1. Save the Docker Compose file
          </h2>
          <p>
            Start Docker and check that <code>docker compose version</code>{" "}
            prints a version. For a new installation, create an empty folder and
            save this file as <code>compose.yaml</code> inside it.
          </p>
          <p>
            Docker forwards port 3000 on this computer to port 8080 in the
            container. The <code>127.0.0.1</code> binding keeps the port on this
            computer. The named volume stores your accounts, settings and chats
            separately from the container.
          </p>
          <p>
            Already running Open WebUI? Keep your existing file and volume. Run{" "}
            <code>docker compose ps</code> in your project folder and use your
            service name and port throughout.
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
            In a terminal, change to the folder containing{" "}
            <code>compose.yaml</code> and run these commands. Docker downloads
            the image on the first run. The <code>-d</code> flag leaves the
            service running in the background.
          </p>
          <TaskCode name="webuiUp" />
          <p>
            Look for <code>127.0.0.1:3000-&gt;8080/tcp</code>. Wait for the
            health check to pass, then open{" "}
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
            If port 3000 is in use, set <code>OPEN_WEBUI_PORT=3001</code> in a{" "}
            <code>.env</code> file next to the new Compose file. Run the start
            commands again and open port 3001 instead.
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
            3. Connect Ollama for local chat
          </h2>
          <p>
            Open WebUI supplies the chat interface. To use a local model, start{" "}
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
            If the list is empty, download a model with Ollama first. In a new
            chat, select a model from that list. Ask it to suggest a name for a
            hiking club. Wait for a reply and note the name it suggested.
          </p>
        </div>
        <div className="space-y-4">
          <h3 className="text-xl font-semibold">
            If the model list is empty in Open WebUI
          </h3>
          <p>
            Check the Ollama connection address. This file uses{" "}
            <code>http://host.docker.internal:11434</code> to reach the host.
            Inside the container, <code>127.0.0.1</code> points back to the
            container itself.
          </p>
          <p>
            We tested Open WebUI 0.14.3 with Colima on macOS and Ollama
            listening on localhost. On Linux, the Docker bridge may be unable to
            reach a service listening only on loopback. Check the{" "}
            <a
              href="https://docs.openwebui.com/troubleshooting/connection-error/"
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
            4. Check that your chat survives a restart
          </h2>
          <p>
            When nobody else is using the service, restart just Open WebUI from
            the same folder.
          </p>
          <TaskCode name="webuiRestart" />
          <p>
            Once the service is healthy, reload the page and reopen the
            conversation from the sidebar. Check that the model, your question
            and the original reply all match.
          </p>
          <p>
            If your history looks empty, check that you signed in with the same
            account and started the same Compose project. A different project
            name can create a fresh volume. Avoid{" "}
            <code>docker compose down -v</code> because it removes project
            volumes.
          </p>
        </div>
        <div className="space-y-4">
          <h3 className="text-xl font-semibold">
            Stop Open WebUI between sessions
          </h3>
          <p>Stop the service and keep its data.</p>
          <TaskCode name="webuiStop" />
          <p>Later, start it again from the same folder.</p>
          <TaskCode name="webuiStart" />
        </div>
      </section>
      <FurtherReading
        links={[
          [
            "Open WebUI installation options",
            "https://docs.openwebui.com/getting-started/quick-start/",
          ],
          [
            "How Docker volumes work",
            "https://docs.docker.com/engine/storage/volumes/",
          ],
          ["Open WebUI review", "/apps/reviews/open-webui/"],
        ]}
      />
    </TaskGuide>
  );
}
