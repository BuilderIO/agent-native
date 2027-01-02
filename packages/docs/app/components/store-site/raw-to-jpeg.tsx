import { useT } from "@agent-native/core/client/i18n";

import { Highlights } from "./store-highlights";
import { StoreActions } from "./store-open";
import { useStorePath } from "./store-site-flag";
import {
  Instruction,
  FurtherReading,
  TaskHero,
  TaskStep,
  TaskLinkedText,
  TaskCustomization,
} from "./task-guide";
const media = "/store-preview/guides/raw-to-jpeg";
export default function RawExport() {
  const t = useT();
  const path = useStorePath();
  return (
    <>
      <TaskHero app="lightcraft" title={t("store.howto.rawExport.title")}>
        <Instruction text={t("store.howto.rawExport.photos")} />
        <TaskLinkedText
          label="LightCraft"
          href={path("/apps/store/lightcraft/")}
          text={t("store.howto.rawExport.lightcraft")}
        />
        <StoreActions guide="task" type="app" id="lightcraft" />
      </TaskHero>
      <TaskStep
        title={t("store.howto.rawExport.step1.heading")}
        caption={t("store.howto.rawExport.step1.caption")}
        src={media + "/import-grid"}
        width={1024}
        height={754}
      >
        <Instruction text={t("store.howto.rawExport.step1.text1")} />
        <Instruction text={t("store.howto.rawExport.step1.text2")} />
      </TaskStep>
      <TaskStep
        title={t("store.howto.rawExport.step2.heading")}
        caption={t("store.howto.rawExport.step2.caption")}
        src={media + "/select-grid"}
        width={1024}
        height={754}
      >
        <p className="[&_strong]:font-semibold [&_strong]:[direction:ltr] [&_strong]:[unicode-bidi:isolate]">
          {t("store.howto.rawExport.step2.text1")
            .split(/(\*\*(?:Command|Ctrl)\*\*)/)
            .map((part, index) =>
              index % 2 ? (
                <kbd key={index} dir="ltr">
                  {part.slice(2, -2)}
                </kbd>
              ) : (
                <Highlights key={index} text={part} />
              ),
            )}
        </p>
        <Instruction text={t("store.howto.rawExport.step2.text2")} />
      </TaskStep>
      <TaskStep
        title={t("store.howto.rawExport.step3.heading")}
        caption={t("store.howto.rawExport.step3.caption")}
        src={media + "/step3-export-fullsize"}
        width={1024}
        height={754}
      >
        <Instruction text={t("store.howto.rawExport.step3.text1")} />
      </TaskStep>
      <TaskStep
        title={t("store.howto.rawExport.step4.heading")}
        caption={t("store.howto.rawExport.step4.caption")}
        src={media + "/step4-export-save"}
        width={1008}
        height={760}
      >
        <Instruction text={t("store.howto.rawExport.step4.text1")} />
        <Instruction text={t("store.howto.rawExport.step4.text2")} />
        <Instruction text={t("store.howto.rawExport.step4.text3")} />
      </TaskStep>
      <TaskCustomization
        app="LightCraft"
        id="lightcraft"
        mods={["lightcraft-blink-compare", "lightcraft-focus-peaking"]}
        src="/store-preview/mods/lightcraft-blink-compare-result.webp"
        width={1280}
        height={800}
        alt={t("store.modSummaries.lightcraft-blink-compare")}
        caption={t("store.modNames.lightcraft-blink-compare")}
        title={t("store.howto.rawExport.optional")}
        prompt={t("store.howto.rawExport.prompt")}
      />
      <section className="max-w-3xl space-y-5 py-8">
        <details className="space-y-3">
          <summary className="cursor-pointer text-[var(--b-text-primary)]">
            {t("store.howto.rawExport.method")}
          </summary>
          <TaskLinkedText
            text={t("store.howto.rawExport.credit")}
            label="raw.pixls.us"
            href="https://raw.pixls.us/"
          />
        </details>
      </section>
      <FurtherReading
        links={[
          [t("store.howto.rawExport.support"), "/apps/reviews/lightcraft/"],
          [t("store.howto.rawExport.compare"), "/apps/alternatives/lightroom/"],
        ]}
      />
    </>
  );
}
