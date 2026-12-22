import type { Reading } from "./store-alternative-guides";

export const appsGuides: Partial<Record<string, Reading>> = {
  outlook: {
    lead: "**Keep Outlook for sending and receiving mail.** This edition of MailCraft gives you a sample inbox where you can try the reading pane and calendar without connecting your account.",
    options: {
      mailcraft: {
        fit: "Explore a sample mailbox offline.",
        detail:
          "Open a long sample thread, then switch to the calendar and back. Try the Split inbox mod if newsletters crowd out personal mail. A good result here tells you how the layout feels. It can’t tell you whether your company allows another app to sign in.",
      },
    },
    notes: [
      {
        title: "Need a live Microsoft 365 inbox?", // i18n-ignore: English editorial edition only.
        detail:
          "The separate MailCraft public beta lists Microsoft 365, Outlook.com and IMAP support. Check the account instructions for that release before you try it. With a work account, confirm your organization allows the connection.",
        label: "MailCraft beta and account support", // i18n-ignore: English editorial edition only.
        url: "https://github.com/UCSLabs/mailcraft",
      },
      {
        title: "Can I reschedule a meeting for someone else?", // i18n-ignore: English editorial edition only.
        detail:
          "This edition of MailCraft shows sample appointments only. If you manage a colleague’s calendar, keep Outlook to reschedule meetings and notify guests.",
        label: "MailCraft’s offline demo", // i18n-ignore: English editorial edition only.
        url: "https://github.com/UCSLabs/mailcraft/tree/v0.17.1#readme",
      },
      {
        title: "Would Thunderbird cover both mail and meetings?", // i18n-ignore: English editorial edition only.
        detail:
          "Thunderbird can connect to Microsoft mail, but its desktop guide lists Exchange and Graph calendar and address book support as future work.",
        label: "Thunderbird’s Microsoft account guide", // i18n-ignore: English editorial edition only.
        url: "https://support.mozilla.org/en-US/kb/thunderbird-and-exchange",
      },
    ],
  },
  "premiere-pro": {
    lead: "FilmCraft gives you a multitrack timeline for editing interviews, layering music and adding captions. It’s a good fit for a new cut. If a client needs an **editable Premiere project** back, stay in Premiere.",
    options: {
      filmcraft: {
        fit: "Cut an interview on a multitrack timeline.",
        detail:
          "Start with a sentence of dialogue. Cover the middle with a second shot while the voice continues, lower the music under the speech and add a caption. Play the export on the delivery device and listen for a jump in the voice at either cut.",
      },
    },
    notes: [
      {
        title: "Keep an editable copy", // i18n-ignore: English editorial edition only.
        detail:
          "In Premiere, open File → Project Manager, select the sequences you need and choose Collect Files and Copy to New Location. Reopen the copy in Premiere and check for missing media. A rendered movie is useful as a reference but you’ll lose access to the individual cuts in that file.",
        label: "Adobe’s project collection instructions", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/premiere/desktop/organize-media/create-projects/move-project-to-another-computer.html",
      },
      {
        title: "Check MP4 delivery first", // i18n-ignore: English editorial edition only.
        detail:
          "FilmCraft for Mac showed our caption in the preview even when the exported MP4 left it out. Play a short export with sound and captions at the actual upload destination before cutting the full interview.",
        label: "FilmCraft caption and export checks", // i18n-ignore: English editorial edition only.
        url: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/media/README.md#filmcraft-0211",
      },
    ],
  },
  chatgpt: {
    lead: "With Open WebUI you can **switch models inside one chat app**, including models you run on your own computer. ChatGPT is simpler if you want to start writing without choosing a provider or setting up a local model.",
    options: {
      "open-webui": {
        fit: "Choose a model for each conversation.",
        detail:
          "For a first comparison, give two models the same public meeting agenda and ask each to list only decisions that still need a vote. The optional Compare answers mod highlights wording changes. Check the decisions against the agenda before trusting either reply.",
      },
    },
    notes: [
      {
        title: "Where does a prompt go?", // i18n-ignore: English editorial edition only.
        detail:
          "This edition stores chat history on your Mac. A hosted model still receives the text you send it and its provider may charge for use. For local processing, connect a model running on your own computer and leave external tools such as web search off.",
        label: "Open WebUI’s local and hosted model options", // i18n-ignore: English editorial edition only.
        url: "https://docs.openwebui.com/alternatives/chatgpt/",
      },
      {
        title: "Planning to offer it to a team?", // i18n-ignore: English editorial edition only.
        detail:
          "Open WebUI’s current license places conditions on changing or removing its branding. Check the license for the version you plan to distribute before promising your team a custom-branded chat app.",
        label: "Open WebUI’s license terms", // i18n-ignore: English editorial edition only.
        url: "https://docs.openwebui.com/license/",
      },
    ],
  },
  omnigraffle: {
    lead: "Graphviz Online works well when you know which boxes connect and want the computer to place them. Keep OmniGraffle for a floor plan where moving a wall changes the meaning.",
    options: {
      graphviz: {
        fit: "Turn a list of handoffs into a diagram.",
        detail:
          "Paste the example into Graphviz Online. Both the editor and the lawyer need to sign off before publication. Delete both lines that mention Legal and see how the other boxes move. Keep the text alongside the exported image so you can revise the process later.",
        example:
          "digraph {\n  Draft -> Editor;\n  Draft -> Legal;\n  Editor -> Publish;\n  Legal -> Publish;\n}",
      },
    },
    notes: [
      {
        title: "Fit the same chart on a slide", // i18n-ignore: English editorial edition only.
        detail:
          "Add “rankdir=LR” just inside the opening brace of the DOT example to lay out the steps from left to right. If you find yourself nudging every box to match an existing page, a manual drawing canvas will save time.",
        label: "How Graphviz lays out directed graphs", // i18n-ignore: English editorial edition only.
        url: "https://graphviz.org/docs/layouts/dot/",
      },
    ],
  },
  "google-chrome": {
    lead: "Brave uses Chromium and blocks ads and trackers by default. You can keep most desktop extensions, but **Brave has its own sync system**. You can keep Chrome on your phone. To sync new bookmarks between devices with Brave, use Brave on both.",
    options: {
      brave: {
        fit: "Adjust privacy controls for one site at a time.",
        detail:
          "If a checkout stalls, open Shields from the lion icon and try a less restrictive setting for that site. Reload and check your cart before submitting anything again. Restore the protection afterward and see whether the problem returns.",
      },
    },
    notes: [
      {
        title: "Import from one Chrome profile", // i18n-ignore: English editorial edition only.
        detail:
          "Open Brave from the Store. Choose Bookmarks → Import Bookmarks and Settings, then select the Chrome profile you use most. Check a nested bookmark folder, then test your password manager on a familiar site. Chrome passwords may require a separate transfer, so keep your original profile available.",
        label: "Brave’s import instructions", // i18n-ignore: English editorial edition only.
        url: "https://support.brave.app/hc/en-us/articles/360019782291-How-do-I-import-or-export-browsing-data",
      },
      {
        title: "Which extensions matter?", // i18n-ignore: English editorial edition only.
        detail:
          "Start with a work sign-in tool or password manager. A successful login should bring you all the way back to the right account in the original tab. Keep Chrome installed until that works on the sites you use every day.",
        label: "Brave’s comparison with Chrome", // i18n-ignore: English editorial edition only.
        url: "https://brave.com/compare/chrome-vs-brave/",
      },
    ],
  },
  finder: {
    lead: "When a client sends a ZIP of photos and you need just one, RustyFiles lets you **open the archive in one pane** and your project folder in the other. Press Space to check the shot, then copy it across.",
    options: {
      rustyfiles: {
        fit: "Check two folders before handing off photos.",
        detail:
          "Enable the **Compare folders** mod and open it from the menu bar. Drop in the approved folder and the delivery folder. It checks subfolders and catches edits even when the filename, size and date still match. If the delivery is a ZIP, extract it first.",
      },
    },
    notes: [
      {
        title: "Using RustyFiles alongside Finder", // i18n-ignore: English editorial edition only.
        detail:
          "The Store offers RustyFiles 1.3.0 for Apple silicon Macs running macOS 26 or later. The Mac app is in beta. Finder stays your default file manager. Use it for AirDrop and for creating Smart Folders.",
        label: "RustyFiles in the Store", // i18n-ignore: English editorial edition only.
        url: "https://github.com/BuilderIO/agent-native/blob/main/mods/rustyfiles/README.md",
      },
    ],
  },
  dropbox: {
    lead: "Syncthing copies folders between devices you pair. Two laptops can exchange changes when both are online. If a client just needs a download link, a hosted folder is easier.",
    options: {
      syncthing: {
        fit: "Keep a working folder on two computers.",
        detail:
          "Try a folder of sample photos. With one computer asleep, add a picture to the other. Wake the first computer, wait for both to show the folder is up to date and open the new picture. That delay matters if you usually close your laptop before leaving the office.",
      },
    },
    notes: [
      {
        title: "Pair the computers first", // i18n-ignore: English editorial edition only.
        detail:
          "Add each computer as a remote device on the other. Share a small folder with the second device and accept it there, choosing an empty destination. Start outside your existing Dropbox folder to keep the two sync tools from acting on the same files.",
        label: "Syncthing’s setup walkthrough", // i18n-ignore: English editorial edition only.
        url: "https://docs.syncthing.net/intro/getting-started",
      },
      {
        title: "Can you recover a deleted file?", // i18n-ignore: English editorial edition only.
        detail:
          "Deletions travel to the other computer too. Keep a separate backup and practice restoring one file. Syncthing also offers file versioning if you want to retain older copies of files changed by another device.",
        label: "Syncthing on backups and versioning", // i18n-ignore: English editorial edition only.
        url: "https://docs.syncthing.net/users/faq.html",
      },
    ],
  },
  superhuman: {
    lead: "If you use Superhuman’s Split Inbox for Gmail, **try the open-source Mail template**. It turns labels and saved filters into tabs. The hosted app may organize messages differently. Keep Superhuman if you also need Microsoft 365 mail in the same app.",
    options: {
      mail: {
        fit: "Organize Gmail with tabs and keyboard shortcuts.",
        detail:
          "Start with a conversation that contains two questions several messages apart. Draft a reply to the latest one. Try the Unanswered questions mod to see if it catches the earlier request, then check the thread yourself before sending.",
      },
    },
    notes: [
      {
        title: "Which messages should come first?", // i18n-ignore: English editorial edition only.
        detail:
          "Turn on “Split inbox into tabs” in Mail. Find the same request, newsletter and receipt in both apps. Which tabs or splits contain each one? Archive the newsletter by keyboard in each app and check which message comes next. Try the Priority Inbox mod afterward if you want a different order. In our local example, one invoice matched both a label and a saved filter.",
        label: "How Superhuman’s default splits work", // i18n-ignore: English editorial edition only.
        url: "https://help.superhuman.com/hc/en-us/articles/46005619081101-Default-Split-Inbox",
      },
    ],
  },
  gmail: {
    lead: "The open-source Agent-Native Mail template lets you search several Gmail accounts together while keeping your addresses. This guide covers the template. The hosted app may offer different search options.",
    options: {
      mail: {
        fit: "Keep the conversation beside your reply.",
        detail:
          "Try the Split Reading Pane mod on a long thread. Find the original request, then use Docked Compose to keep your draft visible while you look up a date in another conversation. Check that you can get back to the right thread without losing your place.",
      },
    },
    notes: [
      {
        title: "If all you want is faster navigation", // i18n-ignore: English editorial edition only.
        detail:
          "In Gmail on a computer, open Settings → See all settings → General. Turn on keyboard shortcuts and save. Try j and k to move between conversations and r to reply. You may already have the speed you want.",
        label: "Gmail’s keyboard shortcuts", // i18n-ignore: English editorial edition only.
        url: "https://support.google.com/mail/answer/6594?hl=en",
      },
      {
        title: "Where does archived mail go?", // i18n-ignore: English editorial edition only.
        detail:
          "Our sample invitation showed sender and recipient details. To check archiving with your account, archive a labeled thread in Mail. In Gmail, look for it in All Mail with the label intact and confirm it’s gone from Inbox.",
        label: "How Gmail handles archived messages", // i18n-ignore: English editorial edition only.
        url: "https://support.google.com/mail/answer/6576?hl=en",
      },
    ],
  },
  loom: {
    lead: "Clips puts **screen recordings, meetings and voice notes** in one searchable library. If you’re moving a Loom training library, budget time to restore chapters and captions that disappear from downloaded videos.",
    options: {
      clips: {
        fit: "Turn a screen recording into a searchable walkthrough.",
        detail:
          "Record a short demo with a distinctive phrase such as “quarterly travel allowance” halfway through. Search the transcript for that phrase and jump to the match. If the relevant screen only appears a few seconds later, show the screen before saying its name on the next take.",
      },
    },
    notes: [
      {
        title: "Who can watch a forwarded link?", // i18n-ignore: English editorial edition only.
        detail:
          "Look at Link Settings on a Loom video you already share. Record a harmless sample in Clips and open its link in a signed-out window. If you need access limited to named teammates, verify an authorized viewer can watch and an outside viewer can’t before sharing real footage.",
        label: "Loom’s video permissions", // i18n-ignore: English editorial edition only.
        url: "https://support.atlassian.com/loom/docs/manage-the-permissions-and-privacy-of-your-videos",
      },
    ],
  },
  "google-calendar": {
    lead: "The open-source Agent-Native Calendar template connects to Google Calendar. This guide covers its scheduling rules. If you use the hosted app, check which calendars block bookings before you share a link.",
    options: {
      calendar: {
        fit: "Plan around a busy week.",
        detail:
          "Use the Focus Blocks mod to set aside writing time. With Conflict Preview, try moving a meeting into that block and then to a free afternoon. Check the final time in Google Calendar before relying on the new view for your next invitation.",
      },
    },
    notes: [
      {
        title: "When Google Calendar is enough", // i18n-ignore: English editorial edition only.
        detail:
          "With an appointment schedule in Google Calendar, you set availability and share a booking page. Open yours as a guest and check how long each appointment lasts and how far ahead people can book. If those controls cover your needs, there’s little reason to move.",
        label: "Google’s appointment schedules", // i18n-ignore: English editorial edition only.
        url: "https://support.google.com/calendar/answer/11608416?hl=en",
      },
      {
        title: "Can guests book over a personal event?", // i18n-ignore: English editorial edition only.
        detail:
          "Google checks the calendars you select for conflicts. Agent-Native’s booking links check primary Google calendars by default. Before sharing either link, mark a slot busy on a secondary calendar, then open both links as a guest. If the slot still appears, guests could book over it. We tested search with sample events only.",
        label: "Google’s conflict settings", // i18n-ignore: English editorial edition only.
        url: "https://support.google.com/calendar/answer/16287054?hl=en",
      },
    ],
  },
  todoist: {
    lead: "Super Productivity pairs a daily planner with a timer for each task. It’s a good place to find out why a morning of short tasks takes all day. If you plan on a laptop and check tasks on your phone, keep Todoist. The Store edition of Super Productivity saves tasks on this device. Our task-entry trial used Quick Add. The Quick capture example below requires a separate mod.",
    options: {
      "super-productivity": {
        fit: "Compare the time you planned with the time you spent.",
        detail:
          "Enable the optional Quick capture mod. Open Quick capture in the header and enter the line below, replacing Studio with an existing one-word project name. Check the project, tomorrow’s date, 1 pm and 20 min before pressing Enter. Run the timer while you review the proof and compare the result with your estimate.",
        example: "Edit proof tomorrow 1pm 20m #Studio",
      },
    },
    notes: [
      {
        title: "Keep a record of one project", // i18n-ignore: English editorial edition only.
        detail:
          "Export a project as a CSV file from Todoist. Use it as a checklist while you recreate a few tasks. Include a subtask and a recurring task, then complete one occurrence and check the next date. A CSV export alone doesn’t guarantee the new app can import those rules.",
        label: "Todoist’s CSV instructions", // i18n-ignore: English editorial edition only.
        url: "https://www.todoist.com/help/account-and-billing/security/import-or-export-a-project-as-a-csv-file-in-todoist-YC8YvN",
      },
      {
        title: "How do I keep a backup?", // i18n-ignore: English editorial edition only.
        detail:
          "In Super Productivity, open Backup & restore and choose Export Data. Check that the JSON file was saved. Import from File replaces the tasks and settings already on the destination, so back up that device first.",
        label: "Super Productivity’s backup controls", // i18n-ignore: English editorial edition only.
        url: "https://github.com/super-productivity/super-productivity/blob/6b023e11b87c2e5087950ac203eea941e4d79ade/src/app/imex/file-imex/file-imex.component.html#L40-L89",
      },
    ],
  },
  pixelmator: {
    lead: "Keep your original Pixelmator Pro project. Export a PSD copy and open that in PhotoCraft to check the text and masks. Our JPEG resize test in LightCraft didn’t check layers. For a whole shoot of RAW files, start with LightCraft. If you mainly assemble finished images into a layout, try Compositor.",
    options: {
      compositor: {
        fit: "Arrange finished images in layers.",
        detail:
          "Add a headline above a photo and save the .comp project. Reopen it, double-click the headline and change one word. Use Save As to keep both versions. Export a PNG from each and check that only the new word changed.",
      },
      photocraft: {
        fit: "Retouch a portrait and refine a mask.",
        detail:
          "Use Save As and choose PhotoCraft to keep a .pcraft project. Reopen it and paint on the mask again. If the canvas still shows transparent areas after you disable the mask, export a PNG to check the result. Reopening the saved project refreshed our view.",
      },
      lightcraft: {
        fit: "Develop a set of RAW photos.",
        detail:
          "Choose three frames from the same session. Apply a consistent look, then correct exposure on just the darkest frame. Use the Blink compare mod to check the eyes at the same magnification before choosing your final shot.",
      },
    },
    notes: [
      {
        title: "Will your layers survive the move?", // i18n-ignore: English editorial edition only.
        detail:
          "In Pixelmator Pro, choose File → Export and select Photoshop Document as the format. Save a separate PNG for comparison. In the receiving editor, change a word, paint on a mask and adjust an existing correction. Reopen the project and check all three edits.",
        label: "Apple’s export instructions for Pixelmator Pro", // i18n-ignore: English editorial edition only.
        url: "https://support.apple.com/guide/pixelmator-pro/export-photos-videos-and-documents-pixa7f02d291/mac",
      },
    ],
  },
  datagrip: {
    lead: "DBeaver lets you query PostgreSQL, MySQL and SQLite in one workspace. The free edition works well for inspecting rows and moving data. If you use DataGrip to **synchronize whole tables**, check which comparison tools your DBeaver edition includes.",
    options: {
      dbeaver: {
        fit: "Check changes across two query results.",
        detail:
          "Run the two SQLite queries in separate tabs. With the optional Compare results mod enabled, right-click the first grid, choose Compare results and select the second grid. Choose id as the key. We found one change for order 41, from 12 to 15. Choosing amount instead made the same edit look like a removal and an addition.",
        example:
          "SELECT 41 AS id, 12 AS amount UNION ALL SELECT 42, 8;\nSELECT 41 AS id, 15 AS amount UNION ALL SELECT 42, 8;",
      },
    },
    notes: [
      {
        title: "Moving data between databases", // i18n-ignore: English editorial edition only.
        detail:
          "DBeaver’s transfer wizard can copy rows between tables. Try a few records in an empty test table first. Compare the row count, a timestamp and a value with leading zeros before copying the rest. Check the destination column types if any values changed.",
        label: "DBeaver’s data transfer guide", // i18n-ignore: English editorial edition only.
        url: "https://dbeaver.com/docs/dbeaver/Data-transfer/",
      },
      {
        title: "Which comparison tool are you getting?", // i18n-ignore: English editorial edition only.
        detail:
          "DBeaver documents its own Data Compare feature for Enterprise and Ultimate editions. The optional Agent-Native mod below compares two open query results. If you need to synchronize entire tables, check the edition and workflow before switching.",
        label: "DBeaver’s Data Compare editions", // i18n-ignore: English editorial edition only.
        url: "https://dbeaver.com/docs/dbeaver/Data-compare/",
      },
    ],
  },
  "google-docs": {
    lead: "WordCraft lets you review **tracked changes** in a returned file. Our export test checked a heading, so try a commented draft before moving a review out of Docs. Keep Google Docs if two people need to write in the same document at once. WordCraft 0.21.0 has no live coauthoring.",
    options: {
      wordcraft: {
        fit: "Review one revision at a time.",
        detail:
          "Ask each reviewer to pass a single revised file to the next person. Include the reviewer’s name and date in the filename. If you receive two versions in parallel, compare the edits before anyone starts a third round.",
      },
    },
    notes: [
      {
        title: "Make a small test document", // i18n-ignore: English editorial edition only.
        detail:
          "In Google Docs, add a comment and suggest a wording change in a short document. Use File → Download and choose Microsoft Word (.docx). Keep the original in Drive while you review the downloaded copy.",
        label: "Google’s file download instructions", // i18n-ignore: English editorial edition only.
        url: "https://support.google.com/docs/answer/49114?hl=en",
      },
      {
        title: "Check the return trip", // i18n-ignore: English editorial edition only.
        detail:
          "In WordCraft, turn on tracked changes, replace one sentence and save a new Word file. Google Docs converts tracked changes into suggestions. Open the revised file in Docs and try accepting one change while rejecting another. Check that the comment still points to the right sentence and the reviewers’ names are intact before you send a longer draft.",
        label: "How Google Docs handles suggested edits", // i18n-ignore: English editorial edition only.
        url: "https://support.google.com/docs/answer/6033474?hl=en",
      },
    ],
  },
};
