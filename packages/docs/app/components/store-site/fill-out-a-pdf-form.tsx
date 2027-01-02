import { useT } from "@agent-native/core/client/i18n";

import {
  PdfIntro,
  Instruction,
  TaskGet,
  FurtherReading,
  TaskHero,
  TaskStep,
} from "./task-guide";

const media = "/store-preview/guides/fill-out-a-pdf-form";

export default function FillPdfForm() {
  const t = useT();

  return (
    <>
      <TaskHero app="pdfcraft" title={t("store.howto.fillForm.title")}>
        <Instruction text={t("store.howto.fillForm.preview")} />
        <PdfIntro text={t("store.howto.pdfcraft")} />
        <a
          className="underline"
          href={media + "/Trail-Permit-Application-blank.pdf"}
          download
        >
          {t("store.howto.fillForm.download")}
        </a>
      </TaskHero>
      <TaskStep
        width={1084}
        height={716}
        title={t("store.howto.fillForm.step1.heading")}
        src={media + "/guide07-step1-add-file"}
        caption={t("store.howto.fillForm.step1.caption")}
      >
        <TaskGet app="pdfcraft" />
        <Instruction text={t("store.howto.fillForm.step1.text1")} />
        <Instruction text={t("store.howto.fillForm.step1.text2")} />
      </TaskStep>
      <TaskStep
        width={1020}
        height={716}
        title={t("store.howto.fillForm.step2.heading")}
        src={media + "/guide07-step2-fill-text"}
        caption={t("store.howto.fillForm.step2.caption")}
      >
        <Instruction text={t("store.howto.fillForm.step2.text1")} />
      </TaskStep>
      <TaskStep
        width={1020}
        height={716}
        title={t("store.howto.fillForm.step3.heading")}
        src={media + "/guide07-step3-tick-checkboxes"}
        caption={t("store.howto.fillForm.step3.caption")}
      >
        <Instruction text={t("store.howto.fillForm.step3.text1")} />
      </TaskStep>
      <TaskStep
        width={1020}
        height={716}
        title={t("store.howto.fillForm.step4.heading")}
        src={media + "/guide07-step4-save-as"}
        caption={t("store.howto.fillForm.step4.caption")}
      >
        <Instruction text={t("store.howto.fillForm.step4.text1")} />
      </TaskStep>
      <TaskStep
        height={770}
        title={t("store.howto.fillForm.step5.heading")}
        src={media + "/guide07-step5-preview-verify"}
        caption={t("store.howto.fillForm.step5.caption")}
      >
        <Instruction text={t("store.howto.fillForm.step5.text1")} />
        <Instruction text={t("store.howto.fillForm.step5.text2")} />
      </TaskStep>
      <FurtherReading
        links={[
          [
            t("store.howto.fillForm.previewLink"),
            "https://support.apple.com/guide/preview/fill-out-and-sign-pdf-forms-prvw35725/mac",
          ],
          [t("store.howto.forms"), "/apps/reviews/pdfcraft/#forms"],
          [t("store.howto.combine"), "/apps/guides/combine-pdfs/"],
        ]}
      />
    </>
  );
}
