import { useT } from "@agent-native/core/client/i18n";

import { GuideInstructions as Text } from "./guide-instructions";
import { apps } from "./store-content";
import { useStorePath } from "./store-site-flag";
import {
  FurtherReading,
  TaskHero,
  TaskCode,
  TaskStep,
  TaskCustomization,
} from "./task-guide";
import { obsidianGuide, sqlGuide } from "./task-pages";
const media = "/store-preview/guides/mermaid-er-diagram";
export default function MermaidEr() {
  const t = useT();
  const path = useStorePath();
  return (
    <>
      <TaskHero app="mermaid" title={t("store.howto.mermaidEr.title")}>
        {t("store.howto.mermaidEr.lead")}
      </TaskHero>
      <TaskStep
        title={t("store.howto.mermaidEr.define")}
        src={media + "/step1"}
        width={1280}
        height={750}
        caption={t("store.howto.mermaidEr.defineCaption")}
      >
        <Text
          text={t("store.howto.mermaidEr.start")}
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
        <Text text={t("store.howto.mermaidEr.counts")} />
        <Text text={t("store.howto.mermaidEr.keys")} />
        <div dir="ltr">
          <TaskCode name="base" />
        </div>
      </TaskStep>
      <TaskStep
        title={t("store.howto.mermaidEr.connect")}
        src={media + "/step2"}
        height={750}
        caption={t("store.howto.mermaidEr.connectCaption")}
      >
        <Text text={t("store.howto.mermaidEr.relationship")} />
        <Text text={t("store.howto.mermaidEr.append")} />
        <p>
          <a href={media + "/webhook-schema.mmd"} download>
            {t("store.howto.mermaidEr.download")}
          </a>
        </p>
        <div dir="ltr">
          <TaskCode name="attempts" />
        </div>
      </TaskStep>
      <TaskStep
        title={t("store.howto.mermaidEr.preview")}
        src={media + "/step3"}
        caption={t("store.howto.mermaidEr.previewCaption")}
      >
        <Text text={t("store.howto.mermaidEr.fences")} />
        <Text
          text={t("store.howto.mermaidEr.save")}
          links={{
            file: (
              <a href={media + "/data-model.md"} download>
                data-model.md
              </a>
            ),
          }}
        />
        <Text text={t("store.howto.mermaidEr.troubleshoot")} />
        <p>
          <a href={path(obsidianGuide.path)}>
            {t("store.howto.mermaidEr.vault")}
          </a>
        </p>
      </TaskStep>
      <TaskStep
        title={t("store.howto.mermaidEr.verify")}
        width={480}
        height={664}
        src={media + "/relationships.webp"}
        alt={t("store.howto.mermaidEr.verifyCaption")}
        caption={t("store.howto.mermaidEr.verifyCaption")}
      >
        <Text text={t("store.howto.mermaidEr.follow")} />
        <p>{t("store.howto.mermaidEr.ai")}</p>
        <p>
          <a href={path(sqlGuide.path)}>{t("store.howto.mermaidEr.sql")}</a>
        </p>
      </TaskStep>
      <TaskCustomization
        title={t("store.howto.mermaidEr.customize")}
        src="/store-preview/mods/mermaid-rename-node"
        width={1280}
        height={800}
        caption={t("store.modNames.mermaid-rename-node")}
        app="Mermaid Live Editor"
        id="mermaid"
        mods={["mermaid-rename-node", "mermaid-number-edges"]}
        prompt={t("store.howto.mermaidEr.prompt")}
      />
      <FurtherReading
        links={[
          [
            t("store.howto.mermaidEr.syntax"),
            "https://mermaid.js.org/syntax/entityRelationshipDiagram.html",
          ],
          [t("store.howto.mermaidEr.review"), "/apps/reviews/mermaid/"],
        ]}
      />
    </>
  );
}
