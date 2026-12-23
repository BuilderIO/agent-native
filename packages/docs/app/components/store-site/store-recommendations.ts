import { guideData } from "./guides/comparisons";
// English edition. Keep the verdict below the supporting evidence.
const recommendations: Record<string, string> = {
  tableplus:
    "DBeaver lets you **diagram just the tables behind one query**. For a weekly CSV report, stick with your saved TablePlus connection. Both exports gave us the same 20 totals, but DBeaver quoted the column names.",
  amplitude:
    "Keep reporting signups in Amplitude until PostHog counts **the same people at each step** with matching rules and time limits. For a new funnel, start recording visits in PostHog at launch so you can replay early drop-offs.",
  "dbdiagram-io":
    "For a schema you draw by hand, use drawDB and **check the generated SQL**. Our SQLite export kept the foreign key but dropped both VARCHAR lengths. For a diagram that updates as you type DBML, use dbdiagram.io.",
  lucidchart:
    "Choose Mermaid for flowcharts you review in pull requests, Graphviz for generated dependency maps or drawDB for SQL schemas. Keep Lucidchart when several people need to **move shapes together in real time**.",
  omnigraffle:
    "Graphviz Online can arrange the same network **in a circle or a hierarchy** without making you reconnect the nodes. OmniGraffle is the better fit for a multipage drawing built from reusable stencils.",
  datagrip:
    "Keep DataGrip for **copying differences between tables**. DBeaver reserves Data Compare for Enterprise and Ultimate. The free Community edition matched all 20 totals in our CSV report.",
  conductor:
    "Choose T3 Code if you want to use **agents already set up on your machine** and review each thread’s diff. Keep Conductor Cloud if you want overnight runs without maintaining an always-on host.",
  "vs-code":
    "Choose VS Code (OSS) if **Open VSX has your essential extensions**, or Zed if you want built-in project sharing. Stay with VS Code if your debugger is only available through Microsoft’s Marketplace.",
  cursor:
    "Choose Zed if you want to **pick your prediction provider** and accept individual changes from an agent’s diff. Keep Cursor if your project relies on different rules for different file patterns.",
  warp: "For debugging on your own, Ghostty lets you jump between prompts and search the output. Warp is worth keeping when a teammate needs **a link to the failed command and its output**.",
  "claude-code":
    "Choose OpenCode if you want a **read-only reviewer on a different model** from the one writing code. Stay with Claude Code if your team relies on existing shell rules you haven’t recreated in OpenCode.",
  manus:
    "Schedule **recurring reports** in Manus if they need to run while your Mac is off. For research you start yourself, OpenClaw lets you inspect local file access and use a separate browser profile.",
  chatgpt:
    "Choose Open WebUI if you want to **keep prompts on your Mac** and can run a local model with external tools off. Stay with ChatGPT if you want web citations without configuring a search provider.",
  "ableton-live":
    "For live sets, Ableton Live lets you **keep the drums playing across scene changes**. For studio work, openDAW kept our clip exactly where we placed it, but the exported WAV needed a quarter-second trim before looping.",
  sibelius:
    "MuseScore Studio kept **every transposed note** when we reopened our short score as MusicXML. Use it to share a transposed part. Keep the Sibelius parts for rehearsal until you’ve checked the page turns.",
  audition:
    "For steady fan noise, use Audacity’s noise profile or keep Audition for your usual plug-ins. For music under narration, try SoundCraft and **check the exported level**. In three exports from SoundCraft 0.21.0’s web version, each channel was 3 dB below the original mono track.",
  "after-effects":
    "Try **EffectCraft for layered titles** or HyperFrames for a chart you update every week. Both MP4 exports failed on our Mac in HyperFrames Studio 0.10.42 from the Store. With a browser already set up, the 0.10.42 command-line tool and the 0.10.62 browser editor both worked. Keep After Effects if a client needs an editable .aep.",
  "final-cut-pro":
    "For a review copy, FilmCraft for Mac can **burn captions into an MP4 or MOV**. Keep the original Final Cut Pro library if another editor needs to move the interview and its connected cutaways together.",
  "premiere-pro":
    "Keep Premiere Pro for an ongoing series. FilmCraft **can’t open a .prproj file**. For a new cut, try FilmCraft with a short captioned scene and check the exported movie before you commit.",
  capcut:
    "Pick FilmCraft for tutorials where you need fine control over zooms. Stick with CapCut for **automatic captions on your phone**.",
  autocad:
    "Use CADCraft when the shop accepts **standalone DXF drawings**. Keep AutoCAD for DWG delivery or for editing a linked electrical plan in place while viewing the floor plan.",
  solidworks:
    "SolidCraft’s web version saved **all nine features** of our plate and offers a separate STL export for printing. Keep supplier assemblies in SOLIDWORKS so you can edit their mates. SolidCraft can’t open SLDASM files.",
  "substance-3d-painter":
    "Keep Painter for **editable SPP layers**. For a new prop in TextureCraft, check the exported maps in your renderer. In TextureCraft’s web version, our brushstroke showed up in base color while metallic and height stayed uniform.",
  "substance-3d-designer":
    "Use Designer for **SBSAR delivery**. For a fixed surface, try MaterialCraft for Mac. It saved a 16-bit height map in our test. Check every map you need before handing the files to another artist.",
  tldraw:
    "Choose Excalidraw for new flowcharts with **labeled arrows** that follow boxes as you move them. Keep existing diagrams in tldraw if you need editable shapes, since our paste into Excalidraw left only text.",
  pixelmator:
    "For a portrait you’ll retouch again, keep the **original PXD** in Pixelmator Pro. Try mask edits on a PSD copy in PhotoCraft. For sharing picks, LightCraft kept our star rating in a resized JPEG.",
  figma:
    "Choose FigCraft for a self-contained design where **button styles** should update without overwriting custom labels. Keep Figma if one library update needs to reach designers across many files.",
  photoshop:
    "**PhotoCraft is our pick for most people moving from Photoshop.** The familiar tools make it easy to pick up an edit where you left off, and you can send a layered file back for revisions. **Choose Compositor** on a Mac if you prefer a simpler workspace and usually deliver a finished image. **Keep Photoshop** if your team depends on plug-ins, actions or reusable Smart Object mockups.",
  "google-photos":
    "Try Immich to browse an archive on **Linux x64** and run your own server for phone uploads. Keep Google Photos if you want automatic backup without maintaining a server.",
  miro: "Use Excalidraw to sketch a flow together or Mermaid to keep its source alongside your code. Keep Miro if your workshop ends with a **timed vote and automatic tally**.",
  illustrator:
    "Use VectorCraft for web logos when the SVG is the finished product. Keep Illustrator for **editable corner radii**, since VectorCraft turned rounded rectangles into paths on export.",
  lightroom:
    "For a local collection in LightCraft, **mark your picks with stars**. Our resized JPEG kept the rating. The Pick flag stayed in the catalog. Choose Lightroom to sync edits between phone and computer.",
  indesign:
    "DesignCraft exported our four-page magazine as a **PDF with selectable text**. Use it for a new digital issue. Keep InDesign if the next designer needs an editable INDD file with the same page breaks.",
  midjourney:
    "Choose ComfyUI if you want to swap models and **reuse the same editing steps** across images. Stick with Midjourney if you’d rather explore variations by changing a prompt than configuring a workflow.",
  tinypng:
    "Choose Squoosh for a photo that **must stay on your device**. Its Limit size mod got ours under 200 KB, but JPEG quality dropped from 75 to 17. TinyPNG accepts a batch in one upload.",
  word: "Keep a contract in Word if a reviewer may need to **reject a deleted table row**. One reviewer reported losing revisions inside tables. WordCraft works for comparing separate DOCX drafts offline.",
  excel:
    "Move a budget to GridCraft if you mainly update figures and recalculate totals in an XLSX file. Keep **macro-driven reports** in Excel. The Store edition of GridCraft downloads an XLSX copy without the VBA code.",
  "google-sheets":
    "Univer Sheets matched Google Sheets on **all eight order totals**. Use it for a private copy of a budget. Stay in Google Sheets for a live price list, a record of who changed a figure or an Excel file you need to return.",
  powerpoint:
    "For **PDF handouts**, use DeckCraft and check the line breaks. Our PDF kept all six lines of text but used a substitute font. For a deck the client will update with new chart data, use PowerPoint.",
  pitch:
    "Choose Open Slide if you want to reuse **React components** from your product in a demo. Stay with Pitch if your sales team uses link analytics to decide whom to follow up with.",
  acrobat:
    "For a sideways scan, PdfCraft can **rotate just that page** in a packet. Its OCR corrections change what search finds. Use Acrobat Pro to correct a number the customer sees or add a trusted timestamp.",
  "google-docs":
    "Keep the Google Doc for **a record of who changed each passage**. A DOCX download captures one version. WordCraft suits offline reviews where each editor returns a separate copy.",
  arc: "**Keep Arc installed until your tabs are in Zen.** Arc stopped working on December 22, 2026, but Zen’s importer reads the profile it left on your computer. In Zen, give each workspace its own default container to keep work and personal sign-ins separate.",
  "google-chrome":
    "Brave blocks **third-party ads by default**. Choose it if your extensions work there and you can pair your devices with Brave Sync. Keep Chrome to open your computer’s tabs on a phone through your Google Account.",
  finder:
    "RustyFiles is a good fit if you often **pull a few files from a ZIP**. Keep Finder for editing saved searches and sharing files over AirDrop.",
  dropbox:
    "Choose Syncthing if you control both computers and they’re regularly **online together**. Keep Dropbox if clients need a download link that works while your laptop sleeps.",
  superhuman:
    "Try Agent-Native Mail for **split tabs and keyboard shortcuts** in Gmail. Keep Superhuman if you rely on automatic drafts or use Microsoft 365 mail.",
  outlook:
    "Stay in Outlook for **live mail and delegated calendars**. This edition of MailCraft lets you explore the reading pane with sample messages, but it can’t send or receive mail.",
  loom: "Clips lets you search walkthroughs alongside meetings. Our SRT download kept **all five captions and their timing**. Keep private videos in Loom until you’ve tested the new links from an outside account.",
  gmail:
    "Agent-Native Mail adds **custom tabs, reminders and an assistant** to your Gmail account. Your Gmail filters still run. If filters already keep your inbox calm, stay in Gmail.",
  notion:
    "Try AppFlowy for a personal task list you can sort by due date, or StackEdit for Markdown briefs. Keep projects in Notion when teammates need **access to linked records** as well as the brief.",
  "apple-notes":
    "Choose Memos for a private Markdown notebook on your Mac. Keep a separate copy of your attachments. Stay in Apple Notes if you **search inside scans** or share an iCloud checklist.",
  onenote:
    "Keep **drawings you’ll edit again** in OneNote. For local text notes, NoteCraft for Mac kept our edits. If you sketch in the browser demo, take a screenshot before closing the tab.",
  typora:
    "Choose StackEdit if you like to check image paths beside the pictures they load. Stay with Typora if you want to **resize tables by dragging** and insert rows directly in the finished table.",
  "google-calendar":
    "Try Agent-Native Calendar for **free booking links** that check the calendars you choose. Keep Google Calendar if you charge for appointments.",
  todoist:
    "Try Super Productivity if you want to compare **estimated and actual time** on individual tasks. Keep shared projects in Todoist when you need to assign each task to a teammate.",
};

export function recommendationFor(slug: string) {
  return guideData(slug)?.takeaway ?? recommendations[slug];
}
