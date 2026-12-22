import type { AlternativesGuide } from "../types";

// i18n-ignore: English comparison guide.
export const photoshopAlternatives: AlternativesGuide = {
  slug: "photoshop",
  original: {
    intro:
      "Photoshop is the one to keep if your work arrives as layered PSDs or runs on plug-ins and actions.",
    unique:
      "Photoshop **keeps Smart Objects, adjustment layers and live text** when you save a PSD. It also runs the plug-ins and actions the two free apps can't.",
    good: "You can **hand a layered file to someone else** and they can keep editing the text and adjustments. Replacing a logo across a set of mockups takes one change to a Smart Object.",
    bad: "Photoshop is **the only one of the three with a subscription**. The Photography plan costs $19.99 a month on an annual US plan, though it includes Lightroom. People also report crashes and bugs, some of them on iPhone and iPad.",
  },
  apps: {
    photocraft: {
      intro:
        "PhotoCraft will feel familiar if you spend your day in Photoshop. Its tools, shortcuts and layer controls cover much of the same ground.",
      unique:
        "PhotoCraft **keeps panels and shortcuts where Photoshop users expect them**. Even Curves opens above the layers, as it does in Photoshop.",
      good: "**Masks stay editable** in a saved PhotoCraft project. If you cut away too much hair today, you can bring it back tomorrow without starting over.",
      bad: "**Automation is where the switch gets harder.** Photoshop plug-ins won't load, and an action can stop partway through if it calls a command PhotoCraft doesn't support. PhotoCraft is still in early alpha, so keep backups.",
    },
    compositor: {
      intro:
        "Compositor takes a more Mac-like approach, with less to learn around the canvas. You'll need Apple silicon and macOS 26 or later.",
      unique:
        "Compositor gives **the photo more room**. Far fewer panels compete for space, and the options above the canvas change with the tool.",
      good: "Compositor covers type, layers, masks and color adjustments. **Its own projects keep text and images easy to revise.**",
      bad: "**The file format matters when you share the design.** A Photoshop copy turns text into pixels and leaves out adjustment layers, including Curves. Smart Objects arrive as ordinary image layers.",
    },
  },
};
