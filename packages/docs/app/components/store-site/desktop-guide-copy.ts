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
      "Add a mod to change how an app looks or works. Choose Get, keep working while it installs and remove it any time.",
    head: `# Customize an app with mods

A mod is a change to an app itself, such as a new look or a different control. Choose **Get** and the mod installs while you keep working. You manage your mods from one place.`,
    body: `## How mods work

Mods change the app you installed, not the files you create with it.

| Step | What happens |
| --- | --- |
| Get | Choose **Get** on a mod. A small progress circle shows while it installs. |
| Keep working | The mod installs in the background, so you can keep using the app. |
| Reload | The app reloads with the mod when it is ready. |

## Install a mod

1. Open **Store → Mods** and find a mod. Each app's page in the Store also lists its mods.
2. Choose **Get** beside the mod.
3. The first time you open an app from the Store, a sheet may ask **Want to install any extensions as well?** Choose the optional mods you want, then choose **Open**. You can also choose **Skip for now** and add mods later.
4. Keep using the app. The button shows **Queued** or **Installing…** with a progress circle, then **Installed** when it is done.
5. When the mod is ready, the app reloads on its own.

To stop an install, hover over the progress circle and choose the **X**.

If the app has unsaved work, it does not reload on top of it. You see a note to save your work and reopen the app, with a **Reopen** button for T3 Code. T3 Code reloads by itself once it has no active work.

## Read the code first

Some mods have a **View code** link. It shows exactly what the mod changes. A small style mod touches a few lines, so you can read all of it. Larger mods can add panels or commands. Read what a mod touches before you install it, the same way you would read a pull request.

## Manage your mods

Open **Store → Installed** and choose **Manage installed mods** to see the mods you have installed.

- **Uninstall** removes a mod from **Manage installed mods**.
- **Remove** takes a mod out of the app from its card in the Store. Some mods show **Pause** and **Resume** instead, so you can turn one off without losing it.
- **Undo** reverses the last change a mod made to an app.
- **Update** appears when a newer version of an installed mod is available.
- **Roll back** returns T3 Code, or another app you changed from source, to the version before your last change.

## Make your own mod

You do not need to find a mod to get a change you want.

1. In a supported app, choose **Make your own mod**.
2. Describe the change in plain language.
3. Review the changes and choose **Build preview** to try them in the app. Then choose **Keep** to save the change, or **Discard** to throw it away.

Only mods you make yourself, and a few mods that open a detail page first, ask you to build a preview. A mod you install with **Get** does not have a separate preview step.

## Share a mod

1. Make a change and choose **Keep** to save it.
2. Choose **Publish mod** beside the change in the app's **History**. Your agent prepares a Store listing with a name, description and screenshots.
3. Check the listing, then choose **Submit for review**. Only reviewers see it at this point.
4. Once it's approved, choose **Publish on GitHub** to make the mod and its listing public.

If you work from the terminal, you can [publish a mod to your own GitHub repository](/docs/mod-cli-publish) and share the link.

## Next steps

- [Get started with desktop apps](/docs/desktop) if you have not installed Agent-Native yet.
- [Read the framework docs](/docs) to build apps that others can customize.
`,
  },
} as const;
