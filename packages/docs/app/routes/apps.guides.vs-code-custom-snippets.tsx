// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  TaskGuide,
  FurtherReading,
  TaskHero,
  TaskStep,
  TaskCode,
} from "../components/store-site/task-guide";
import { snippetGuide } from "../components/store-site/task-pages";
import { snippets } from "../components/store-site/task-snippets";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: snippetGuide.title + " | Agent-Native" },
  { name: "description", content: snippetGuide.description },
];
const media = "/store-preview/guides/vs-code-custom-snippets";
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="vs-code" title={snippetGuide.title}>
        A VS Code snippet saves you from retyping the same code. Press{" "}
        <strong>Tab</strong> to fill in the parts that change. Here you’ll
        create a shortcut called <code>rcmp</code> that inserts a React
        component and updates every use of its name as you type.
      </TaskHero>
      <TaskStep
        title="1. Create a project snippet"
        src={media + "/B04-1"}
        caption="Create a snippet file for the open project."
      >
        <p>
          Open an existing React and TypeScript project in{" "}
          <a
            href="https://code.visualstudio.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Visual Studio Code
          </a>{" "}
          on your desktop. The snippet writes code. Your project supplies React,
          its types and the JSX settings.
        </p>
        <p>
          Press <strong>Command+Shift+P</strong> on Mac or{" "}
          <strong>Ctrl+Shift+P</strong> on Windows or Linux. Run{" "}
          <strong>Snippets: Configure Snippets</strong>, choose{" "}
          <strong>New Snippets file</strong> for your project and name it{" "}
          <code>react-components</code>.
        </p>
        <p>
          You can also put{" "}
          <a
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(snippets.reactSnippet.code + "\n")
            }
            download="react-components.code-snippets"
          >
            the snippet file
          </a>{" "}
          directly in the project’s <code>.vscode</code> folder and skip to step
          3. If the file already exists, add the entry inside its outer braces
          to keep your other snippets.
        </p>
      </TaskStep>
      <TaskStep
        title="2. Set up linked placeholders"
        src={media + "/B04-2"}
        caption="Save the rcmp definition in .vscode/react-components.code-snippets."
      >
        <p>
          Replace the entire contents of the new{" "}
          <code>.vscode/react-components.code-snippets</code> file, including
          the braces, with this JSON. Save the file.
        </p>
        <p>
          The number links matching positions. Changing <code>$1</code> renames
          the component and its props interface together. <code>$2</code>{" "}
          controls the prop and <code>$3</code> controls both tags.{" "}
          <code>$0</code> is the final cursor position.
        </p>
        <TaskCode name="reactSnippet" />
      </TaskStep>
      <TaskStep
        title="3. Use the snippet"
        src={media + "/B04-3"}
        caption="One edit changes both tags from section to article."
      >
        <p>
          Create a new TSX component file, such as <code>PriceCard.tsx</code>,
          in your source folder. Type <code>rcmp</code>, select{" "}
          <strong>React TypeScript Component</strong> and press{" "}
          <strong>Enter</strong>. If suggestions stay hidden, press{" "}
          <strong>Ctrl+Space</strong>.
        </p>
        <p>
          Type <code>PriceCard</code>, press <strong>Tab</strong>, type{" "}
          <code>heading</code>, then press <strong>Tab</strong> and type{" "}
          <code>article</code>. Check that the closing tag changed too.
        </p>
        <p>
          If a tag suggestion appears, dismiss it with <strong>Escape</strong>{" "}
          so the next <strong>Tab</strong> takes you below the heading. Type{" "}
          <code>{"<p>Starter plan</p>"}</code> there and save.
        </p>
      </TaskStep>
      <TaskStep
        title="4. Check where the snippet works"
        src={media + "/B04-4"}
        caption="The same prefix in ScopeCheck.jsx leaves rcmp as plain text."
      >
        <p>
          For an optional scope check, use an untitled editor set to JavaScript
          JSX. The video uses <code>ScopeCheck.jsx</code>. Type{" "}
          <code>rcmp</code> and press <strong>Ctrl+Space</strong>. Look for{" "}
          <strong>React TypeScript Component</strong>. It should be absent in
          JSX. Other suggestions may still appear. Press <strong>Escape</strong>{" "}
          to dismiss them.
        </p>
        <p>
          The interface needs TypeScript, so the snippet uses{" "}
          <code>typescriptreact</code>. If it’s missing in{" "}
          <code>PriceCard.tsx</code> too, check the language mode in the status
          bar and make sure you opened the project containing the snippet.
        </p>
      </TaskStep>
      <p>
        To make your own snippet, pick a short <code>prefix</code> and put the
        lines you often retype in <code>body</code>. Give repeated values the
        same number so you only have to enter them once.
      </p>
      <FurtherReading
        links={[
          [
            "VS Code snippet syntax",
            "https://code.visualstudio.com/docs/editing/userdefinedsnippets#_snippet-syntax",
          ],
          ["Compare VS Code alternatives", "/apps/alternatives/vs-code/"],
          ["Customize VS Code (OSS)", "/apps/store/code-server/"],
        ]}
      />
    </TaskGuide>
  );
}
