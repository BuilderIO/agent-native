// i18n-raw-literal-disable-file: Guide copy is published in English only.

/**
 * What Google shows under each English comparison title, by page slug. Say which
 * app suits whom, and only what the page itself shows. Update the line here when
 * a page's advice changes. The page's opening paragraph lives in its guide.
 */
export const searchDescriptions: Partial<Record<string, string>> = {
  "ableton-live":
    "openDAW suits arranging audio and MIDI in a browser. Helio suits writing melodies. Keep Ableton Live if you build a performance from several takes.",
  acrobat:
    "PdfCraft suits plain PDF work on your computer. ONLYOFFICE suits people who also live in Word files. Keep Acrobat for trusted timestamps.",
  "after-effects":
    "EffectCraft suits titles you animate by hand. HyperFrames suits charts made with code and a command line. Keep After Effects if clients revise your AEP files.",
  amplitude:
    "PostHog suits engineers who want the source code and error tracking too. Amplitude suits product and marketing teams, and its free plan covers more events.",
  "apple-notes":
    "Memos suits a private stream of notes on your own server. AFFiNE suits people with Windows or Android too. Most people with an iPhone and a Mac can stay.",
  arc: "Arc has stopped working, but keep it installed so Zen can import your spaces and pinned tabs. Brave suits people who want to keep their Chrome extensions.",
  audition:
    "Audacity suits recording and cleaning up speech. SoundCraft suits mixing narration with music. Keep Audition if you rely on your usual plug-ins.",
  autocad:
    "Try CADCraft for personal 2D plans in DXF or LibreCAD for scaled PDFs. Keep AutoCAD if clients need editable DWG files or 3D models.",
  capcut:
    "Choose Concat for captioned shorts or Kdenlive for color work and subtitles. Keep CapCut for iPhone editing and its phone templates.",
  chatgpt:
    "Open WebUI suits people who want most tools on their own setup. Jan is the easy start, an app you download and open. Keep ChatGPT for a phone app.",
  "claude-code":
    "OpenCode suits people who switch models or start free. Codex CLI suits OpenAI users and local models. Keep Claude Code if Claude is the model you want.",
  conductor:
    "T3 Code suits people who run several coding agents and use Windows, Linux or Android. Conductor suits Mac users who want agents running in the cloud.",
  cursor:
    "Zed suits Claude Code or Codex users who want a free editor. VS Code (OSS) gets its extensions from Open VSX. Keep Cursor if you’d miss Tab autocomplete.",
  datagrip:
    "DBeaver Community suits queries, edits and CSV work. DbGate Community adds free MongoDB. Keep DataGrip to rename across queries or compare databases.",
  "dbdiagram-io":
    "drawDB suits typing DBML, with no account. ChartDB turns the SQL you have into a diagram. Keep dbdiagram.io to edit with colleagues or in VS Code.",
  dropbox:
    "Nextcloud suits shared links on a server you run or pay for. Syncthing suits your own computers for free. Keep Dropbox to send links daily.",
  excel:
    "LibreOffice Calc covers the most Excel features of the free apps we compared. GridCraft looks most like Excel, and GenOffice adds AI.",
  figma:
    "FigCraft suits solo screens and prototypes. OpenPencil suits screens without prototypes. Keep Figma if your team shares libraries or relies on plugins.",
  "final-cut-pro":
    "Choose Kdenlive for multicamera interviews or Shotcut for a single camera and captions. Keep Final Cut Pro if you still work in your existing libraries.",
  finder:
    "RustyFiles suits sorting photos between two folders. muCommander suits servers and comparing folders. Keep Finder for iCloud, AirDrop and Smart Folders.",
  gmail:
    "Agent-Native Mail lets you group Gmail into project tabs in an early version. Stay in Gmail if you rely on its phone app or read your mail offline.",
  "google-calendar":
    "Try Agent-Native Calendar for its mods on a test Google account. Stay with Google Calendar if clients book time with you or you plan on a phone.",
  "google-chrome":
    "Brave suits people who want ads blocked and most of their extensions kept. Zen suits people with a lot of tabs. Keep Chrome if you rely on Google sync.",
  "google-docs":
    "LibreOffice Writer suits solo drafts, WordCraft feels like Word and ONLYOFFICE adds live editing online. Keep Google Docs if your team writes together daily.",
  "google-photos":
    "Immich suits a private photo library on your own Linux computer. Keep Google Photos if you want your phone backed up without running a server.",
  "google-sheets":
    "GridCraft suits spreadsheets only you use. Univer Sheets suits developers building an app. Stay with Google Sheets if your team edits together.",
  illustrator:
    "VectorCraft suits logos and print PDFs. SVG-Edit suits simple SVG files in a browser. Keep Illustrator if someone else needs to edit your AI files.",
  indesign:
    "Scribus suits new print work. DesignCraft can open old InDesign files, but check every page. Keep InDesign if someone needs an editable .indd file.",
  lightroom:
    "darktable suits deep RAW editing on one computer for free. LightCraft suits people who want a familiar layout. Keep Lightroom if you edit on your phone.",
  loom: "Cap suits people who want a native recorder with a local editor. Clips suits free commercial use with your own storage. Keep Loom for phone recording.",
  lucidchart:
    "Excalidraw suits sketches, Mermaid suits docs diagrams and drawDB suits databases. Keep Lucidchart for formal team diagrams or paid Visio editing.",
  manus:
    "Hermes Agent has schedules and chat apps built in. OpenClaw suits setting up software yourself. Keep Manus for finished work with no setup.",
  midjourney:
    "InvokeAI suits beginners making pictures on their own computer. ComfyUI suits repeatable recipes. Keep Midjourney to start with just a sentence.",
  miro: "Excalidraw suits live sketching. Mermaid suits diagrams beside docs. Keep Miro for team workshops, ready-made boards and connections to other work apps.",
  notion:
    "AppFlowy suits pages and databases you use alone on your own computer. AFFiNE suits people who sketch as well as write. Keep Notion for a busy team.",
  omnigraffle:
    "Excalidraw suits quick flowcharts; Graphviz Online arranges connections from text. Keep OmniGraffle to draw to scale or use several canvases and layers.",
  onenote:
    "NoteCraft’s own desktop app keeps notes on your computer. AFFiNE suits a fresh start and sketching. Keep OneNote if you write by hand or share notebooks.",
  outlook:
    "Try MailCraft’s desktop app for classic Outlook layout or old .pst files. Keep Outlook while trying it, or stay if work won’t approve MailCraft.",
  photoshop:
    "PhotoCraft suits most people leaving Photoshop. Compositor is a simpler editor for newer Macs. Keep Photoshop for plug-ins, actions and Smart Object mockups.",
  pitch:
    "DeckCraft suits people with PowerPoint files to edit. Open Slide suits decks built with an AI agent. Keep Pitch to see who read your deck or to edit together.",
  pixelmator:
    "Compositor suits posters and touch-ups on a recent Mac. PhotoCraft suits people who trade Photoshop files. Neither opens Pixelmator Pro’s own files.",
  powerpoint:
    "DeckCraft suits editing existing decks without a subscription. Open Slide suits AI-built decks. Keep PowerPoint if you depend on video in your slides.",
  "premiere-pro":
    "Kdenlive suits new interviews, Shotcut suits mixed footage and FilmCraft mirrors Premiere’s layout. Keep Premiere Pro if clients need editable project files.",
  sibelius:
    "MuseScore Studio suits clicking notes in for free. LilyPond suits typing music as text for the printed page. Keep Sibelius for scores in rehearsal.",
  solidworks:
    "Try SolidCraft for 3D printing or FreeCAD for CNC machining. Keep SOLIDWORKS when customers need to edit the original sketches and assemblies.",
  "substance-3d-designer":
    "Material Maker suits game materials; MaterialCraft mirrors Designer for flat image exports. Keep Substance Designer if artists need adjustable SBSAR files.",
  "substance-3d-painter":
    "TextureCraft suits new 3D props; ArmorPaint is a paid one-time option past 1.0. Keep Substance Painter for existing SPP files, which none of them open.",
  superhuman:
    "Agent-Native Mail suits Gmail users who want split tabs and shortcuts free. Keep Superhuman for Microsoft 365 mail or its Business plan’s auto-drafts.",
  tableplus:
    "DBeaver Community suits depth past TablePlus’s two tabs. DbGate Community adds free MongoDB and Redis. Keep TablePlus for charts, dashboards or iPhone.",
  tinypng:
    "MAZANOKE shrinks a whole batch on your device for free. Squoosh suits one photo you compare first. Keep TinyPNG for background removal or WordPress.",
  tldraw:
    "Excalidraw suits instant sketching with people, no account needed. AFFiNE suits boards kept with notes in a workspace. Keep tldraw for pages and comments.",
  todoist:
    "Super Productivity suits people who track their time. Vikunja suits shared projects on your own server. Keep Todoist if you add most tasks from your phone.",
  typora:
    "MarkText suits Typora users who want open source. Zettlr suits theses and writing with sources. Stay with Typora if you already own and like it.",
  "vs-code":
    "Zed suits people who find VS Code slow or crowded, but it can’t run VS Code’s extensions. VS Code (OSS) suits people who want a VS Code they can change.",
  warp: "Ghostty suits people who want a quiet terminal with no account. Keep Warp if you work on Windows, use its command blocks or want AI close by.",
  word: "LibreOffice Writer suits solo documents; WordCraft and ONLYOFFICE feel familiar. Keep Word if people edit together daily, need macros or exact page breaks.",
};
