<picture>
  <source
    media="(prefers-color-scheme: dark)"
    srcset="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F5476444e54ee4a958966c90caca468e3"
  />
  <source
    media="(prefers-color-scheme: light)"
    srcset="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F7628600bc10a4940b78f42c5df7628b0"
  />
  <img
    alt="Agent-Native"
    src="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F7628600bc10a4940b78f42c5df7628b0"
  />
</picture>

# Apps that adapt to every person.

Pick a free, open-source app from the **Agent-Native** Store. Make it yours by telling your agent what to change or installing mods from the community.

**[Download for Mac](https://www.agent-native.com/download/?utm_source=github&utm_medium=referral&utm_content=readme)** · [Browse apps](https://www.agent-native.com/apps/?utm_source=github&utm_medium=referral&utm_content=readme) · [Browse mods](https://www.agent-native.com/apps/?tab=mods&utm_source=github&utm_medium=referral&utm_content=readme) · [Windows and Linux waitlist](https://www.agent-native.com/download/?utm_source=github&utm_medium=referral&utm_content=readme#platforms)

## A whole store of free apps

<table>
<tr>
<td width="33%" valign="top">
<a href="https://www.agent-native.com/apps/store/figcraft/?utm_source=github&amp;utm_medium=referral&amp;utm_content=readme"><img src="packages/docs/public/store-preview/apps/figcraft.webp" alt="A sunset poster on the FigCraft canvas" width="100%"><br><strong>FigCraft</strong></a><br>
Design interfaces and posters.
</td>
<td width="33%" valign="top">
<a href="https://www.agent-native.com/apps/store/excalidraw/?utm_source=github&amp;utm_medium=referral&amp;utm_content=readme"><img src="packages/docs/public/store-preview/apps/excalidraw.webp" alt="A hand-drawn shipping workflow in Excalidraw" width="100%"><br><strong>Excalidraw</strong></a><br>
Sketch diagrams and flows.
</td>
<td width="33%" valign="top">
<a href="https://www.agent-native.com/apps/store/t3/?utm_source=github&amp;utm_medium=referral&amp;utm_content=readme"><img src="packages/docs/public/store-preview/apps/t3.webp" alt="A project and its coding sessions in T3 Code" width="100%"><br><strong>T3 Code</strong></a><br>
Work with coding agents.
</td>
</tr>
</table>

[Explore the App Store](https://www.agent-native.com/apps/?utm_source=github&utm_medium=referral&utm_content=readme) for more apps to edit photos, manage your inbox, plan your week, and write code.

## Describe a change. See it happen.

Say you export dozens of images a day. Every time, you open the same menu, pick PNG, and choose the same size. Open [PhotoCraft](https://www.agent-native.com/apps/store/photocraft/?utm_source=github&utm_medium=referral&utm_content=readme), connect an agent like Claude, and type this in the sidebar.

> Add a Quick Export button next to Share. Save a PNG at twice the size with one click.

In a supported app’s source editor, preview the change and ask for adjustments. Once you keep the button, you can use it on every photo.

Source editing is in preview on Apple silicon Macs. [Get started with desktop apps](https://www.agent-native.com/docs/desktop/?utm_source=github&utm_medium=referral&utm_content=readme).

## Install mods from others

A mod is a change you can add to an app. Choose **Explore without AI** to try one without connecting an AI account.

| App | Mod | What changes |
| --- | --- | --- |
| FigCraft | [Classic Layout](https://www.agent-native.com/apps/?tab=mods&mod=figcraft-classic-tools&utm_source=github&utm_medium=referral&utm_content=readme) | Move labeled tools above the canvas. |
| Excalidraw | [Code Window](https://www.agent-native.com/apps/?tab=mods&mod=excalidraw-code-window&utm_source=github&utm_medium=referral&utm_content=readme) | Put editable code right beside your diagram. |
| T3 Code | [Simple Sidebar](https://www.agent-native.com/apps/?tab=mods&mod=simple-sidebar&utm_source=github&utm_medium=referral&utm_content=readme) | Keep each chat on one line and pin favorites. |
| T3 Code | [Inbox](https://www.agent-native.com/apps/?tab=mods&mod=inbox&utm_source=github&utm_medium=referral&utm_content=readme) | See which chats need an answer or approval. |

You can combine mods. Try **Simple Sidebar** and **Inbox** together in T3 Code, then remove either one independently.

[See all mods](https://www.agent-native.com/apps/?tab=mods&utm_source=github&utm_medium=referral&utm_content=readme) · [How to install and undo mods](https://www.agent-native.com/docs/mods/?utm_source=github&utm_medium=referral&utm_content=readme)

## One agent across your apps

Imagine leaving a comment in FigCraft that says “@Claude, update the poster with Friday’s date and put it on slide three.” Your agent edits the poster and adds it to your deck. [Watch the concept demo](https://www.agent-native.com/?utm_source=github&utm_medium=referral&utm_content=readme#store-selection).

## Create your own app

The [Agent-Native framework](./FRAMEWORK.md) lets you build an app where people and agents use the same tools and work on the same data.

### Quick start

```bash
npx --yes @agent-native/core@latest create my-agent --standalone --template chat
```

[Framework guide](./FRAMEWORK.md) · [Example apps](./FRAMEWORK.md#open-source-agents) · [Developer docs](https://www.agent-native.com/docs/getting-started/?utm_source=github&utm_medium=referral&utm_content=readme)

## Community

Join [Discord](https://discord.gg/qm82StQ2NC) to share what you’ve built or get help.

## Contributing

Want to send a change back? Start with [CONTRIBUTING.md](./CONTRIBUTING.md). [DEVELOPMENT.md](./DEVELOPMENT.md) covers local setup, workspace structure, and guard scripts.

## License

MIT
