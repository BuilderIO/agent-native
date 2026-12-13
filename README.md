# Agent-Native

**Software that adapts to every person.**

Download an open-source app, install a mod, or tell your agent what you want to change.

[Download for macOS](https://www.agent-native.com/download?utm_source=github&utm_medium=referral&utm_content=readme) · [Browse apps](https://www.agent-native.com/apps?utm_source=github&utm_medium=referral&utm_content=readme) · [Build an app](#create-an-app)

![FigCraft adds color-coded layers, moves the toolbar to the top and filters the design to editable text](.github/readme/figcraft.gif)

_Concept preview · Install Layer colors, then ask Claude to move the toolbar to the top and add a Text only button. Edit the headline without moving the artwork._

## Make an app yours

1. **Get the desktop app.** Open Agent-Native on your Mac. Work in the app on its own or bring an agent into the conversation.
2. **[Browse apps](https://www.agent-native.com/apps?utm_source=github&utm_medium=referral&utm_content=readme).** Start with an existing project like FigCraft for design or PhotoCraft for photo editing.
3. **Modify the app.** Choose a mod or describe the change in your own words. Preview the result before you keep it.

The desktop Store and source editing are in preview. Available mods and editing capabilities vary by app.

## Create an app

The [Agent-Native framework](https://www.agent-native.com/docs?utm_source=github&utm_medium=referral&utm_content=readme) gives your interface and your agent the same controls. Define an action once, then use it from a button or a prompt. Give the agent context about what’s selected so it can work on the same thing you’re looking at.

Start with a TypeScript app you can customize and share.

```bash
npx --yes @agent-native/core@latest create my-agent --standalone --template chat
```

[Getting started](https://www.agent-native.com/docs/getting-started?utm_source=github&utm_medium=referral&utm_content=readme) · [Shared actions](https://www.agent-native.com/docs/actions-overview?utm_source=github&utm_medium=referral&utm_content=readme) · [Context awareness](https://www.agent-native.com/docs/context-awareness?utm_source=github&utm_medium=referral&utm_content=readme)

## Contribute

See [Contributing](./CONTRIBUTING.md) and [local development](./DEVELOPMENT.md), or join the community on [Discord](https://discord.gg/qm82StQ2NC).

[MIT license](./LICENSE) · [CLI telemetry and opt-out](https://www.agent-native.com/docs/telemetry?utm_source=github&utm_medium=referral&utm_content=readme)
