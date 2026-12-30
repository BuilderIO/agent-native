import { useT } from "@agent-native/core/client/i18n";

import { GuideInstructions as Text } from "./guide-instructions";
import { apps } from "./store-content";
import {
  FurtherReading,
  TaskHero,
  TaskCode,
  TaskStep,
  TaskCustomization,
} from "./task-guide";
import { mermaidGuide } from "./task-pages";
const media = "/store-preview/guides/mermaid-sequence-diagram";
export default function MermaidSequence() {
  const t = useT();
  return (
    <>
      <TaskHero app="mermaid" title={t("store.howto.mermaidSequence.title")}>
        <Text text={t("store.howto.mermaidSequence.lead")} />
      </TaskHero>
      <TaskStep
        title={t("store.howto.mermaidSequence.preview")}
        src={media + "/base.webp"}
        width={1356}
        height={766}
        alt={t("store.howto.mermaidSequence.previewCaption")}
        caption={t("store.howto.mermaidSequence.previewCaption")}
      >
        <Text
          text={t("store.howto.mermaidSequence.source")}
          links={{
            editor: (
              <a
                dir="ltr"
                href="https://mermaid.live/edit"
                target="_blank"
                rel="noopener noreferrer"
              >
                {apps.find((app) => app.id === "mermaid")?.name ?? "Mermaid"}
              </a>
            ),
          }}
        />
        <Text text={t("store.howto.mermaidSequence.arrows")} />
        <div dir="ltr">
          <TaskCode name="sequence" />
        </div>
      </TaskStep>
      <TaskStep
        title={t("store.howto.mermaidSequence.edit")}
        src={media + "/branch.webp"}
        width={1360}
        height={1150}
        alt={t("store.howto.mermaidSequence.editCaption")}
        caption={t("store.howto.mermaidSequence.editCaption")}
      >
        <Text text={t("store.howto.mermaidSequence.rename")} />
        <Text text={t("store.howto.mermaidSequence.branch")} />
        <div dir="ltr">
          <TaskCode name="branch" />
        </div>
      </TaskStep>
      <TaskStep
        title={t("store.howto.mermaidSequence.export")}
        src={media + "/step3-export"}
        caption={t("store.howto.mermaidSequence.exportCaption")}
      >
        <Text text={t("store.howto.mermaidSequence.save")} />
      </TaskStep>
      <TaskStep
        title={t("store.howto.mermaidSequence.verify")}
        width={1456}
        height={1320}
        src={media + "/reopened.webp"}
        alt={t("store.howto.mermaidSequence.verifyCaption")}
        caption={t("store.howto.mermaidSequence.verifyCaption")}
      >
        <Text text={t("store.howto.mermaidSequence.check")} />
        <p>
          <a href={media + "/checkout-sequence.mmd"} download>
            {t("store.howto.mermaidSequence.download")}
          </a>
        </p>
      </TaskStep>
      <TaskCustomization
        title={t("store.howto.mermaidEr.customize")}
        src="/store-preview/mods/mermaid-number-edges"
        width={1280}
        height={800}
        caption={t("store.modNames.mermaid-number-edges")}
        app="Mermaid Live Editor"
        id="mermaid"
        mods={["mermaid-number-edges", "mermaid-rename-node"]}
        prompt={t("store.howto.mermaidSequence.prompt")}
      />
      <FurtherReading
        links={[
          [
            t("store.howto.mermaidSequence.syntax"),
            "https://mermaid.js.org/syntax/sequenceDiagram.html",
          ],
          [t("store.howto.mermaidEr.title"), mermaidGuide.path],
          [t("store.howto.mermaidEr.review"), "/apps/reviews/mermaid/"],
        ]}
      />
    </>
  );
}
