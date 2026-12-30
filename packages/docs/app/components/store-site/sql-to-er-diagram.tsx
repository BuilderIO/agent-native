import { useT } from "@agent-native/core/client/i18n";

import { GuideInstructions as Text } from "./guide-instructions";
import { apps } from "./store-content";
import { useStorePath } from "./store-site-flag";
import {
  FurtherReading,
  TaskHero,
  TaskCode,
  TaskStep,
  TaskGet,
} from "./task-guide";
import { mermaidGuide } from "./task-pages";
const media = "/store-preview/guides/sql-to-er-diagram";
export default function SqlDiagram() {
  const t = useT();
  const path = useStorePath();
  return (
    <>
      <TaskHero app="drawdb" title={t("store.howto.sqlDiagram.title")}>
        <Text
          text={t("store.howto.sqlDiagram.lead")}
          links={{
            sample: (
              <a dir="ltr" href={media + "/05.sql"} download>
                05.sql
              </a>
            ),
            draw: (
              <a
                dir="ltr"
                href={path("/apps/store/drawdb/")}
                target="_blank"
                rel="noopener noreferrer"
              >
                {apps.find((app) => app.id === "drawdb")?.name ?? "drawDB"}
              </a>
            ),
          }}
        />
      </TaskHero>
      <TaskStep
        title={t("store.howto.sqlDiagram.load")}
        src={media + "/step1-import-sql"}
        caption={t("store.howto.sqlDiagram.loadCaption")}
      >
        <Text text={t("store.howto.sqlDiagram.schema")} />
        <TaskGet app="drawdb" />
        <Text text={t("store.howto.sqlDiagram.upload")} />
      </TaskStep>
      <TaskStep
        width={656}
        height={496}
        title={t("store.howto.sqlDiagram.trace")}
        src={media + "/step2-verify-fk-links"}
        caption={t("store.howto.sqlDiagram.traceCaption")}
      >
        <Text text={t("store.howto.sqlDiagram.follow")} />
        <Text text={t("store.howto.sqlDiagram.missing")} />
        <div dir="ltr">
          <TaskCode name="foreignKeys" />
        </div>
      </TaskStep>
      <TaskStep
        title={t("store.howto.sqlDiagram.share")}
        src={media + "/step3-export-png"}
        caption={t("store.howto.sqlDiagram.shareCaption")}
      >
        <Text text={t("store.howto.sqlDiagram.png")} />
        <Text text={t("store.howto.sqlDiagram.check")} />
        <p>
          <a
            href={media + "/schema.png"}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("store.howto.sqlDiagram.example")}
          </a>
        </p>
        <Text text={t("store.howto.sqlDiagram.sql")} />
      </TaskStep>
      <FurtherReading
        links={[
          [t("store.howto.sqlDiagram.review"), "/apps/reviews/drawdb/"],
          [t("store.howto.mermaidEr.title"), mermaidGuide.path],
        ]}
      />
    </>
  );
}
