import { useT } from "@agent-native/core/client/i18n";

import { GuideInstructions as Text } from "./guide-instructions";
import { useStorePath } from "./store-site-flag";
import { TaskHero, TaskStep, TaskGet, FurtherReading } from "./task-guide";

const folder = "/store-preview/guides/edit-text-in-a-psd/";
const photopea = (
  <a href="https://www.photopea.com/" target="_blank" rel="noopener noreferrer">
    {"Photopea"}
  </a>
);

export default function EditText() {
  const t = useT();
  const path = useStorePath();
  return (
    <>
      <TaskHero title={t("store.howto.editPsd.title")} app="photocraft">
        <Text
          text={t("store.howto.editPsd.view")}
          links={{
            question: <strong>{t("store.howto.editPsd.viewQuestion")}</strong>,
            photopea,
          }}
        />
        <Text
          text={t("store.howto.editPsd.edit")}
          links={{
            question: <strong>{t("store.howto.editPsd.editQuestion")}</strong>,
            photocraft: (
              <a
                href={path("/apps/store/photocraft/")}
                target="_blank"
                rel="noopener noreferrer"
              >
                {"PhotoCraft"}
              </a>
            ),
          }}
        />
      </TaskHero>
      <TaskStep
        title={t("store.howto.editPsd.find")}
        src={folder + "psd-layer-eye"}
        caption={
          <Text
            text={t("store.howto.editPsd.practice")}
            links={{
              download: (
                <a download href={folder + "riviera-inter-practice.psd"}>
                  {t("store.howto.editPsd.download")}
                </a>
              ),
            }}
          />
        }
      >
        <TaskGet app="photocraft" />
        <Text text={t("store.howto.editPsd.open")} />
        <Text text={t("store.howto.editPsd.eye")} />
        <Text
          text={t("store.howto.editPsd.flat")}
          links={{
            question: <strong>{t("store.howto.editPsd.noText")}</strong>,
          }}
        />
      </TaskStep>
      <TaskStep
        title={t("store.howto.editPsd.replace")}
        src={folder + "psd-edit-text"}
        caption={t("store.howto.editPsd.replaceCaption")}
      >
        <Text text={t("store.howto.editPsd.change")} />
        <Text
          text={t("store.howto.editPsd.font")}
          links={{
            question: <strong>{t("store.howto.editPsd.warning")}</strong>,
          }}
        />
      </TaskStep>
      <TaskStep
        title={t("store.howto.editPsd.save")}
        src={folder + "psd-save-reopen"}
        caption={t("store.howto.editPsd.saveCaption")}
      >
        <Text text={t("store.howto.editPsd.reopen")} />
      </TaskStep>
      <TaskStep
        title={t("store.howto.editPsd.share")}
        src={folder + "psd-quick-export"}
        caption={t("store.howto.editPsd.shareCaption")}
      >
        <Text text={t("store.howto.editPsd.export")} />
      </TaskStep>
      <section className="grid gap-4 border-t border-[var(--b-border-subtle)] pt-8">
        <h2 className="text-2xl font-semibold">
          {t("store.howto.editPsd.browser")}
        </h2>
        <div className="max-w-[75ch]">
          <Text text={t("store.howto.editPsd.online")} links={{ photopea }} />
        </div>
        <details className="max-w-[75ch]">
          <summary className="cursor-pointer font-medium">
            {t("store.howto.editPsd.checked")}
          </summary>
          <p className="mt-3">{t("store.howto.editPsd.method")}</p>
        </details>
      </section>
      <FurtherReading
        links={[
          [
            t("store.howto.editPsd.review"),
            "/apps/reviews/photocraft/#template-test",
          ],
          [t("store.howto.editPsd.compare"), "/apps/alternatives/photoshop/"],
        ]}
      />
    </>
  );
}
