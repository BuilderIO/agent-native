import { useT } from "@agent-native/core/client/i18n";

import { GuideInstructions as Text } from "./guide-instructions";
import {
  FurtherReading,
  TaskCode,
  TaskHero,
  TaskStep,
  TaskCustomization,
} from "./task-guide";

const media = "/store-preview/guides/open-webui-docker";

export default function OpenWebUIDocker() {
  const t = useT();
  return (
    <>
      <TaskHero app="webui" title={t("store.howto.webuiDocker.title")}>
        {t("store.howto.webuiDocker.lead")}
      </TaskHero>
      <TaskStep
        title={t("store.howto.webuiDocker.start")}
        width={960}
        height={600}
        src={media + "/open-webui-start"}
        caption={t("store.howto.webuiDocker.startCaption")}
      >
        <Text
          text={t("store.howto.webuiDocker.install")}
          links={{
            download: (
              <a
                href="https://docs.docker.com/desktop/setup/install/mac-install/"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("store.howto.webuiDocker.download")}
              </a>
            ),
          }}
        />
        <Text text={t("store.howto.webuiDocker.run")} />
        <div
          dir="ltr"
          className="min-w-0 [&_pre]:overflow-x-auto [&_pre]:whitespace-pre! md:[&_pre]:text-[13px]!"
        >
          <TaskCode name="webuiRun" framed />
        </div>
        <Text
          text={t("store.howto.webuiDocker.status")}
          links={{
            address: (
              <a
                dir="ltr"
                href="http://127.0.0.1:3000/"
                target="_blank"
                rel="noopener noreferrer"
              >
                {"http://127.0.0.1:3000"}
              </a>
            ),
          }}
        />
        <Text text={t("store.howto.webuiDocker.volume")} />
      </TaskStep>
      <TaskStep
        title={t("store.howto.webuiDocker.choose")}
        width={960}
        height={600}
        src={media + "/open-webui-chat"}
        caption={t("store.howto.webuiDocker.chooseCaption")}
      >
        <Text text={t("store.howto.webuiDocker.provider")} />
        <Text
          text={t("store.howto.webuiDocker.local")}
          links={{
            ollama: (
              <a
                dir="ltr"
                href="https://ollama.com/download"
                target="_blank"
                rel="noopener noreferrer"
              >
                {"Ollama"}
              </a>
            ),
          }}
        />
        <div dir="ltr">
          <TaskCode name="webuiPull" framed />
        </div>
        <Text text={t("store.howto.webuiDocker.message")} />
      </TaskStep>
      <TaskCustomization
        title={t("store.howto.webuiDocker.customize")}
        src="/store-preview/guides/open-webui-docker/open-webui-compare-answers"
        width={960}
        height={600}
        caption={t("store.howto.webuiDocker.customizeCaption")}
        app="Open WebUI"
        id="open-webui"
        mods={["open-webui-compare-answers", "open-webui-collect-code"]}
        prompt={t("store.howto.webuiDocker.prompt")}
      />
      <section className="border-t border-[var(--b-border-subtle)] py-8">
        <h2 className="mb-6 text-2xl font-semibold">
          {t("store.howto.webuiDocker.trouble")}
        </h2>
        <div className="grid items-start gap-6 md:grid-cols-2 md:gap-x-14">
          <div className="min-w-0 space-y-3">
            <Text
              text={t("store.howto.webuiDocker.name")}
              links={{
                question: (
                  <strong>{t("store.howto.webuiDocker.nameHeading")}</strong>
                ),
              }}
            />
            <Text
              text={t("store.howto.webuiDocker.busy")}
              links={{
                question: (
                  <strong>{t("store.howto.webuiDocker.busyHeading")}</strong>
                ),
              }}
            />
          </div>
          <div className="min-w-0 space-y-3">
            <Text
              text={t("store.howto.webuiDocker.page")}
              links={{
                question: (
                  <strong>{t("store.howto.webuiDocker.pageHeading")}</strong>
                ),
              }}
            />
            <div dir="ltr">
              <TaskCode name="webuiLogs" framed />
            </div>
            <Text
              text={t("store.howto.webuiDocker.missing")}
              links={{
                question: (
                  <strong>{t("store.howto.webuiDocker.missingHeading")}</strong>
                ),
              }}
            />
          </div>
        </div>
        <div className="mt-6">
          <Text
            text={t("store.howto.webuiDocker.restart")}
            links={{
              question: (
                <strong>{t("store.howto.webuiDocker.restartHeading")}</strong>
              ),

              backup: (
                <a
                  href="https://docs.openwebui.com/getting-started/updating/#backup--restore"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("store.howto.webuiDocker.backup")}
                </a>
              ),
            }}
          />
        </div>
      </section>
      <FurtherReading
        links={[
          [
            t("store.howto.webuiDocker.options"),
            "https://docs.openwebui.com/getting-started/quick-start/",
          ],
          [
            t("store.howto.webuiDocker.connection"),
            "https://docs.openwebui.com/troubleshooting/models-unreachable/#connection-to-ollama-server",
          ],
          [t("store.howto.webuiDocker.review"), "/apps/reviews/open-webui/"],
        ]}
      />
    </>
  );
}
