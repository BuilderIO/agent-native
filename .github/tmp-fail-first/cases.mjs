// The tests that the repair adds or changes, and what each one must show on the code before the repair.
// `fault` looks at the value that the test compared. A test that breaks for another reason, such as something that
// doesn't exist there yet, compares nothing or something else and doesn't count.
import { isDeepStrictEqual as same } from "node:util";

const chat = "vs/workbench/contrib/chat/test/browser/";
export const files = [
  chat + "widget/chatWidget.test.ts",
  chat + "attachments/implicitContextAttachment.test.ts",
  chat + "agentSessions/agentHostChatContribution.test.ts",
  chat + "chatEditing/chatEditingService.test.ts",
  "vs/workbench/contrib/skin/test/browser/inlineEditText.test.ts",
  // No new tests, but the repair changes what it covers.
  chat + "actions/chatExecuteActions.test.ts",
];

/** These run on the repaired code only, each in a run of its own, by title. With `only`, no other test of the file runs. */
const titleBar =
  "the main title bar has a row of its own in high contrast, where the look does not show";
export const titleBarRow = {
  files: ["vs/sessions/test/browser/titlebarPart.test.ts"],
  only: titleBar,
  cases: [{ id: "TITLE_BAR_CONTRAST", title: titleBar }],
};
export const runButton = {
  files: ["vs/sessions/contrib/chat/test/browser/runScriptAction.test.ts"],
  cases: [
    {
      id: "RUN_CENTER",
      title: "contributes run dropdown to TitleBarCenterRight before Open in VS Code",
    },
    {
      id: "RUN_LOOK",
      title:
        "shows the run dropdown with the session actions only in the main window while the look shows",
    },
    {
      id: "RUN_ACTIONS",
      title:
        "the dropdown's configure actions are registered once, statically: switching between sessions with different tasks leaves every menu alone",
    },
  ],
};
const sorted = (list) => (Array.isArray(list) ? [...list].sort() : list);

