import { useT } from "@agent-native/core/client/i18n";

import { GuideInstructions as Text } from "./guide-instructions";
import {
  FurtherReading,
  TaskHero,
  TaskStep,
  TaskCustomization,
  TaskCode,
} from "./task-guide";

const media = "/store-preview/guides/mermaid-to-excalidraw";

export default function MermaidDrawing() {
  const t = useT();
  return (
    <>
      <TaskHero app="excalidraw" title={t("store.howto.mermaidDrawing.title")}>
        {t("store.howto.mermaidDrawing.lead")}
      </TaskHero>
      <TaskStep
        title={t("store.howto.mermaidDrawing.import")}
        width={1280}
        height={754}
        src={media + "/import"}
        caption={t("store.howto.mermaidDrawing.importCaption")}
      >
        <Text
          text={t("store.howto.mermaidDrawing.start")}
          links={{
            editor: (
              <a
                href="https://excalidraw.com/"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("store.howto.mermaidDrawing.browser")}
              </a>
            ),
          }}
        />
        <Text text={t("store.howto.mermaidDrawing.paste")} />
        <p>{t("store.howto.mermaidDrawing.example")}</p>
        <div dir="ltr">
          <TaskCode name="bugTriage" label="bug-triage.mmd" />
        </div>
        <p>{t("store.howto.mermaidDrawing.syntax")}</p>
        <a
          href={media + "/06.mmd"}
          download="bug-triage.mmd"
          className="underline"
        >
          {t("store.howto.mermaidDrawing.source")}
        </a>
      </TaskStep>
      <TaskStep
        title={t("store.howto.mermaidDrawing.edit")}
        width={756}
        height={590}
        src={media + "/move"}
        caption={t("store.howto.mermaidDrawing.editCaption")}
      >
        <p>{t("store.howto.mermaidDrawing.change")}</p>
        <p>{t("store.howto.mermaidDrawing.move")}</p>
      </TaskStep>
      <TaskStep
        title={t("store.howto.mermaidDrawing.save")}
        width={1280}
        height={754}
        src={media + "/reopen"}
        caption={t("store.howto.mermaidDrawing.saveCaption")}
      >
        <Text text={t("store.howto.mermaidDrawing.saveFile")} />
        <Text text={t("store.howto.mermaidDrawing.reopen")} />
        <p>
          <a href={media + "/bug-triage.excalidraw"} download>
            {t("store.howto.mermaidDrawing.drawing")}
          </a>
        </p>
      </TaskStep>
      <TaskCustomization
        title={t("store.howto.mermaidDrawing.customize")}
        src="/store-preview/mods/excalidraw-code-window"
        caption={t("store.howto.mermaidDrawing.customizeCaption")}
        app="Excalidraw"
        id="excalidraw"
        mods={["excalidraw-code-window", "excalidraw-tidy-diagram"]}
        prompt={t("store.howto.mermaidDrawing.prompt")}
      />
      <FurtherReading
        links={[
          [
            t("store.howto.mermaidDrawing.shapes"),
            "https://mermaid.js.org/syntax/flowchart.html",
          ],
          [
            t("store.howto.mermaidDrawing.sequence"),
            "/apps/guides/mermaid-sequence-diagram/",
          ],
          [t("store.howto.mermaidDrawing.review"), "/apps/reviews/excalidraw/"],
        ]}
      />
    </>
  );
}
