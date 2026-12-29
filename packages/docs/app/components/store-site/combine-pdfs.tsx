import { useT } from "@agent-native/core/client/i18n";

import { StoreActions } from "./store-open";
import { useStorePath } from "./store-site-flag";
import {
  Instruction,
  FurtherReading,
  TaskHero,
  TaskStep,
  PdfIntro,
} from "./task-guide";
const media = "/store-preview/guides/combine-pdfs";
export default function CombinePdfs() {
  const t = useT();
  const path = useStorePath();
  return (
    <>
      <TaskHero app="pdfcraft" title={t("store.howto.combinePdfs.title")}>
        <Instruction text={t("store.howto.combinePdfs.preview")} />
        <PdfIntro text={t("store.howto.combinePdfs.description")} />
      </TaskHero>
      <TaskStep
        title={t("store.howto.combinePdfs.step1.heading")}
        caption={t("store.howto.combinePdfs.step1.caption")}
        src={media + "/combine-files"}
        width={640}
        height={400}
      >
        <Instruction text={t("store.howto.combinePdfs.step1.text1")} />
        <ol className="list-decimal space-y-2 ps-6">
          <li>
            <Instruction text={t("store.howto.combinePdfs.step1.text2")} />
          </li>
          <li>
            <Instruction text={t("store.howto.combinePdfs.step1.text3")} />
          </li>
          <li>
            <Instruction text={t("store.howto.combinePdfs.step1.text4")} />
          </li>
        </ol>
      </TaskStep>
      <TaskStep
        title={t("store.howto.combinePdfs.step2.heading")}
        caption={t("store.howto.combinePdfs.step2.caption")}
        src={media + "/move-page"}
        width={640}
        height={400}
      >
        <ol className="list-decimal space-y-2 ps-6">
          <li>
            <Instruction text={t("store.howto.combinePdfs.step2.text1")} />
          </li>
          <li>
            <Instruction text={t("store.howto.combinePdfs.step2.text2")} />
          </li>
          <li>
            <Instruction text={t("store.howto.combinePdfs.step2.text3")} />
          </li>
          <li>
            <Instruction text={t("store.howto.combinePdfs.step2.text4")} />
          </li>
        </ol>
        <Instruction text={t("store.howto.combinePdfs.step2.text5")} />
      </TaskStep>
      <TaskStep
        title={t("store.howto.combinePdfs.step3.heading")}
        caption={t("store.howto.combinePdfs.step3.caption")}
        src={media + "/order-scans"}
        width={1248}
        height={780}
      >
        <Instruction text={t("store.howto.combinePdfs.step3.text1")} />
        <Instruction text={t("store.howto.combinePdfs.step3.text2")} />
        <ol className="list-decimal space-y-2 ps-6">
          <li>
            <Instruction text={t("store.howto.combinePdfs.step3.text3")} />
          </li>
          <li>
            <Instruction text={t("store.howto.combinePdfs.step3.text4")} />
          </li>
          <li>
            <Instruction text={t("store.howto.combinePdfs.step3.text5")} />
          </li>
          <li>
            <Instruction text={t("store.howto.combinePdfs.step3.text6")} />
          </li>
          <li>
            <Instruction text={t("store.howto.combinePdfs.step3.text7")} />
          </li>
        </ol>
      </TaskStep>
      <TaskStep
        title={t("store.howto.combinePdfs.optional")}
        badge={t("store.howto.combinePdfs.badge")}
        src="/store-preview/mods/pdfcraft-interleave-scans-result.webp"
        width={1280}
        height={800}
        alt={t("store.modSummaries.pdfcraft-interleave-scans")}
        caption={
          <a href={path("/apps/mods/pdfcraft-interleave-scans/")}>
            {t("store.modNames.pdfcraft-interleave-scans")}
          </a>
        }
      >
        <Instruction text={t("store.howto.combinePdfs.modBody")} />
        <StoreActions type="mod" id="pdfcraft-interleave-scans" />
      </TaskStep>
      <section className="max-w-3xl space-y-5 py-8">
        <details className="space-y-3">
          <summary className="cursor-pointer text-[var(--b-text-primary)]">
            {t("store.howto.combinePdfs.method")}
          </summary>
          <Instruction text={t("store.howto.combinePdfs.testing")} />
        </details>
      </section>
      <FurtherReading
        links={[
          [
            t("store.howto.combinePdfs.previewLink"),
            "https://support.apple.com/guide/preview/combine-pdfs-prvw43696/mac",
          ],
          [
            t("store.howto.deletePage.title"),
            "/apps/guides/delete-a-page-from-a-pdf/",
          ],
          [t("store.howto.review"), "/apps/reviews/pdfcraft/"],
        ]}
      />
    </>
  );
}
