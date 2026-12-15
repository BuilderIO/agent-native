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

# Agent-Native

**Apps that adapt to every person.**

Start with a free, open-source app. Ask an agent like Claude to change how it works, or install a mod someone else built.

[Download for Mac](https://www.agent-native.com/download?utm_source=github&utm_medium=referral&utm_content=readme) · [Browse apps](https://www.agent-native.com/apps/?utm_source=github&utm_medium=referral&utm_content=readme) · [Browse mods](https://www.agent-native.com/apps/?tab=mods&utm_source=github&utm_medium=referral&utm_content=readme)

Using Windows or Linux? [Join the desktop waitlist](https://www.agent-native.com/download/?utm_source=github&utm_medium=referral&utm_content=readme#platforms) to get an email when your version is available.

## Make an app your own

Open [Apps and mods](https://www.agent-native.com/docs/desktop/?utm_source=github&utm_medium=referral&utm_content=readme) for a walkthrough, or start with one of these changes.

- **Try a mod without connecting an AI account.** Choose **Explore without AI**, then add Code Window to Excalidraw to put editable code beside a diagram.
- **Combine mods.** In [T3 Code](https://www.agent-native.com/apps/store/t3/?utm_source=github&utm_medium=referral&utm_content=readme), pair Simple Sidebar with Inbox to keep the thread list compact and see which chats need you.
- **Ask for a change.** Connect your agent, open a supported app’s source editor, and describe what you want. Try “Add a one-click PNG export button next to Share.” Review the preview before you keep it.

Source editing is in preview. Support varies by app and currently requires an Apple silicon Mac.

![PhotoCraft’s Layers and Properties panels beside a poster as the editor toggles between blue and teal](.github/readme/photocraft.gif)

_Manual edit in PhotoCraft 0.24.6 using its built-in tools._

## Build your own app

Agent-Native is an open-source TypeScript framework for building agents that pair autonomous work with a purpose-built UI. Define each capability once as an [action](https://agent-native.com/docs/actions-overview?utm_source=github&utm_medium=referral&utm_content=readme): the agent uses it as a tool, and the UI calls it from code.

## Quick start

```bash
npx --yes @agent-native/core@latest create my-agent --standalone --template chat
```

Follow the [getting started guide](https://agent-native.com/docs/getting-started?utm_source=github&utm_medium=referral&utm_content=readme) for a full intro to the framework.

## Why build agents with UIs?

Coding agents work with more than a text box. Their environment provides context, tools, files, tests, and previews that make their capabilities and results visible.

Knowledge work needs that same kind of environment. A UI shows what an agent can do and gives people familiar ways to inspect, edit, approve, and share its work.

## How Agent-Native works

- **[Shared actions](https://agent-native.com/docs/actions-overview?utm_source=github&utm_medium=referral&utm_content=readme).** The agent calls each capability as a tool, and the UI calls it from code. Both paths use the same validation, permissions, and implementation.
- **[Shared data](https://agent-native.com/docs/server-database?utm_source=github&utm_medium=referral&utm_content=readme).** Work done by the agent appears in the UI, and work done in the UI is available to the agent.
- **[Shared application state](https://agent-native.com/docs/context-awareness?utm_source=github&utm_medium=referral&utm_content=readme).** The agent receives relevant UI state, such as the current page, selected record, or active view.

The agent does not click through the UI. It works through the same action layer as the UI.

### Example: a shared action

Create `actions/hello.ts`:

```ts
import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

// One action powers every app surface: UI, agent, HTTP, MCP, A2A, and CLI.
export default defineAction({
  description: "Return a friendly greeting.",
  schema: z.object({
    name: z.string().default("world").describe("Name to greet"),
  }),
  http: { method: "GET" },
  run: async ({ name }) => {
    return { message: `Hello, ${name}!` };
  },
});
```

The agent receives `hello` as a tool. React calls the same function with `useActionQuery("hello", { name: "Alex" })`. Agent-Native also exposes it through HTTP, MCP, A2A, and the CLI.

Actions may set `persistInChatHistory: false` for sensitive results. Live tool calls and the current UI retain their values, while durable chat, trace and audit payloads omit private tool inputs and results. Visible assistant prose is saved in chat history and may quote data from the action. Private-turn prose remains excluded from traces and sanitized model history. Later requests use the server's sanitized thread history; unavailable projections return a retryable error. Browser caching is controlled separately with `persistInBrowser: false`. The current model invocation still receives the tool result. Private turns skip Context Xray transformation and manifest persistence. This policy does not erase historical records.

Private approvals retain an opaque server approval ID, with server-keyed argument checks. Pending approvals created before this format or before a server encryption-key rotation require a new approval. An interrupted turn that already dispatched a private tool cannot safely reconstruct its omitted input and result, so automatic recovery stops and requires a new turn. A verified approval-only pause that did not execute remains resumable.

## Included

- **[Agent chat](https://agent-native.com/docs/agent-surfaces?utm_source=github&utm_medium=referral&utm_content=readme):** Let people delegate work, ask questions, and review results in the same UI.
- **[Authentication and permissions](https://agent-native.com/docs/authentication?utm_source=github&utm_medium=referral&utm_content=readme):** Control who can access and change shared work.
- **[Skills and memory](https://agent-native.com/docs/agent-resources?utm_source=github&utm_medium=referral&utm_content=readme):** Give agents reusable expertise and persistent context.
- **[Automations](https://agent-native.com/docs/automations?utm_source=github&utm_medium=referral&utm_content=readme):** Run agent work on schedules or events.
- **[Agent teams](https://agent-native.com/docs/agent-teams?utm_source=github&utm_medium=referral&utm_content=readme):** Delegate work to specialist agents in the same workspace or across connected agents.
- **[PostgreSQL backend](https://agent-native.com/docs/server-database?utm_source=github&utm_medium=referral&utm_content=readme):** Use PostgreSQL in production and PGlite for local development on any Nitro-compatible host.

### Example: edit a running app visually

Use `/visual-edit` in Claude Code to edit a running app on a canvas instead of
prompting for each small UI nudge. Compare live pages together, then ask Claude
to apply the chosen edits to your source. For example:

```text
/visual-edit the onboarding flow, plus home at every breakpoint
```

Review the onboarding screens alongside Home at desktop, tablet, and mobile
sizes, adjust a button's color or spacing directly, then ask Claude to apply the
pending edits to your source. See the [Visual Edit guide](./skills/visual-edit/README.md)
for the full walkthrough and sharing details.

To bring an effect or section from another site into yours, use `/remix` in your
repo: `/remix add the stripe hero animation to ours but make it blue`. It
rebuilds the behavior in original code with typed props or CSS knobs. To pick
visually, ask `/remix in Design, the stripe hero into my homepage` and select
source and destination on the canvas. See the [Remix guide](./skills/remix/README.md).

Bring your LLM, SQL database, tools, and infrastructure. Everything you build stays yours.

See Agent-Native in action:

https://github.com/user-attachments/assets/ef51644b-6506-46d8-8083-0af7b7e5b65c

<br />

## Open-source agents

Start from one of these agents or use it as an example for your own.
For a source-to-answer architecture example, see [Brain’s visual overview](templates/brain/README.md#brain-at-a-glance).

<br />

<table>
<tr>
<td width="33%" align="center" valign="top">

<br />

**Clips**

<a href="https://agent-native.com/apps/clips/?utm_source=github&utm_medium=referral&utm_content=readme">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F4dc9c87b9a224132855e1cb68cd89f9e?format=webp&width=800">
<img src="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F462fdb643d5d403a8c54540c5c3292f6?format=webp&width=800" alt="Clips app screenshot" width="100%">
</picture>
</a>

Record and understand meetings, screens, and voice notes.

<br />

</td>
<td width="33%" align="center" valign="top">

<br />

**Design**

<a href="https://agent-native.com/apps/design/?utm_source=github&utm_medium=referral&utm_content=readme">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F072f66a3e360464fb48617670ceee46f?format=webp&width=800">
<img src="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fc9f693f170294bde8ebc733cff368af9?format=webp&width=800" alt="Design app screenshot" width="100%">
</picture>
</a>

Generate and refine interactive designs.

<br />

</td>
<td width="33%" align="center" valign="top">

<br />

**Slides**

<a href="https://agent-native.com/apps/slides/?utm_source=github&utm_medium=referral&utm_content=readme">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F710f5b7586cc41deaa0e6f8de658a499?format=webp&width=800">
<img src="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F6223a64717a04931a6f509696019f48b?format=webp&width=800" alt="Slides app screenshot" width="100%">
</picture>
</a>

Create and edit on-brand presentations.

<br />

</td>
</tr>
<tr>
<td width="33%" align="center" valign="top">

<br />

**Analytics**

<a href="https://agent-native.com/apps/analytics/?utm_source=github&utm_medium=referral&utm_content=readme">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fba632b39758d448594f7e5d2403e5d0f?format=webp&width=800">
<img src="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F976ea93771b64b9e8c1b3eb12e606e07?format=webp&width=800" alt="Analytics app screenshot" width="100%">
</picture>
</a>

Ask questions of your data and build dashboards.

<br />

</td>
<td width="33%" align="center" valign="top">

<br />

**Calendar**

<a href="https://agent-native.com/apps/calendar/?utm_source=github&utm_medium=referral&utm_content=readme">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F91d4c18d256b49e6bca24c23ce90a4f2?format=webp&width=800">
<img src="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F8d9d48bb2f1d498f9601ac28c64edd4c?format=webp&width=800" alt="Calendar app screenshot" width="100%">
</picture>
</a>

Find time, schedule events, and manage bookings.

<br />

</td>
<td width="33%" align="center" valign="top">

<br />

**Mail**

<a href="https://agent-native.com/apps/mail/?utm_source=github&utm_medium=referral&utm_content=readme">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F216aaef9859144ffa3eb9498fa1132da?format=webp&width=800">
<img src="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F064aee3ec5cd44879b9c186f63a6d6f4?format=webp&width=800" alt="Mail app screenshot" width="100%">
</picture>
</a>

Prioritize email, draft replies, and follow up.

<br />

</td>
</tr>
<tr>
<td width="33%" align="center" valign="top">

<br />

**Assets**

<a href="https://agent-native.com/apps/assets/?utm_source=github&utm_medium=referral&utm_content=readme">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fde445dd867744e9bac5d3e5d04c903b2?format=webp&width=800">
<img src="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fac5701f0871f4edbb06fa9cdb12b166e?format=webp&width=800" alt="Assets app screenshot" width="100%">
</picture>
</a>

Create and organize on-brand media.

<br />

</td>
<td width="33%" align="center" valign="top">

<br />

**Content**

<a href="https://agent-native.com/apps/content/?utm_source=github&utm_medium=referral&utm_content=readme">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fa9f30380b03b4fd1a7d2ab371ddfd798?format=webp&width=800">
<img src="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F979f792c79834470a513a9d9b733dd84?format=webp&width=800" alt="Content app screenshot" width="100%">
</picture>
</a>

Draft, organize, and publish content.

<br />

</td>
<td width="33%" align="center" valign="top">

<br />

**Plans**

<a href="https://agent-native.com/apps/plan/?utm_source=github&utm_medium=referral&utm_content=readme">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2Fe89439e917044fc9ac9663737e35bf1f?format=webp&width=800">
<img src="https://cdn.builder.io/api/v1/image/assets%2FYJIGb4i01jvw0SRdL5Bt%2F98427229c8c84c30afee56172503c294?format=webp&width=800" alt="Plans app screenshot" width="100%">
</picture>
</a>

Create and review visual plans with diagrams, wireframes, and prototypes.

<br />

</td>
</tr>
</table>

Explore the [full app gallery](https://agent-native.com/apps?utm_source=github&utm_medium=referral&utm_content=readme), or start with the [framework guide](https://agent-native.com/docs/getting-started?utm_source=github&utm_medium=referral&utm_content=readme).

## Documentation and community

- Read the [documentation](https://agent-native.com/docs?utm_source=github&utm_medium=referral&utm_content=readme).
- Join [Discord](https://discord.gg/qm82StQ2NC) to ask questions, share what you're building, and get help.
- The CLI collects anonymous usage data. [Telemetry](https://agent-native.com/docs/telemetry?utm_source=github&utm_medium=referral&utm_content=readme) lists what it sends and how to turn it off.

## Contributing

Want to send a change back? Start with [CONTRIBUTING.md](./CONTRIBUTING.md). [DEVELOPMENT.md](./DEVELOPMENT.md) covers local setup, workspace structure, and guard scripts.

## License

MIT
