// English edition. Keep the verdict below the supporting evidence.
export const recommendations: Record<string, string> = {
  tableplus:
    "Choose DBeaver if you often need a diagram of **just the tables behind one query**. Stay with TablePlus if you mostly reopen saved connections and export the same weekly report.",
  amplitude:
    "Try PostHog on a new funnel where you can **start recording from day one**. Keep Amplitude for established reports until both tools count the same people over the same 24 hours.",
  "dbdiagram-io":
    "Choose drawDB if you’d rather **connect columns by hand** and send the resulting SQL to a developer. Stay with dbdiagram.io if you want to watch the diagram change as you type DBML.",
  lucidchart:
    "Choose Mermaid for flowcharts you review in pull requests, Graphviz for generated dependency maps or drawDB for SQL schemas. Keep Lucidchart when several people need to **move shapes together in real time**.",
  omnigraffle:
    "Choose Graphviz Online if you often redraw the same network as **a hierarchy or a circle**. Keep OmniGraffle if you reuse stencils across several pages of one drawing.",
  datagrip:
    "DBeaver Community suits teams that mostly inspect rows and export CSVs. Keep DataGrip if you regularly **copy differences between tables**, since DBeaver reserves Data Compare for Enterprise and Ultimate.",
  conductor:
    "Choose T3 Code if you want to use **agents already set up on your machine** and review each thread’s diff. Keep Conductor Cloud if you want overnight runs without maintaining an always-on host.",
  "vs-code":
    "Choose VS Code (OSS) if **Open VSX has your essential extensions**, or Zed if you want built-in project sharing. Stay with VS Code if your debugger is only available through Microsoft’s Marketplace.",
  cursor:
    "Choose Zed if you want to **pick your prediction provider** and accept individual changes from an agent’s diff. Keep Cursor if your project relies on different rules for different file patterns.",
  warp: "Ghostty suits you if jumping between shell prompts is enough to retrace a build. Stay with Warp if teammates often need **a link to one failed command and its output**.",
  "claude-code":
    "Choose OpenCode if you want a **read-only reviewer on a different model** from the one writing code. Stay with Claude Code if your team relies on existing shell rules you haven’t recreated in OpenCode.",
  manus:
    "Choose OpenClaw if you want to **inspect which local files an agent reads** while you work. Keep Manus if a cloud browser needs to finish the job after you shut down your Mac.",
  chatgpt:
    "Choose Open WebUI if you want to **keep prompts on your Mac** and can run a local model with external tools off. Stay with ChatGPT if you want web citations without configuring a search provider.",
  "ableton-live":
    "Try openDAW for studio mixes if you can trim a little silence from the end of a **WAV loop**. Keep Live for gigs where you might hold back the bass while the drums keep playing.",
  sibelius:
    "Use MuseScore Studio to **transpose a score** and share the revised notes as MusicXML. Stay in Sibelius for a concert this week if players already rely on familiar page turns.",
  audition:
    "Try SoundCraft if you write music under narration and can **check the mix level** before delivery. Stay in Audition if you need your usual plug-ins to remove noise from dialogue.",
  "after-effects":
    "Use HyperFrames for **titles built in HTML** that you deliver as MP4s. Stay in After Effects if a client expects to reopen the composition and change the keyframes in an AEP file.",
  "final-cut-pro":
    "FilmCraft suits solo editors who can send a **MOV for review**. Stay in Final Cut Pro when another editor needs to move connected shots in the original library.",
  "premiere-pro":
    "Try FilmCraft for a new interview if you can deliver a **captioned MOV**. Keep Premiere Pro for ongoing series that start each episode from an existing Premiere project.",
  capcut:
    "Pick FilmCraft for desktop tutorials where you fine-tune zooms and deliver a MOV. Stick with CapCut for **automatic captions on your phone** or a required H.264 MP4.",
  autocad:
    "Use CADCraft for **standalone DXF drawings** you can send directly to a shop. Keep AutoCAD if you need to edit a linked electrical plan in place while viewing the floor plan.",
  solidworks:
    "Try SolidCraft for new parts you’ll revise yourself and **export as STL** for printing. Keep SolidWorks when a supplier sends a native assembly and expects its mates to stay editable.",
  "substance-3d-painter":
    "Try TextureCraft for a new prop if you can **inspect each map** in your renderer before delivery. Keep Painter when the next artist needs to adjust individual layers in the original SPP file.",
  "substance-3d-designer":
    "Try MaterialCraft for **previewing surface variations** while you work out a finish. Keep Designer for deadline work that depends on a bitmap download or a reusable SBSAR package.",
  tldraw:
    "Choose Excalidraw for new flowcharts with **labeled arrows** that follow boxes as you move them. Keep existing diagrams in tldraw if you need editable shapes, since our paste into Excalidraw left only text.",
  pixelmator:
    "Use LightCraft to send **star-rated JPEGs** from a shoot. Keep layered portraits in Pixelmator Pro until you can change the lettering and repaint a mask in a PhotoCraft copy.",
  figma:
    "Choose FigCraft for a self-contained design where **button styles** should update without overwriting custom labels. Keep Figma if one library update needs to reach designers across many files.",
  photoshop:
    "Try PhotoCraft for **text and mask edits** on a copy of a PSD. Stay in Photoshop if you rely on Smart Objects to update the same artwork across several mockups.",
  "google-photos":
    "Try Immich to browse an archive on **Linux x64** and run your own server for phone uploads. Keep Google Photos if you want automatic backup without maintaining a server.",
  miro: "Use Excalidraw to sketch a flow together or Mermaid to keep its source alongside your code. Keep Miro if your workshop ends with a **timed vote and automatic tally**.",
  illustrator:
    "Use VectorCraft for web logos when the SVG is the finished product. Keep Illustrator for **editable corner radii**, since VectorCraft turned rounded rectangles into paths on export.",
  lightroom:
    "Choose LightCraft for a local photo collection if you can pass selections along as **star ratings** in JPEGs. Keep Lightroom if you need edits to sync between your phone and computer.",
  indesign:
    "Try DesignCraft for a new digital magazine delivered as a **PDF with selectable text**. Keep InDesign for print jobs where a change in line breaks could push copy onto another page.",
  midjourney:
    "Choose ComfyUI if you want to swap models and **reuse the same editing steps** across images. Stick with Midjourney if you’d rather explore variations by changing a prompt than configuring a workflow.",
  tinypng:
    "Use Squoosh for **local compression** when you need to judge how much detail a smaller JPEG loses. Stick with TinyPNG for batch uploads when you’re comfortable sending images to a server.",
  word: "Choose WordCraft if you draft offline and compare revisions in separate DOCX files. Stay in Word when a reviewer must be able to **reject changes inside tables**.",
  excel:
    "Move a budget to GridCraft if you mainly update figures and recalculate totals in an XLSX file. Keep **macro-driven reports** in Excel because GridCraft preserves VBA in XLSM files but can’t run it.",
  "google-sheets":
    "Use Univer Sheets to paste in a price list and total several orders on your Mac. Stay in Google Sheets if you need to **trace a change back to its author** or return an Excel file.",
  powerpoint:
    "Choose DeckCraft if you send **PDF handouts** and can check the fonts before delivery. Keep PowerPoint when a client needs to revise chart data in the original deck.",
  pitch:
    "Choose Open Slide if you want to reuse **React components** from your product in a demo. Stay with Pitch if your sales team uses link analytics to decide whom to follow up with.",
  acrobat:
    "Use PdfCraft to assemble a packet and straighten sideways scans. Keep Acrobat Pro if you need to **change the words readers see** or add a trusted timestamp to a signature.",
  "google-docs":
    "Choose WordCraft if you write offline and send each reviewer a DOCX in turn. Stay in Google Docs when you need **one shared history** of who changed each passage.",
  arc: "Choose Zen if you want pinned project tabs and **separate sign-ins by workspace**. If you rely on Easels, keep Arc handy only long enough to export them before shutdown.",
  "google-chrome":
    "Try Brave if you want **ad blocking by default** and your essential extensions work there. Stay with Chrome if you rely on your Google Account to pick up tabs on your phone.",
  finder:
    "Use RustyFiles to compare a ZIP with the original folder **before extracting it**. Keep Finder for Smart Folders and AirDrop deliveries.",
  dropbox:
    "Choose Syncthing if you control both computers and they’re regularly **online together**. Keep Dropbox if clients need a download link that works while your laptop sleeps.",
  superhuman:
    "Try Agent-Native Mail if you want to search **several Gmail inboxes at once** and sort replies by keyboard. Keep Superhuman if you rely on automatic drafts or handle Microsoft 365 mail alongside Gmail.",
  outlook:
    "Try MailCraft’s **sample inbox** if you want to explore a different reading pane. Stay in Outlook to reply from your account or manage someone else’s calendar.",
  loom: "Choose Clips for new walkthroughs you want to search alongside meeting transcripts. Keep **restricted videos** in Loom until you’ve confirmed that forwarding a Clips link won’t let someone else watch.",
  gmail:
    "Use Agent-Native Mail if you want to **search across accounts** without leaving a reply. Stay in Gmail if one inbox and your existing filters already handle the work.",
  notion:
    "Try AppFlowy for a personal task list you can sort by due date, or StackEdit for Markdown briefs. Keep projects in Notion when teammates need **access to linked records** as well as the brief.",
  "apple-notes":
    "Choose Memos if you write in Markdown on your Mac and want to export notes and attachments together. Stay in Apple Notes if you **search inside scans** or share an iCloud checklist.",
  onenote:
    "Use NoteCraft only for a sketch you can discard or capture as an image. Keep OneNote for **drawings you’ll edit again**, since refreshing NoteCraft erased our page.",
  typora:
    "Choose StackEdit if you like to check image paths beside the pictures they load. Stay with Typora if you want to **resize tables by dragging** and insert rows directly in the finished table.",
  "google-calendar":
    "Try Agent-Native Calendar if you want to reserve writing time with the **Focus Blocks mod**. Keep booking pages in Google Calendar if you need to choose which calendars count toward availability.",
  todoist:
    "Try Super Productivity if you want to compare **estimated and actual time** on individual tasks. Keep shared projects in Todoist when you need to assign each task to a teammate.",
};
