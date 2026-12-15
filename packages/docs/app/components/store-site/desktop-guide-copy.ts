// i18n-ignore: English-only preview copy for the desktop and mod guides.
export const GUIDE_COPY = {
  headlessApps: "Headless apps",
  legacyApps: "Legacy apps",
} as const;

// Each guide is markdown rendered with the regular docs renderer, so headings,
// anchors, lists, tables and code blocks match every other docs page. `head`
// renders above the download button and `body` below it.
export const GUIDE_DOCS = {
  app: {
    nav: "Desktop guide",
    title: "Get started with desktop apps", // i18n-ignore: metadata for the English Markdown guide
    description: // i18n-ignore: metadata for the English Markdown guide
      "Install Agent-Native on your Mac, open the apps in your workspace and add local apps from the Store.",
    head: `# Get started with desktop apps

Browse the [Store](/apps) for free, open-source apps. Customize any part of an app by asking your agent for a change or [installing a mod](/docs/mods) someone else made.`,
    body: `## Install Agent-Native

1. Open the downloaded \`.dmg\` file and drag **Agent-Native** to **Applications**.
2. Open Agent-Native and sign in to see your workspace apps in **My Apps**.
3. Open **Store** and choose **Get** on an app. Open it from **My Apps** when it's ready.

## Local apps from the Store

Find local apps in **Store → Apps**. They run on your Mac and save files there, even without a workspace.

The fastest way to try one is FigCraft.

1. Open **Store → Apps**, find **FigCraft** and choose **Get**.
2. Open it from **My Apps**, create a file and draw a rectangle.
3. Press <kbd>⌘S</kbd>, choose a folder and confirm **Save**.
4. Close the file, then use **File → Open** to find your drawing again.

## Legacy apps

The original public templates Chat, Plans, Slides and Analytics, and the earlier guides for Mail, Calendar, Content, Clips and more, are still documented. Find them under **Framework**, in **Legacy apps**. These are the templates you can fork and run yourself.

## Next steps

- [Install mods](/docs/mods) to change how an app looks and works.
- [Read the framework docs](/docs) to build your own app.
`,
  },
  mods: {
    nav: "Install mods",
    title: "Customize an app with mods", // i18n-ignore: metadata for the English Markdown guide
    description: // i18n-ignore: metadata for the English Markdown guide
      "Add a mod to change how an app looks or works, preview it first and keep it when it feels right.",
    head: `# Customize an app with mods

A mod is a change to an app itself, such as a new look or a different control. You see what a mod changes before you keep it, and you manage your mods from one place.`,
    body: `## How mods work

Mods change the app you installed, not the files you create with it. Every mod goes through the same three steps.

| Step | What happens |
| --- | --- |
| Review | See what the mod changes before anything is installed. |
| Preview | Build the change and try it in the app. |
| Keep | Make it part of the app. |

## Install a mod

This example installs **Squarer controls** in T3 Code. It tightens the corners of buttons so the change is easy to see.

1. Open **Store → Mods** and choose **Refresh** to load the latest list.
2. Find **Squarer controls** and choose **Get**.
3. Open **View code** to see which styles will change.
4. Choose **Build preview** and look for tighter corners on **New thread**.
5. Choose **Keep**, then reopen T3 Code from **My Apps**.

Nothing is kept until you choose **Keep**, so you can read the code and try the preview first.

## Review before you keep

**View code** shows what a mod changes. A small style mod touches a few lines, so you can read all of it. Larger mods can add panels or commands. Read what a mod touches before you keep it, the same way you would read a pull request.

## Manage your mods

Open **Mods** to see and manage the mods you have installed.

## Make your own mod

You do not need to find a mod to get a change you want.

1. In a supported app, choose **Make your own mod**.
2. Describe the change in plain language.
3. Review the changes, build a preview and choose **Keep** when you are happy.

Mods you make go through the same review and preview steps as mods from the store.

## Next steps

- [Get started with desktop apps](/docs/desktop) if you have not installed Agent-Native yet.
- [Read the framework docs](/docs) to build apps that others can customize.
`,
  },
} as const;
