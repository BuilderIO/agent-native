import type { Reading } from "./store-alternative-guides";

export const appsTables: Record<string, NonNullable<Reading["comparison"]>> = {
  outlook: {
    columns: ["MailCraft", "Microsoft Outlook"],
    rows: [
      [
        "Open your inbox",
        "This edition opens sample mail offline",
        "Connect your work or personal account",
      ],
      [
        "Sort incoming mail",
        "Try the Split inbox mod on sample messages",
        "Use rules to move incoming messages into folders",
      ],
      [
        "Manage meetings",
        "Explore sample appointments alongside mail",
        "Schedule meetings on your calendar or one you manage",
      ],
    ],
  },
  "premiere-pro": {
    columns: ["FilmCraft", "Premiere Pro"],
    rows: [
      [
        "Cut away from an interview",
        "Layer a second shot over the speaker’s audio",
        "Place the cutaway on a higher video track",
      ],
      [
        "Deliver an MP4",
        "Check an H.264 sample with the reviewer’s player.",
        "Choose H.264 in Export settings",
      ],
      [
        "Hand off an editable cut",
        "Try Final Cut Pro 7 XML and relink the media",
        "Collect the project and its media with Project Manager",
      ],
    ],
  },
  chatgpt: {
    columns: ["Open WebUI", "ChatGPT"],
    rows: [
      [
        "Start a chat",
        "Create a local account, then connect a model",
        "Open a chat with a hosted model ready to use",
      ],
      [
        "Switch models",
        "Choose from the models you’ve connected",
        "Choose from the options available on your plan",
      ],
      [
        "Keep prompts on your Mac",
        "Use a local model and turn off external tools",
        "OpenAI processes prompts on its servers",
      ],
    ],
  },
  omnigraffle: {
    columns: ["Graphviz Online", "OmniGraffle"],
    rows: [
      [
        "Connect two steps",
        "Type Draft -> Editor in a DOT graph",
        "Draw a connector between two shapes",
      ],
      [
        "Rearrange a chart",
        "Set rankdir=LR for a left-to-right layout",
        "Use automatic layout or drag shapes into place",
      ],
      [
        "Revise the diagram later",
        "Keep the DOT text alongside the image",
        "Reopen the drawing and edit shapes on the canvas",
      ],
    ],
  },
  "google-chrome": {
    columns: ["Brave", "Google Chrome"],
    rows: [
      [
        "Bring over bookmarks",
        "Import bookmarks from a Chrome profile",
        "Sign in to access bookmarks saved to your Google Account",
      ],
      [
        "Use an extension",
        "Install compatible extensions from the Chrome Web Store",
        "Keep the extensions in your existing profile",
      ],
      [
        "Fix a site that won’t load",
        "Adjust Shields for that site",
        "Allow third-party cookies for that site if needed",
      ],
    ],
  },
  finder: {
    columns: ["RustyFiles", "Finder"],
    rows: [
      [
        "Browse a photo folder",
        "Switch between image tiles and a list",
        "Use Gallery view for large previews or List view for filenames",
      ],
      [
        "Reuse a saved search",
        "Open a .savedSearch file to run it again locally",
        "Create a Smart Folder or change its search criteria",
      ],
      [
        "Send a file nearby",
        "This edition disables Ferry and can’t use AirDrop",
        "Use AirDrop with a nearby Apple device",
      ],
    ],
  },
  dropbox: {
    columns: ["Syncthing", "Dropbox"],
    rows: [
      [
        "Sync two laptops",
        "Pair the devices and share a folder",
        "Sign in on both and sync the same folder",
      ],
      [
        "Close the first laptop",
        "With just two devices, both must be online for changes to travel",
        "Once uploaded, files stay available when the laptop sleeps",
      ],
      [
        "Send a client one file",
        "The recipient needs a paired device and a shared folder",
        "Send a view-only link",
      ],
      [
        "Recover a deletion",
        "Look in Versions on the receiving device if versioning was on",
        "Open Deleted files on dropbox.com and choose Restore within your plan’s recovery window",
      ],
    ],
  },
  superhuman: {
    columns: ["Agent-Native Mail", "Superhuman"],
    rows: [
      [
        "Choose an inbox",
        "Pin a label or save a filter. A conversation can appear in both tabs.",
        "Open a specific Split Inbox, such as Important",
      ],
      [
        "Separate newsletters",
        "Give a newsletter label its own tab",
        "Give newsletters their own split",
      ],
      [
        "Answer a long thread",
        "Use the Unanswered questions mod to flag requests you may have missed",
        "Read the conversation and reply with a keyboard shortcut",
      ],
    ],
  },
  gmail: {
    columns: ["Agent-Native Mail", "Gmail"],
    rows: [
      [
        "Keep your address",
        "Connect your existing Gmail account",
        "Use the same mailbox directly in Gmail",
      ],
      [
        "Move between threads",
        "Work through the reply queue by keyboard",
        "Enable keyboard shortcuts and press j or k",
      ],
      [
        "Look something up mid-reply",
        "Use Docked Compose to keep the draft visible",
        "Pop the reply out into a separate compose window",
      ],
    ],
  },
  loom: {
    columns: ["Agent-Native Clips", "Loom"],
    rows: [
      [
        "Record a walkthrough",
        "Narrate a screen recording and share the link",
        "Record your screen with an optional camera overlay",
      ],
      [
        "Move captions with a video",
        "Choose Add transcript file to import SRT or WebVTT. Check overlapping lines.",
        "Save captions separately. The MP4 download leaves them out.",
      ],
      [
        "Find a spoken phrase",
        "Search the transcript and jump to a match",
        "Search for the phrase in the Transcript panel",
      ],
      [
        "Limit who can watch",
        "Check access with a sample link before sharing private footage",
        "Choose who can view the video in Link Settings",
      ],
    ],
  },
  "google-calendar": {
    columns: ["Agent-Native Calendar", "Google Calendar"],
    rows: [
      [
        "Plan your week",
        "Connect your Google calendar and review the week in the app",
        "Work directly on your existing calendars",
      ],
      [
        "Reserve writing time",
        "Add time with the Focus Blocks mod",
        "Create a busy event or use Focus time on eligible accounts",
      ],
      [
        "Let guests book",
        "Share your bookable hours so guests can pick a slot",
        "Create an appointment schedule and share its booking page",
      ],
      [
        "Avoid double bookings",
        "Booking links check primary Google calendars by default",
        "Choose which calendars to check for booking conflicts",
      ],
    ],
  },
  todoist: {
    columns: ["Super Productivity", "Todoist"],
    rows: [
      [
        "Plan the day",
        "Add tasks and estimates to the daily planner",
        "See tasks due today across projects in Today",
      ],
      [
        "Budget time",
        "Run a task timer and compare elapsed time with your estimate",
        "Set a task duration in Quick Add on Pro or Business.",
      ],
      [
        "Choose a project while typing",
        "In the optional Quick capture mod, type #Studio and check the project name before saving.",
        "Type #Studio in Quick Add and choose the project from the suggestions.",
      ],
      [
        "Keep a backup",
        "Use Export Data to save a JSON file. Import from File replaces existing tasks and settings, so back up the destination first.",
        "Export a project as CSV. Completed tasks are left out.",
      ],
      [
        "Continue on your phone",
        "The Store edition keeps your plan on this device.",
        "Sign in to the same Todoist account on both devices",
      ],
    ],
  },
  datagrip: {
    columns: ["DBeaver", "DataGrip"],
    rows: [
      [
        "Check a revised query",
        "Use the Compare results mod on two open result tabs",
        "Use Compare Data on the two result sets",
      ],
      [
        "Compare entire tables",
        "Built-in Data Compare requires Enterprise or Ultimate",
        "Select two tables in Database Explorer and choose Compare Data",
      ],
      [
        "Copy a table",
        "Choose a destination in the data transfer wizard",
        "Use Copy Table to select the target database",
      ],
    ],
  },
  "google-docs": {
    columns: ["WordCraft", "Google Docs"],
    rows: [
      [
        "Write together",
        "Take turns editing a file in version 0.21.0",
        "Edit the same document at the same time",
      ],
      [
        "Propose a change",
        "Turn on tracked changes before editing",
        "Switch to Suggesting mode",
      ],
      [
        "Return a revision",
        "Send the next reviewer a revised DOCX file",
        "Share the document link or download a Word copy",
      ],
    ],
  },
};
