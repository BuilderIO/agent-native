import { useT } from "@agent-native/core/client/i18n";

import {
  TaskCustomization,
  FurtherReading,
  TaskHero,
  TaskStep,
  TaskCode,
} from "./task-guide";
import { snippets } from "./task-snippets";

const media = "/store-preview/guides/vs-code-custom-snippets";
function Text({ text }: { text: string }) {
  return (
    <p className="[overflow-wrap:anywhere] [&_[dir=ltr]]:[unicode-bidi:isolate]">
      {text
        .split(/(\*\*[^*]+\*\*|Visual Studio Code|`[^`]+`|rcmp|Tab)/)
        .map((part, i) => {
          if (i % 2 === 0) return part;
          if (part.startsWith("**"))
            return (
              <strong key={i} dir="ltr">
                {part.slice(2, -2)}
              </strong>
            );
          if (part === "Visual Studio Code")
            return (
              <a
                key={i}
                href="https://code.visualstudio.com/"
                target="_blank"
                rel="noopener noreferrer"
              >
                {part}
              </a>
            );
          const literal = part.startsWith("`") ? part.slice(1, -1) : part;
          if (/^(Command|Ctrl|Tab|Enter|Escape)/.test(literal))
            return (
              <kbd key={i} dir="ltr">
                {literal}
              </kbd>
            );
          return (
            <code dir="ltr" key={i}>
              {literal}
            </code>
          );
        })}
    </p>
  );
}
export default function VsSnippets() {
  const t = useT();
  return (
    <>
      <TaskHero app="vs-code" title={t("store.howto.vsSnippets.title")}>
        <Text text={t("store.howto.vsSnippets.description")} />
      </TaskHero>
      <TaskStep
        title={t("store.howto.vsSnippets.create")}
        caption={t("store.howto.vsSnippets.fileCaption")}
        src={media + "/B04-1"}
      >
        <Text text={t("store.howto.vsSnippets.project")} />
        <Text text={t("store.howto.vsSnippets.configure")} />
        <a
          className="underline"
          href={
            "data:application/json;charset=utf-8," +
            encodeURIComponent(snippets.reactSnippet.code + "\n")
          }
          download="react-components.code-snippets"
        >
          {t("store.howto.vsSnippets.download")}
        </a>
        <Text text={t("store.howto.vsSnippets.merge")} />
      </TaskStep>
      <TaskStep
        title={t("store.howto.vsSnippets.placeholders")}
        caption={t("store.howto.vsSnippets.jsonCaption")}
        src={media + "/B04-2"}
      >
        <Text text={t("store.howto.vsSnippets.save")} />
        <Text text={t("store.howto.vsSnippets.fields")} />
        <div dir="ltr">
          <TaskCode
            name="reactSnippet"
            label="react-components.code-snippets"
          />
        </div>
      </TaskStep>
      <TaskStep
        title={t("store.howto.vsSnippets.use")}
        caption={t("store.howto.vsSnippets.tagsCaption")}
        src={media + "/B04-3"}
      >
        <Text text={t("store.howto.vsSnippets.expand")} />
        <Text text={t("store.howto.vsSnippets.example")} />
        <Text text={t("store.howto.vsSnippets.finish")} />
        <Text text={t("store.howto.vsSnippets.troubleshooting")} />
        <Text text={t("store.howto.vsSnippets.adapt")} />
      </TaskStep>
      <TaskCustomization
        title={t("store.howto.vsSnippets.customize")}
        app="VS Code (OSS)"
        id="code-server"
        mods={["code-server-ask-selection", "code-server-route-comments"]}
        prompt={t("store.howto.vsSnippets.prompt")}
        src="/store-preview/mods/code-server-ask-selection"
        caption={t("store.modNames.code-server-ask-selection")}
      />
      <FurtherReading
        links={[
          [
            t("store.howto.vsSnippets.syntax"),
            "https://code.visualstudio.com/docs/editing/userdefinedsnippets#_snippet-syntax",
          ],
          [t("store.howto.vsSnippets.compare"), "/apps/alternatives/vs-code/"],
        ]}
      />
    </>
  );
}
