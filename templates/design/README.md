# Design

An agent-native HTML prototyping studio — describe a screen and get a working
Alpine/Tailwind prototype you can refine, tweak, and export. An open-source,
self-hostable alternative to v0 and Lovable-style prototyping tools.

**Live app: [design.agent-native.com](https://design.agent-native.com?utm_source=github&utm_medium=referral&utm_content=design-readme)**

Instead of a layered drawing canvas, the agent generates complete self-contained
HTML prototypes, renders them in an iframe, and lets you refine the result with
prompts and visual tweak controls.

## Features

- Generate complete, working HTML prototypes from a prompt.
- Compare multiple design directions, then keep refining the strongest one.
- Visual tweak controls for common copy, layout, color, and spacing changes.
- Save and reuse design-system preferences to stay on-brand.
- Import existing HTML or reference material as context.
- Export real files: HTML, ZIP, or PDF.
- Share prototypes with element-anchored review comments and apply verified feedback through the agent.

## Develop locally

Scaffold your own copy and run it:

```bash
npx --yes @agent-native/core@latest create my-design --standalone --template design
cd my-design
pnpm install
pnpm dev
```

Full docs: [agent-native.com/docs/template-design](https://agent-native.com/docs/template-design?utm_source=github&utm_medium=referral&utm_content=design-readme).

## First Design intake and experiments

New Design requests skip pre-generation intake questions by default and generate
a first coherent draft with sensible defaults (graduated from the
`design_no_questions` experiment). Historical `design_no_questions` assignment
rows remain untouched, and new signups or runs are no longer enrolled in or
attributed to `design_no_questions`. To re-enable pre-generation intake
questions for a deployment, set `DESIGN_SKIP_FIRST_PROMPT_QUESTIONS=false` (or
configure `designFirstPrompt.skipIntakeQuestions: false` in
`server/plugins/config.ts`).

AN Studio is off unless the `an-studio` LaunchDarkly flag is on for the
design's owner; set `LAUNCHDARKLY_SDK_KEY` on the deployment, or it stays off.
Under the flag, each app owner gets 5000 credits per UTC day (more if
their Builder plan allows it) and 5 apps. Override them with `DESIGN_AN_STUDIO_DAILY_CREDITS` and
`DESIGN_AN_STUDIO_APPS_PER_OWNER`. `DESIGN_AN_STUDIO_MONTHLY_CREDITS_PER_ORG`
adds a per-workspace monthly cap; it is off while unset.

The canvas image resize proxy (`/api/canvas-image`) only serves requests that
carry a short-lived signed token. Set `DESIGN_CANVAS_IMAGE_SECRET` (at least 32
characters) on every hosted deployment; without it the proxy answers 403 and
canvas images load from their original URLs. Local development generates a
per-process key automatically.

The first-output next-step experiment assigns eligible signed-in owners 50/50
to `control` or `next_step` after a verified completed generation. The
`first_output_next_step_exposed` event records both arms. Join subsequent
`first_output_next_step_shown`, `first_output_next_step_clicked`, and
`first_output_next_step_dismissed` events by `auth_user_id` to measure engagement;
compare later `design_experiment_editor_visit` and Design action events by the
same identity and timestamp for return visits and next actions. Use the private
`design_first_output_experiment_claims` table as the assignment population,
including users without a later event: telemetry is best-effort, and an exposure
event can be lost after a durable claim. This is an intention-to-treat analysis;
a claim does not prove that the bar rendered. Eligibility includes verified
completed runs observed in the editor. Result links opened separately and
historical first generations cannot be identified by this experiment.
