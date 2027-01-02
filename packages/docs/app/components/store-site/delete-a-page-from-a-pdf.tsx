import { useT } from "@agent-native/core/client/i18n";

import {
  PdfIntro,
  Instruction,
  TaskGet,
  FurtherReading,
  TaskHero,
  TaskStep,
} from "./task-guide";

const media = "/store-preview/guides/delete-a-page-from-a-pdf";

export default function DeletePdfPage() {
  const t = useT();

  return (
    <>
      <TaskHero app="pdfcraft" title={t("store.howto.deletePage.title")}>
        <Instruction text={t("store.howto.deletePage.preview")} />
        <PdfIntro text={t("store.howto.pdfcraft")} />
        <a
          className="underline"
          href={media + "/sample5-original.pdf"}
          download
        >
          {t("store.howto.deletePage.download")}
        </a>
      </TaskHero>
      <TaskStep
        width={1056}
        height={660}
        title={t("store.howto.deletePage.step1.heading")}
        src={media + "/step1-select-page"}
        caption={t("store.howto.deletePage.step1.caption")}
      >
        <TaskGet app="pdfcraft" />
        <Instruction text={t("store.howto.deletePage.step1.text1")} />
        <Instruction text={t("store.howto.deletePage.step1.text2")} />
        <Instruction text={t("store.howto.deletePage.step1.text3")} />
      </TaskStep>
      <TaskStep
        width={1056}
        height={660}
        title={t("store.howto.deletePage.step2.heading")}
        src={media + "/step2-delete-page"}
        caption={t("store.howto.deletePage.step2.caption")}
      >
        <Instruction text={t("store.howto.deletePage.step2.text1")} />
        <Instruction text={t("store.howto.deletePage.step2.text2")} />
      </TaskStep>
      <TaskStep
        title={t("store.howto.deletePage.step3.heading")}
        src={media + "/step3-save-copy"}
        caption={t("store.howto.deletePage.step3.caption")}
      >
        <Instruction text={t("store.howto.deletePage.step3.text1")} />
        <Instruction text={t("store.howto.deletePage.step3.text2")} />
      </TaskStep>
      <TaskStep
        width={1266}
        height={756}
        title={t("store.howto.deletePage.step4.heading")}
        src={media + "/step4-reopen-both"}
        caption={t("store.howto.deletePage.step4.caption")}
      >
        <Instruction text={t("store.howto.deletePage.step4.text1")} />
      </TaskStep>
      <FurtherReading
        links={[
          [
            t("store.howto.deletePage.previewLink"),
            "https://support.apple.com/guide/preview/add-delete-or-move-pdf-pages-prvw11793/mac",
          ],
          [t("store.howto.combine"), "/apps/guides/combine-pdfs/"],
          [t("store.howto.review"), "/apps/reviews/pdfcraft/"],
        ]}
      />
    </>
  );
}
