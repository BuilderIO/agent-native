# OpenDesign

This unofficial build uses [OpenDesign 0.27.4](https://github.com/nexu-io/open-design/tree/ed27ee546ea8a3a99e8842dbf118c4ecce8073e1), revision `ed27ee546ea8a3a99e8842dbf118c4ecce8073e1`, under Apache-2.0. See LICENSE. Nexu does not maintain or endorse this edition.

Desktop builds the Next.js static export and local daemon from the same revision with Node 24 and pnpm 10.33.2. It rebuilds better-sqlite3 for that Node version, serves the web export from the isolated editor origin and stores projects outside the checkout. Only the frontend is editable. Local project and preview routes go through the Desktop gateway. The daemon cannot run host agents through that gateway.

The base patch opens the workspace without the cloud onboarding flow, disables analytics initialization and captures the editor port before hydration. It does not send comments. Design feedback adds an explicit confirmation action in the pin composer. It sends the displayed text to a connected assistant and stores the answer separately under the project, file, pin and creation time. This keeps a late reply from overwriting an edited note. Disabling the mod hides those local answers without deleting the original note.

[Check tap targets](opendesign-check-tap-targets/README.md) is an independent, optional size check in the HTML preview. The 24 and 44 CSS pixel guides do not establish accessibility compliance.
