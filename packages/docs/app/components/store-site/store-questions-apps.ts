import type { Question } from "./store-comparison-questions";

export const appsQuestions: Record<string, Question[]> = {
  outlook: [
    [
      "Can MailCraft here read my live Outlook inbox?",
      "**No. This edition opens an offline sample inbox** for trying the reading pane and calendar layout; it cannot send or receive mail. The separate MailCraft beta lists Microsoft 365, Outlook.com and IMAP support, so check that release’s account instructions, and your organization’s policy, before relying on it for real mail.",
      "MailCraft beta and account support",
      "https://github.com/UCSLabs/mailcraft",
    ],
    [
      "Can I read an old Outlook archive without reconnecting the account?",
      "**MailCraft 0.17.1 can import a .pst archive.** In the standalone app, choose File → Open & Export → Import a .pst File. An archive is a snapshot of the mailbox; new messages still need a live account connection.",
      "MailCraft’s supported files",
      "https://github.com/UCSLabs/mailcraft/tree/v0.17.1#readme",
    ],
    [
      "Will my Outlook rules keep sorting mail if I stop using Outlook?",
      "**Server rules keep running.** Rules marked “on this computer only” in classic Outlook for Windows depend on that app. Check any rule that moves mail into a local folder before you retire your old setup.",
      "Microsoft’s guide to client and server rules",
      "https://support.microsoft.com/en-us/outlook/mail/edit-or-fix-a-broken-rule-in-outlook",
    ],
  ],
  "premiere-pro": [
    [
      "Can FilmCraft open my .prproj file?",
      "**FilmCraft 0.21.1 can’t open or save .prproj files.** Export a sequence from Premiere as Final Cut Pro XML and bring the media with it. Compare cuts and transitions against a reference movie before moving the rest of the project.",
      "FilmCraft 0.21.1 format support",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/file-format-parity.md",
    ],
    [
      "Do I have to redo the subtitles when I move an edit?",
      "**Bring an SRT file into FilmCraft as a caption track.** FilmCraft aligns cue times to frames, so check a line near the end for drift. Export a separate SRT too if viewers need to turn captions off.",
      "FilmCraft’s caption import and export guide",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/captions.md",
    ],
  ],
  chatgpt: [
    [
      "First answer aside, what do I set up before Open WebUI can reply?",
      "**Connect a provider or pull a local model first; ChatGPT opens with a hosted chat ready to type.** That setup is the real first cost of switching. Once a model is connected, you can switch models inside the same chat.",
      "Open WebUI’s local and hosted model options",
      "https://docs.openwebui.com/alternatives/chatgpt/",
    ],
    [
      "Does my ChatGPT Plus subscription cover the OpenAI API in Open WebUI?",
      "**OpenAI bills API use separately.** If you connect an OpenAI API key in Open WebUI, those requests can incur charges even with Plus. You can also connect a model running on your own computer.",
      "What ChatGPT Plus includes",
      "https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus",
    ],
    [
      "Where does a prompt go if I use a hosted model?",
      "**The hosted model receives the text you send it**, and its provider may charge for use, even though this edition stores chat history on your Mac. For local processing, connect a model on your own computer and leave external tools such as web search off.",
      "Open WebUI’s local and hosted model options",
      "https://docs.openwebui.com/alternatives/chatgpt/",
    ],
    [
      "Why did my imported ChatGPT chats show up twice?",
      "**Open WebUI recognizes ChatGPT exports, but imports them every time you run it.** Select conversations.json once under Settings → Data Controls → Import Chats, then check the chat list before importing anything again.",
      "Open WebUI’s import instructions",
      "https://docs.openwebui.com/features/chat/files-import-export#import-chats",
    ],
  ],
  omnigraffle: [
    [
      "Can I keep two boxes on the same row in Graphviz?",
      "**Give them the same rank.** Add { rank=same Editor Legal } inside the graph; with the default top-to-bottom layout the reviewers sit side by side. A left-to-right layout puts them in the same column instead.",
      "Graphviz’s rank examples",
      "https://graphviz.org/docs/attrs/rank/",
    ],
    [
      "How do I add a feedback arrow without moving a step to a new level?",
      "**Exclude that arrow from the ranking.** Keep Draft → Editor as the main path, then add Editor -> Draft [constraint=false] for a revision request. Graphviz still draws the return arrow but ignores it when assigning levels.",
      "See how Graphviz ranks connections",
      "https://graphviz.org/docs/attrs/constraint/",
    ],
  ],
  "google-chrome": [
    [
      "Will my Chrome extensions work in Brave?",
      "**Most desktop Chrome extensions work in Brave.** Visit the Chrome Web Store in Brave and choose Add to Brave. An extension can install successfully and still need a fresh sign-in or new site permissions, so test the ones you rely on.",
      "Installing extensions in Brave",
      "https://support.brave.app/hc/en-us/articles/360017909112-How-can-I-add-extensions-to-Brave",
    ],
    [
      "How do I get imported bookmarks onto my phone?",
      "**Use Brave Sync to pair the devices.** Start a sync chain on your computer, scan the code with Brave on your phone, and enable bookmarks in sync settings. Importing a Chrome profile alone only copies data to that computer.",
      "Brave Sync setup",
      "https://support.brave.app/hc/en-us/articles/360021218111-How-do-I-set-up-Sync",
    ],
  ],
  finder: [
    [
      "Can I check a ZIP file in RustyFiles before unpacking it?",
      "**Open the archive like a folder.** RustyFiles also browses 7z, RAR, tar and ISO files. To check a delivery, put the archive in one pane and your source folder in the other.",
      "RustyFiles 1.3.0 archive support",
      "https://github.com/gelenmedya/rustyfiles/tree/v1.3.0#readme",
    ],
    [
      "Why can’t I find a Smart Folder’s files in one place?",
      "**A Smart Folder is a saved search, not a folder.** Its results come from many folders and change as you work. To open a result in another file manager, use the location of the original file.",
      "How Smart Folders work on Mac",
      "https://support.apple.com/guide/mac-help/mchlp2804/mac",
    ],
  ],
  dropbox: [
    [
      "What happens if two people edit the same file offline?",
      "**Syncthing keeps both versions.** When it finds conflicting edits, it adds “sync-conflict” to one filename. Compare the copies and combine the changes yourself before deleting either one.",
      "How Syncthing handles conflicts",
      "https://docs.syncthing.net/users/syncing.html",
    ],
    [
      "Can I send photos to a second computer without its edits syncing back?",
      "**Set the destination folder to Receive Only.** Local edits there won’t travel back to the source, but deletions from the source can still reach the destination. Keep an independent backup either way.",
      "Syncthing’s folder types",
      "https://docs.syncthing.net/users/foldertypes.html",
    ],
  ],
  superhuman: [
    [
      "I forgot which address a sender wrote to. Can one search find it?",
      "**Agent-Native Mail searches across connected Gmail accounts.** If you remember the sender but not the address they wrote to, one search can find the thread. Check the sending address before you reply.",
      "Mail’s account and search features",
      "https://github.com/BuilderIO/agent-native/tree/main/templates/mail#features",
    ],
    [
      "Is an unanswered inbox the same as Superhuman’s Remind Me?",
      "**They cover opposite sides of a conversation.** A reply queue helps you find people waiting for you. Superhuman’s “if no reply” reminder resurfaces a message when you are waiting for someone else, so keep a follow-up system for sent mail if you use both.",
      "How Superhuman handles replies to reminders",
      "https://help.superhuman.com/hc/en-us/articles/46005666142733-Remind-Me",
    ],
  ],
  gmail: [
    [
      "Do I need to recreate my Gmail filters in Agent-Native Mail?",
      "**Keep your existing filters in Gmail.** Google applies them to incoming mail even if you read it elsewhere. Before adding a second rule in Mail, check whether a Gmail filter already archives or labels those messages.",
      "Manage Gmail filters",
      "https://support.google.com/mail/answer/6579?hl=en",
    ],
    [
      "Why is a new reply missing a label I put on the conversation?",
      "**Gmail labels the messages already in the thread.** A later reply can arrive without that label. If you want future replies labeled too, create a filter that matches those incoming messages.",
      "How Gmail labels work in conversation view",
      "https://support.google.com/mail/answer/118708?hl=en",
    ],
  ],
  loom: [
    [
      "What will I lose if I download a Loom video as an MP4?",
      "**The MP4 keeps your trims but drops chapters, captions and calls to action**, and leaves out Loom’s automatic filler-word and silence removal. Save captions separately and watch the downloaded version before replacing an embedded video.",
      "What a Loom download includes",
      "https://support.atlassian.com/loom/docs/download-your-loom-video",
    ],
    [
      "Can I find a recording in Clips if I only remember what someone said?",
      "**Search for a phrase from the conversation.** Clips searches transcripts across screen recordings, meetings and dictations. A distinctive product name beats a generic title like “Weekly sync.”",
      "Clips search and transcription features",
      "https://github.com/BuilderIO/agent-native/tree/main/templates/clips#features",
    ],
  ],
  "google-calendar": [
    [
      "Should I import an ICS file or connect my Google account?",
      "**Connect the account for a calendar you edit.** Agent-Native Calendar syncs with Google and also accepts read-only ICS subscriptions. Use the subscription for a schedule you only follow, such as a school calendar.",
      "Calendar connections and subscriptions",
      "https://github.com/BuilderIO/agent-native/tree/main/templates/calendar#features",
    ],
    [
      "Can I collect a project brief when someone books a call?",
      "**Add a custom field to your booking link.** Ask for the one detail you need before the meeting, such as a link to the document you will review. For a recurring interview panel, you can also add required co-hosts.",
      "Agent-Native Calendar booking links",
      "https://github.com/BuilderIO/agent-native/tree/main/templates/calendar#features",
    ],
  ],
  todoist: [
    [
      "Why are completed tasks missing from my Todoist export?",
      "**Todoist skips completed tasks in a standard project CSV.** If you need a record of finished work, Todoist’s Google Sheets extension can include it, though that export omits some details, including attachments and comments.",
      "Todoist’s export limits",
      "https://www.todoist.com/help/account-and-billing/security/import-or-export-a-project-as-a-csv-file-in-todoist-YC8YvN",
    ],
    [
      "Can I move a work session without changing the deadline?",
      "**Super Productivity tracks those dates separately.** Give a proposal a Friday deadline and schedule writing time on Tuesday; if Tuesday fills up, move the session to Wednesday and keep Friday as the due date.",
      "How scheduled tasks work",
      "https://super-productivity.com/docs/explanation/scheduled-tasks/",
    ],
  ],
  pixelmator: [
    [
      "Which file should I keep if I might go back to Pixelmator Pro?",
      "**Keep the original PXD file.** That is where Pixelmator Pro preserves layers and formatting. Make a separate PSD for exchanging edits and a flat image as a reference for how the finished design should look.",
      "Apple’s guide to Pixelmator Pro files",
      "https://support.apple.com/guide/pixelmator-pro/open-a-document-pix3732b64d7/4.4/mac/26",
    ],
    [
      "Can I send a transparent PNG if the next person needs to edit the text?",
      "**Send a layered file as well.** A PNG can preserve a transparent background, but the letters are pixels. For a banner that needs a new price each week, give the recipient a PSD and make sure they can select the price with the text tool.",
      "Adobe’s guide to working copies and PNG exports",
      "https://helpx.adobe.com/photoshop/desktop/save-and-export/save-files/save-in-png-and-gif-formats.html",
    ],
  ],
  datagrip: [
    [
      "How do I keep the first query result visible when I run a second query?",
      "**Run the second statement in a new tab.** In DBeaver, right-click that statement and choose Execute → Execute SQL in new tab. Both result sets stay open, so you can compare a revised filter with the original.",
      "DBeaver’s query execution options",
      "https://dbeaver.com/docs/dbeaver/SQL-Execution/",
    ],
    [
      "Can I review database changes before committing them in DBeaver?",
      "**Choose Manual commit before running the update.** On a database that supports transactions, you can inspect the affected rows in the same transaction, then commit or roll back. Switching modes after an automatic commit won’t undo it.",
      "DBeaver transaction modes",
      "https://dbeaver.com/docs/dbeaver/Auto-and-Manual-Commit-Modes/",
    ],
  ],
  "google-docs": [
    [
      "Will an exported Word file keep my Google Docs version history?",
      "**Keep the Google document for its history.** A downloaded DOCX is a copy of the current draft. Name the version in Google Docs before sending it out so you can find the exact starting point when edits come back.",
      "Name and restore Google Docs versions",
      "https://support.google.com/docs/answer/190843?hl=en",
    ],
    [
      "Does a reviewer need WordCraft to suggest a change?",
      "**No. Give them Commenter access in Google Docs.** They can propose wording without directly overwriting the text. Download a Word copy when you need an offline review, and use the original link for people still working together online.",
      "How to suggest edits in Google Docs",
      "https://support.google.com/docs/answer/6033474?hl=en",
    ],
  ],
};
