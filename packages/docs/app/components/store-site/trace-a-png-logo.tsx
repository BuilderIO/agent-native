import { useT } from "@agent-native/core/client/i18n";

import { GuideInstructions as Text } from "./guide-instructions";
import { useStorePath } from "./store-site-flag";
import { FurtherReading, TaskHero, TaskStep, TaskGet } from "./task-guide";

const media = "/store-preview/guides/trace-a-png-logo/";

export default function TraceAPngLogo() {
  const t = useT();
  const storePath = useStorePath();
  return (
    <>
      <TaskHero app="vectorcraft" title={t("store.howto.traceLogo.title")}>
        <Text
          text={t("store.howto.traceLogo.lead")}
          links={{
            app: (
              <a
                dir="ltr"
                href={storePath("/apps/store/vectorcraft/")}
                target="_blank"
                rel="noopener noreferrer"
              >
                {"VectorCraft"}
              </a>
            ),
          }}
        />
      </TaskHero>
      <TaskStep
        title={t("store.howto.traceLogo.board")}
        src={media + "presets.webp"}
        alt={t("store.howto.traceLogo.boardAlt")}
        width={480}
        height={330}
        caption={t("store.howto.traceLogo.boardCaption")}
      >
        <TaskGet app="vectorcraft" />
        <Text text={t("store.howto.traceLogo.size")} />
        <Text text={t("store.howto.traceLogo.place")} />
      </TaskStep>
      <TaskStep
        title={t("store.howto.traceLogo.trace")}
        src={media + "trace"}
        caption={t("store.howto.traceLogo.traceCaption")}
      >
        <Text text={t("store.howto.traceLogo.select")} />
        <Text text={t("store.howto.traceLogo.expand")} />
      </TaskStep>
      <TaskStep
        title={t("store.howto.traceLogo.recolor")}
        src={media + "recolor.webp"}
        alt={t("store.howto.traceLogo.recolorAlt")}
        width={408}
        height={528}
        caption={t("store.howto.traceLogo.recolorCaption")}
      >
        <Text text={t("store.howto.traceLogo.replace")} />
        <Text text={t("store.howto.traceLogo.preserve")} />
      </TaskStep>
      <TaskStep
        title={t("store.howto.traceLogo.export")}
        src={media + "result.webp"}
        width={924}
        height={786}
        alt={t("store.howto.traceLogo.exportAlt")}
        caption={t("store.howto.traceLogo.exportCaption")}
      >
        <Text text={t("store.howto.traceLogo.edges")} />
        <Text
          text={t("store.howto.traceLogo.verify")}
          links={{
            finished: (
              <a download href={media + "pine-badge.svg"}>
                {t("store.howto.traceLogo.finished")}
              </a>
            ),
            original: (
              <a download href={media + "pine-badge.png"}>
                {t("store.howto.traceLogo.original")}
              </a>
            ),
          }}
        />
      </TaskStep>
      <FurtherReading
        links={[
          [
            t("store.howto.traceLogo.detailed"),
            "/apps/reviews/vectorcraft/#trace-a-photo",
          ],
          [
            t("store.howto.traceLogo.alternatives"),
            "/apps/alternatives/illustrator/",
          ],
        ]}
      />
    </>
  );
}
