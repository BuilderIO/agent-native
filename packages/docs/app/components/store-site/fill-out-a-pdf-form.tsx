import { useT } from "@agent-native/core/client/i18n";
import { Highlights } from "./store-highlights";

import { TaskGet, FurtherReading, TaskHero, TaskStep } from "./task-guide";


const media = "/store-preview/guides/fill-out-a-pdf-form";

export default function FillPdfForm() {
  const t = useT();
  
  return (
    <>
      <TaskHero app="pdfcraft" title={t("store.howto.fillForm.title")}><p>{t("store.howto.fillForm.description")}</p><a className="underline" href={media + "/Trail-Permit-Application-blank.pdf"} download>{t("store.howto.fillForm.download")}</a></TaskHero>
      <TaskStep
        width={1180}
        height={770}
        title={t("store.howto.fillForm.step1.heading")}
        src={media + "/guide07-step1-add-file"}
        caption={t("store.howto.fillForm.step1.caption")}
      >
        <p className="[&_strong]:font-semibold [&_strong]:[unicode-bidi:isolate]"><Highlights text={t("store.howto.fillForm.step1.text1")} /></p>
        <TaskGet app="pdfcraft" />
        <p className="[&_strong]:font-semibold [&_strong]:[unicode-bidi:isolate]"><Highlights text={t("store.howto.fillForm.step1.text2")} /></p>
      </TaskStep>
      <TaskStep
        width={1180}
        height={770}
        title={t("store.howto.fillForm.step2.heading")}
        src={media + "/guide07-step2-fill-text"}
        caption={t("store.howto.fillForm.step2.caption")}
      >
        <p className="[&_strong]:font-semibold [&_strong]:[unicode-bidi:isolate]"><Highlights text={t("store.howto.fillForm.step2.text1")} /></p>
      </TaskStep>
      <TaskStep
        width={1180}
        height={770}
        title={t("store.howto.fillForm.step3.heading")}
        src={media + "/guide07-step3-tick-checkboxes"}
        caption={t("store.howto.fillForm.step3.caption")}
      >
        <p className="[&_strong]:font-semibold [&_strong]:[unicode-bidi:isolate]"><Highlights text={t("store.howto.fillForm.step3.text1")} /></p>
      </TaskStep>
      <TaskStep
        width={1180}
        height={770}
        title={t("store.howto.fillForm.step4.heading")}
        src={media + "/guide07-step4-save-as"}
        caption={t("store.howto.fillForm.step4.caption")}
      >
        <p className="[&_strong]:font-semibold [&_strong]:[unicode-bidi:isolate]"><Highlights text={t("store.howto.fillForm.step4.text1")} /></p>
      </TaskStep>
      <TaskStep
        height={770}
        title={t("store.howto.fillForm.step5.heading")}
        src={media + "/guide07-step5-preview-verify"}
        caption={t("store.howto.fillForm.step5.caption")}
      >
        <p className="[&_strong]:font-semibold [&_strong]:[unicode-bidi:isolate]"><Highlights text={t("store.howto.fillForm.step5.text1")} /></p>
        <p className="[&_strong]:font-semibold [&_strong]:[unicode-bidi:isolate]"><Highlights text={t("store.howto.fillForm.step5.text2")} /></p>
      </TaskStep>
      <FurtherReading
        links={[
          [t("store.howto.forms"), "/apps/reviews/pdfcraft/#forms"],
          [t("store.howto.combine"), "/apps/guides/combine-pdfs/"],
        ]}
      />
    </>
  );
}
