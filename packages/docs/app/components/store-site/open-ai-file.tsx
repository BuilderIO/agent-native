import { useT } from "@agent-native/core/client/i18n";

import { GuideInstructions as Text } from "./guide-instructions";
import { useStorePath } from "./store-site-flag";
import { FurtherReading, TaskHero, TaskStep, TaskGet } from "./task-guide";

const media = "/store-preview/guides/open-ai-file/";

export default function OpenAiFile() {
  const t = useT();
  const storePath = useStorePath();
  return (
    <>
      <TaskHero app="vectorcraft" title={t("store.howto.openAi.title")}>
        <Text text={t("store.howto.openAi.lead")} />
        <Text
          text={t("store.howto.openAi.fallback")}
          links={{
            notice: <strong>{t("store.howto.openAi.warning")}</strong>,
            editor: (
              <a
                dir="ltr"
                target="_blank"
                rel="noopener noreferrer"
                href={storePath("/apps/store/vectorcraft/")}
              >
                {"VectorCraft"}
              </a>
            ),
          }}
        />
      </TaskHero>
      <section className="grid gap-5 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight">
            {t("store.howto.openAi.check")}
          </h2>
          <Text text={t("store.howto.openAi.zoom")} />
          <p>{t("store.howto.openAi.compare")}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              [
                "on",
                t("store.howto.openAi.withPreview"),
                t("store.howto.openAi.posterAlt"),
                t("store.howto.openAi.downloadWith"),
              ],
              [
                "off",
                t("store.howto.openAi.withoutPreview"),
                t("store.howto.openAi.warningAlt"),
                t("store.howto.openAi.downloadWithout"),
              ],
            ] as const
          ).map(([key, label, alt, downloadLabel]) => (
            <figure key={key}>
              <img
                loading="lazy"
                decoding="async"
                className="w-full rounded-lg border border-[var(--b-border-subtle)]"
                width={key === "on" ? 688 : 693}
                height={key === "on" ? 830 : 855}
                src={media + "step1-ql-" + key + ".webp"}
                alt={alt}
              />
              <figcaption className="mt-2 text-sm">
                {label}
                <br />
                <a
                  className="underline"
                  download
                  href={media + "harbor-pdf-" + key + ".ai"}
                  aria-label={downloadLabel}
                >
                  {t("store.howto.openAi.download")}
                </a>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
      <TaskStep
        title={t("store.howto.openAi.open")}
        src={media + "step2-open-off-in-vc"}
        caption={t("store.howto.openAi.openCaption")}
      >
        <TaskGet app="vectorcraft" />
        <Text text={t("store.howto.openAi.openFile")} />
        <Text
          text={t("store.howto.openAi.spacing")}
          links={{ pink: <strong>{t("store.howto.openAi.pink")}</strong> }}
        />
        <details>
          <summary className="cursor-pointer font-medium">
            {t("store.howto.openAi.map")}
          </summary>
          <div className="mt-3">
            <Text
              text={t("store.howto.openAi.mapExample")}
              links={{
                map: (
                  <a
                    target="_blank"
                    rel="noopener noreferrer"
                    href="https://www.nps.gov/npgallery/AssetDetail/c51f64fd-51dc-400e-b562-d02789c95933"
                  >
                    {t("store.howto.openAi.map")}
                  </a>
                ),
              }}
            />
          </div>
        </details>
      </TaskStep>
      <TaskStep
        title={t("store.howto.openAi.edit")}
        src={media + "step3-edit-seven-to-six"}
        caption={t("store.howto.openAi.editCaption")}
      >
        <Text text={t("store.howto.openAi.editText")} />
        <p>{t("store.howto.openAi.fonts")}</p>
      </TaskStep>
      <TaskStep
        title={t("store.howto.openAi.save")}
        src={media + "step4-save-ai"}
        caption={t("store.howto.openAi.saveCaption")}
      >
        <Text text={t("store.howto.openAi.saveCopy")} />
        <p>{t("store.howto.openAi.original")}</p>
      </TaskStep>
      <TaskStep
        title={t("store.howto.openAi.verify")}
        src={media + "step5-reopen-ai"}
        caption={t("store.howto.openAi.verifyCaption")}
      >
        <Text text={t("store.howto.openAi.reopen")} />
        <Text
          text={t("store.howto.openAi.differences")}
          links={{
            check: <strong>{t("store.howto.openAi.checkText")}</strong>,
          }}
        />
        <Text
          text={t("store.howto.openAi.print")}
          links={{
            warning: <strong>{t("store.howto.openAi.printWarning")}</strong>,
          }}
        />
      </TaskStep>
      <FurtherReading
        links={[
          [t("store.howto.openAi.review"), "/apps/reviews/vectorcraft/"],
          [
            t("store.howto.openAi.alternatives"),
            "/apps/alternatives/illustrator/",
          ],
        ]}
      />
    </>
  );
}