export const cases = [
  ...["sent", "queued", "refused", "failed", "closed"].map((outcome) => ({
    id: "TAB_WAITS_" + outcome.toUpperCase(),
    title: `a click on another chat's tab waits for a message on its way, and the last one happens once it is ${outcome}`,
    // All three clicks left the chat while its message was on its way.
    fault: (actual) =>
      same(sorted(actual?.during?.opened), ["/existing-b", "/existing-c", "new"]),
  })),
  {
    id: "TAB_HANGS",
    title:
      "a click on another chat's tab can go to an editor when the message on its way hangs",
    fault: (actual) => same(actual?.during?.opened, ["/existing-b"]),
  },
  ...["sent", "cancelled", "failed"].map((outcome) => ({
    id: "EDITED_MESSAGE_" + outcome.toUpperCase(),
    title: `a click on another chat's tab waits from the start of an edited message, before the files are restored, until it is ${outcome}`,
    fault: (actual) => same(actual?.asking?.opened, ["/existing-b"]),
  })),
  ...[
    ["LOOK_OFF", "the look is switched off"],
    ["PANE_HIDDEN", "the pane is hidden and shown again"],
    ["OTHER_CHAT", "another chat is shown"],
  ].map(([id, change]) => ({
    id: "WAIT_ENDS_" + id,
    title: `a click on another chat's tab that waits for a message on its way ends with its notice when ${change}`,
    fault: (actual) => same(actual?.during?.opened, ["/existing-b"]),
  })),
  {
    id: "CLOSED_TAB_WAITS",
    title:
      "a tab closed while its first message is on its way shows that it waits under its new address too",
    fault: (actual) => same(actual?.during?.opened, ["/existing-b"]),
  },
  {
    id: "TAB_IN_EDITOR",
    title:
      "a click on the tab of a chat that is open in an editor shows that editor, also while a message is on its way",
    // The chat pane opens it too, during the send.
    fault: (actual) => same(actual?.during?.opened, ["/existing-b"]),
  },
  ...[
    ["TEXT", "a", "the shown chat with unsent text"],
    ["FILE", "a", "the shown chat with an unsent attachment"],
    ["KEY", "a", "the shown chat with unsent text, with the Delete key,"],
    ["BACK_TEXT", "b", "a chat that is not shown with unsent text"],
    ["BACK_FILE", "b", "a chat that is not shown with an unsent attachment"],
  ].flatMap(([id, tab, name]) =>
    [
      ["YES", "closes it after a yes"],
      ["CANCEL", "changes nothing after Cancel"],
    ].map(([answer, result]) => ({
      id: `CLOSE_${id}_${answer}`,
      title: `closing the tab of ${name} asks first and ${result}`,
      // The tab went at once, without a question.
      fault: (actual) =>
        actual?.asking?.questions === 0 &&
        same(
          actual.asking.tabs,
          ["/existing-a", "/existing-b", "/existing-c"].filter(
            (title) => title !== `/existing-${tab}`,
          ),
        ),
    })),
  ),
  ...[
    ["TEXT", "changed text"],
    ["FILE", "nothing but an added attachment"],
  ].map(([id, change]) => ({
    id: "CLOSE_EDITED_" + id,
    title: `closing the tab of a chat asks first when an earlier message that is being edited has ${change}, and Cancel keeps it`,
    // The tab went at once, without a question.
    fault: (actual) =>
      same(actual, {
        questions: 0,
        cleared: [],
        opened: ["/existing-b"],
        tabs: ["/existing-b", "/existing-c"],
        isEditing: true,
      }),
  })),
  // The chat pane opened the neighbor too, which was open in an editor.
  {
    id: "NEXT_IN_EDITOR",
    title:
      "closing the tab of the shown chat leaves a chat that is open in an editor there and shows the nearest other one",
    fault: (actual) =>
      same(actual, {
        questions: 0,
        cleared: [],
        opened: ["/existing-c"],
        tabs: ["/existing-a", "/existing-c", "/existing-d"],
      }),
  },
  {
    id: "EDITOR_DURING_WAIT",
    title:
      "a click on a tab and closing one each leave a chat alone that is opened in an editor while a message is on its way",
    // Neither waited, so the chat pane had opened it before the editor did.
    fault: (actual) =>
      same(actual?.map?.(({ act, during, opened }) => ({ act, during, opened })), [
        { act: "click", during: ["/existing-b"], opened: ["/existing-b"] },
        { act: "close", during: ["/existing-b"], opened: ["/existing-b"] },
      ]),
  },
  {
    id: "ALL_IN_EDITORS",
    title:
      "closing the tab of the shown chat shows a new chat when every other one is open in an editor",
    fault: (actual) =>
      same(actual?.hidden?.tabs, ["/existing-a", "/existing-b"]) &&
      same(actual?.shown, ["/existing-b"]),
  },
  {
    id: "CLOSE_COMES_TO_FRONT",
    title:
      "a chat that comes to the front while its tab asks makes room for another chat once it closes",
    // The tab went at once, so showing the chat again made a new one, which stayed.
    fault: (actual) => same(actual, { questions: 0, opened: [], length: 3 }),
  },
  {
    id: "INLINE_TEXT_KEPT",
    title:
      "two editors of one file each keep what was typed in them when the file changes",
    fault: (actual) => same(actual, { closed: [true, true], again: ["", ""] }),
  },
  // These hold what must stay as it is, so they pass on both sides. The code of the review bar isn't switched back.
  ...["the shown chat", "a chat that is not shown"].map((name, index) => ({
    id: "CLOSE_EMPTY_" + (index ? "BACK" : "SHOWN"),
    title: `closing the tab of ${name} asks nothing when nothing is unsent`,
  })),
  { id: "INLINE_TEXT_ESCAPE", title: "what was typed is gone after Escape" },
  ...[false, true].map((look) => ({
    id: "CHIPS_LOOK_" + (look ? "ON" : "OFF"),
    title: `the chips of the open file and the selection are visible and work (look: ${look})`,
  })),
  ...["codex", "claude"].flatMap((agent) =>
    [false, true].map((look) => ({
      id: `OPEN_FILE_${agent.toUpperCase()}_LOOK_${look ? "ON" : "OFF"}`,
      title: `${agent} receives the open file that is shown as a suggestion, as in standard VS Code (look: ${look})`,
    })),
  ),
  {
    id: "KEEP_ALL",
    title:
      "Keep all in the review bar keeps what a person typed after the agent changed the file",
    afterOnly: true,
  },
  {
    id: "UNDO_FILE",
    title:
      "Undo in the review bar keeps what a person typed after the agent changed the file",
    afterOnly: true,
  },
];
