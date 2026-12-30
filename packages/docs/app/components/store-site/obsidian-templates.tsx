import { useT } from "@agent-native/core/client/i18n";

import { GuideInstructions as Text } from "./guide-instructions";
import { FurtherReading, TaskHero, TaskCode, TaskStep } from "./task-guide";
const media = "/store-preview/guides/obsidian-templates";
// Preserve the exact template bytes, including the date placeholder in YAML.
const template =
  '---\ndate: "{{date}}"\ntype: build-log\n---\n\n# Build Log {{date}}\n\n## Focus\n- \n\n## Decisions\n| Decision | Why | Revisit if |\n| --- | --- | --- |\n|  |  |  |\n\n## Next experiment\n- Hypothesis: \n- Smallest test: \n- Stop condition: \n\n## Open questions\n- \n';
export default function ObsidianTemplates() {
  const t = useT();
  return (
    <>
      <TaskHero app="obsidian" title={t("store.howto.obsidianTemplates.title")}>
        {t("store.howto.obsidianTemplates.lead")}
      </TaskHero>
      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2">
        <div className="grid gap-4">
          <h2 className="text-2xl font-semibold">
            {t("store.howto.obsidianTemplates.choose")}
          </h2>
          <Text text={t("store.howto.obsidianTemplates.question")} />
          <Text
            text={t("store.howto.obsidianTemplates.create")}
            links={{
              md: (
                <a
                  href={
                    "data:text/markdown;charset=utf-8," +
                    encodeURIComponent(template)
                  }
                  download="daily-build-log.md"
                >
                  daily-build-log.md
                </a>
              ),
            }}
          />
          <Text text={t("store.howto.obsidianTemplates.yaml")} />
        </div>
        <div dir="ltr">
          <TaskCode name="dailyDate" label="daily-build-log.md" />
        </div>
      </section>
      <TaskStep
        width={676}
        height={520}
        title={t("store.howto.obsidianTemplates.folder")}
        src={media + "/B08-2"}
        caption={t("store.howto.obsidianTemplates.folderCaption")}
      >
        <Text text={t("store.howto.obsidianTemplates.plugins")} />
      </TaskStep>
      <TaskStep
        width={676}
        height={520}
        title={t("store.howto.obsidianTemplates.connect")}
        src={media + "/B08-3"}
        caption={t("store.howto.obsidianTemplates.connectCaption")}
      >
        <Text text={t("store.howto.obsidianTemplates.file")} />
        <Text text={t("store.howto.obsidianTemplates.settings")} />
      </TaskStep>
      <TaskStep
        width={760}
        height={700}
        title={t("store.howto.obsidianTemplates.log")}
        src={media + "/B08-4"}
        caption={t("store.howto.obsidianTemplates.logCaption")}
      >
        <Text text={t("store.howto.obsidianTemplates.command")} />
        <Text text={t("store.howto.obsidianTemplates.experiment")} />
        <Text text={t("store.howto.obsidianTemplates.reopen")} />
      </TaskStep>
      <Text
        text={t("store.howto.obsidianTemplates.practice")}
        links={{
          zip: (
            <a href={media + "/build-log-vault.zip"} download>
              {t("store.howto.obsidianTemplates.download")}
            </a>
          ),
        }}
      />
      <FurtherReading
        links={[
          [
            t("store.howto.obsidianTemplates.daily"),
            "https://help.obsidian.md/plugins/daily-notes",
          ],
          [
            t("store.howto.obsidianTemplates.variables"),
            "https://help.obsidian.md/plugins/templates",
          ],
        ]}
      />
    </>
  );
}
