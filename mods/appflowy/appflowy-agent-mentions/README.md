# Agent mentions

[Get Agent mentions](https://www.agent-native.com/apps/?utm_source=github&utm_medium=referral&utm_content=mod-readme&tab=mods&mod=appflowy-agent-mentions) and reopen AppFlowy from Agent-Native.

Type **@** to see connected assistants in the usual AppFlowy menu. Add “@Claude turn this into a checklist” at the end of a paragraph and press **Command + Return**. To comment on a selection, highlight the passage first, press **Command + Return** and type “@ChatGPT what’s missing?” Check the recipient and text, then choose **Ask**. ChatGPT uses Codex when no assistant named ChatGPT is connected.

Only the chosen text and question go to the local assistant thread. The reply appears with the passage. Choose **Copy reply** or **Insert below**. Undo removes the inserted paragraph. Closing the dialog leaves the note untouched.

Uninstall the mod and reopen AppFlowy to turn off mentions. Saved paragraphs, Export Markdown and the selection toolbar are independent.

This AGPL-3.0 patch applies after the base patches in [SOURCE.md](../SOURCE.md). Run the parsing and routing tests from that checkout with `dart --enable-asserts frontend/appflowy_flutter/test/agent_native/mention_text_test.dart`.
