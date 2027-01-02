import howto from "./guides/en-US/howto.json";
const enUS = {
  alternatives: {
    intro:
      "Which app could replace the one you use now? Compare features, file support and what you’d have to do differently.",
    linkTitle: "{{product}} alternatives",
    hub: "Free alternatives",
    title: "Open-source alternatives to {{product}}",
    compareApps: "Compare the apps",
    guideTitle: "Best free {{product}} alternatives in 2027",
    workflow: "What you can do",
    compare: "Compare",
    // i18n-copy-ignore: English editorial edition only. Localized guides retain their own introductions and diagram walkthroughs.
    diagram: {
      title: "tldraw vs. Excalidraw",
      test: "Clipboard compatibility",
      steps:
        "In this bug report diagram, the arrows stayed attached when we moved the Triage box after pasting. The labels came through too, but every box turned gray.",
      colors: "Fill colors",
      fix: "If a color tells your team which bugs need attention, include the status in the label too. In our second example, slightly darker fills in Excalidraw stayed distinct in tldraw.",
      original: "Excalidraw original",
      imported: "After pasting into tldraw",
      retry: "After changing the palette",
      files: "Download the revised diagram",
      method:
        "Tested in local editors with Excalidraw 0.18.1 and tldraw 5.7.0 using a simulated browser paste. Results can vary by version.",
      download: "Download {{file}}",
    },
    trials: {
      granola:
        "Meetily, Anarlog and Yogurt can summarize calls on your own computer. Record one short practice call first, then check its names and dates.",
      "wispr-flow":
        "Hex pasted at your cursor and removed filler words in our Linux test, and kept working offline. Handy is plain offline dictation and OpenWhispr adds cleanup and translation. Whichever you pick, say the same name and sentence in each app and check the names it writes, even ones you added to its vocabulary.",
      "openai-skydive":
        "On a Mac, Freefall comes closest to Skydive for free. Opensky, DeskDive and LocalDive need more checking. Whichever you try, start with something small and open the file to make sure it’s right.",
      tldraw:
        "Use Excalidraw for an encrypted sketching session or tldraw to organize a workshop across several pages.",
      "google-docs":
        "Use WordCraft for tracked changes when reviewers take turns. Version 0.21.0 has no live coauthoring, so keep Google Docs if you write together in real time.",
      outlook:
        "MailCraft brings mail, appointments, contacts and tasks into one window. The browser edition opens an offline sample inbox, so you can explore the layout without connecting your account. On a Mac, Get builds the Mac edition.",
      figma:
        "Open an existing Figma file in OpenPencil. Use FigCraft to link two screens into a clickable prototype before moving a shared library.",
      "google-photos":
        "Make an album on Linux x64 and check the timeline and favorites.",
      finder:
        "RustyFiles lets you scan a folder of photos as tiles or browse by filename in a list. It requires an Apple silicon Mac running macOS 26 or later. Nearby sharing and automatic organization are off.",
      sibelius:
        "MuseScore Studio lets you hear a part as you write it, whether you’re working on a guitar tab or arranging a score for an ensemble. This edition requires an Apple silicon Mac.",
      superhuman:
        "Agent-Native Mail puts conversations that need a reply at the front of the queue. You can work through them from the keyboard with the thread history beside your reply.",
      "apple-notes":
        "Memos keeps short notes and attachments in a private database on your Mac. Tags and search help you find a thought later, even if you only remember a few words.",
      chatgpt:
        "Open WebUI keeps chats on your Mac and lets you choose the model. You’ll need to connect a provider or run a model yourself before you can start chatting.",
      arc: "Open two projects in separate workspaces. Check which tabs return after a restart.",
      dropbox:
        "Syncthing copies folders directly between devices you pair. With no cloud copy in the middle, your devices need to be online at the same time to exchange changes.",
      pitch:
        "Open Slide lets you mix slides written in React with layouts you edit on the canvas. You can add speaker notes and present from the same app.",
      typora:
        "StackEdit puts your Markdown beside the formatted page in a browser. You can see how a table or code block will look while keeping the source in view.",
      "google-chrome":
        "Brave uses Chromium and blocks ads and trackers by default. If a sign-in or checkout breaks, you can adjust Shields for that site alone.",
      onenote:
        "NoteCraft puts sketches and reference material beside your notes. This edition keeps them inside the app on your computer.",
      "google-sheets":
        "Univer Sheets saves edits on your Mac and supports formulas, filters and comments. This edition can’t import or export Excel files.",
      "vs-code":
        "VS Code (OSS) keeps Git and the terminal in one window. Look for your extensions on Open VSX. On an Apple silicon Mac, Lapce offers Vim controls and CodeEdit has a native Swift interface.",
      warp: "Ghostty gives you tabs and split panes in a native Mac terminal. This edition has separate settings, so you can customize it without affecting your existing Ghostty setup.",
      "claude-code":
        "OpenCode lets you choose the AI provider for a coding project. Each session keeps the agent’s work together so you can review what changed.",
      manus:
        "OpenClaw runs agent sessions on your Mac and shows which tools each agent uses. This edition disables messaging channels and scheduled jobs.",
      conductor:
        "T3 Code puts the agent conversation beside your project files and Git changes. You can compare what the agent says it did with the code it actually changed.",
      "dbdiagram-io":
        "In drawDB, you can connect tables on a canvas and inspect the SQL for each relationship. Diagrams stay in your Desktop profile and you don’t need an account.",
      tableplus:
        "DBeaver lets you browse tables, write SQL and move data between databases in one window. This edition opens a separate workspace and leaves existing DBeaver connections alone.",
      amplitude:
        "PostHog lets you see where people drop out of a signup funnel. You’ll need a PostHog account and a PostHog Cloud project with your product’s events.",
      omnigraffle:
        "Graphviz Online suits diagrams where the connections matter more than the exact position of each box. Describe the links in DOT and Graphviz lays out the chart.",
      midjourney:
        "ComfyUI lets you build an image workflow from connected steps on a canvas. The starter runs without a model, but generating images from text requires your own model files.",
      "final-cut-pro":
        "FilmCraft lets you cut away from an interview to supporting footage while the speaker keeps talking. Its multitrack timeline also has room for music, titles and captions.",
      "ableton-live":
        "For a mix of recorded audio and MIDI, openDAW has a multitrack timeline, samplers and synthesizers. For composing MIDI parts on an Apple silicon Mac, Helio highlights the notes in your chosen scale.",
      photoshop:
        "Open a copy of a layered PSD. Edit a mask, reopen the file and compare edges and blending with the original.",
      illustrator:
        "Try a logo with nested paths. Check the curves at print size and the icon at 16 pixels.",
      notion:
        "AppFlowy keeps notes and databases on your Mac without an account or server. StackEdit is a simpler choice for writing in Markdown. If your team relies on shared databases and permissions, keep that work in Notion.",
      capcut:
        "Cut a vertical clip to music. Watch the last few seconds on a phone to check framing and audio sync.",
      gmail:
        "Agent-Native Mail lets you work through Gmail conversations in a keyboard-driven queue. Keep your Google account and see the full thread as you reply.",
      "google-calendar":
        "Agent-Native Calendar connects to Google Calendar so your schedule stays in sync. Set bookable hours and let guests pick a time that fits your week.",
      miro: "Sketch a decision tree with a teammate. Check whether you need freehand drawing or a diagram you can revise as text.",
      "premiere-pro":
        "FilmCraft brings footage, dialogue and music together on a multitrack timeline. You can cut between scenes and add titles and captions in the same project.",
      pixelmator:
        "Use one portrait with a detailed background. Compare a masked edit with a color adjustment on the raw photo.",
      lightroom:
        "Develop a backlit raw photo from your camera. Inspect shadow detail and skin tones before moving a whole shoot.",
      "after-effects":
        "EffectCraft lets you animate type and blend layers of footage. HyperFrames is a better fit for a chart or title that changes with the data and uses HTML, CSS and JavaScript.",
      indesign:
        "DesignCraft flows text through columns and onto the next page. That makes it useful for reports and magazines where the copy keeps changing after layout begins.",
      acrobat:
        "Use a copy of a long PDF. Reorder two pages and check links, selectable text and protection settings.",
      powerpoint:
        "DeckCraft uses themes and reusable layouts to keep a presentation consistent. Open Slide lets you write slides as React components and edit them on a canvas.",
      excel:
        "GridCraft links charts to the cells behind them, which is handy for tracking a budget. Univer Sheets lets you filter rows and discuss individual cells in comments.",
      word: "Format a document with headings and tables. Compare page breaks and fonts on another computer.",
      todoist:
        "Super Productivity combines daily planning with a timer for each task. Your plans stay in local browser storage and you don’t need an account.",
      loom: "Agent-Native Clips lets you share a screen recording by link. Teammates can search the transcript and jump to the part that answers their question.",
      cursor:
        "Zed lets you edit several files in one view with Git and a terminal close at hand. This edition runs on Apple silicon and keeps your personal Zed settings separate.",
      datagrip:
        "DBeaver lets you query PostgreSQL, MySQL and SQLite from one workspace. You can also move data between systems without changing the connections in your existing DBeaver setup.",
      lucidchart:
        "Draw a schema with a one-to-many relationship. Decide whether you need an editable diagram, SQL or a text source.",
      tinypng:
        "Squoosh shows the compressed image beside the original, so you can decide how much detail to trade for a smaller file. Drop in several images to compare sizes.",
      audition:
        "Audacity works offline on an Apple silicon Mac with built-in effects. This edition disables external plug-ins and cloud sharing. SoundCraft lets you mix recorded performances with software instruments.",
      autocad:
        "CADCraft focuses on 2D drafting. You can place walls by coordinate and specify exact dimensions for a floor plan or construction detail.",
      solidworks:
        "SolidCraft remembers how you built a part. Change a dimension in the original drawing and the features that depend on it update with the model.",
      "substance-3d-painter":
        "TextureCraft lets you paint directly on a 3D model, so you can place wear along the edges of a prop and see how the scuffs catch the light.",
      "substance-3d-designer":
        "MaterialCraft connects patterns and effects to build a material you can reuse. You can vary the wear on a tiled floor without painting every version from scratch.",
    },
  },
  guides: {
    mods: "Mods",
    appTitle: "Use your first desktop app",
    appIntro:
      "Start with FigCraft on an Apple silicon Mac. You can draw and save a file without connecting an AI provider.",
    install: "Install Agent-Native",
    installBody:
      "Open the downloaded DMG, drag Agent-Native to Applications and open it there. To skip setup, choose Set up later, then Start without an agent.",
    open: "Open FigCraft",
    openBody:
      "Open Apps & Mods (called Store in older versions), find FigCraft and choose Get. Open it from My Apps, create a file and draw a rectangle.",
    save: "Save and reopen",
    saveBody:
      "Press ⌘S, choose a folder and confirm Save. If you cancel, press ⌘S again. Close the file and use File → Open to check your drawing.",
  },
  store: {
    howto,
    comfyResizeAlt: "ComfyUI’s resize step beside the smaller butterfly photo",
    comfyResizeCaption:
      "ComfyUI resizes a butterfly photo and shows the result. No model is used.",
    codeServerPromoAlt:
      "Typing export const dayPassFee = 15; in pricing.ts in VS Code (OSS).",
    t3PromoAlt:
      "T3 Code adds a test to the trail-log project, runs the tests and shows all four passing.",
    photocraftPromoAlt:
      "Adjusting Curves in PhotoCraft brightens the whole mountain photo, then restores the original brightness.",
    figcraftPromoAlt:
      "In FigCraft, the lighthouse photo expands across the Pacific Light layout, then its corners are rounded.",
    hyperframesPromoAlt:
      "Scrubbing through the “My first video” starter project in HyperFrames with the timeline visible.",
    opencodePromoAlt:
      "OpenCode with a small invented project, trail-log, open. Typing @src in the message box lists the src folder and its TypeScript and CSS files, the list scrolls, then the box is cleared.",
    clipsChaptersAlt:
      "The Copy chapters mod in Clips shows five chapter titles and their start times.",
    clipsLoopAlt:
      "The Loop selection mod in Clips repeats the highlighted part of a transcript.",
    cliDesktop: "Agent-Native Desktop",
    cliDownload: "Download for {{platform}}",
    cliTitle: "Three ways to mod an app",
    cliBody:
      "In the desktop app, choose a mod and click Get. Prefer to code? Run a terminal command or use the an-mod skill in your coding agent.",
    cliSetup: "Read the skill and CLI guide",
    cliTerminal: "Terminal",
    cliSkills: "Agent Skills",
    optionalMod: "Optional mod",
    macApp: "Mac app.",
    openCodeFiles:
      "Typing @src in OpenCode lists files you can add to the conversation.",
    t3Tests:
      "T3 Code reports that all four tests pass after it adds a test for an empty list.",
    exampleAnswer: "Example answer.",
    fullComparison: "Read the full comparison",
    modsIntro:
      "Mods let you add features or change how the app looks and works.",
    modsDescription:
      "Find mods by app or task, see what changes and open them in Agent-Native.",
    modsWhat: {
      heading: "Make an app work your way",
      intro:
        "Want more room for a photo or a new tool in your editor? Pick a mod below or ask your AI agent to make one.",
      all: "All",
      title: "Customize Open-Source Apps with Mods",
      body: "Add a mod someone else made, or describe a change and have your agent make it. Remove a mod any time, or share your own with others. Mods work with many of the free, open-source apps in Apps & Mods.",
      developers:
        "For developers, it’s like a package manager for edits to an app’s source code.",
      guide: "How mods work",
      darkroomBefore:
        "A mountain lake photo with menus above it and panels docked on the right.",
      darkroomAfter:
        "The photo fills the window, with the color panel and tools floating over it.",
      with: "{{app}} with the {{mod}} mod",
    },
    univerLimit: "This edition of Univer cannot import or export Excel files.",
    modGuides: {
      "photocraft-clean-cutout": {
        task: "Separate a subject from its background",
        workflow:
          "Use Remove Background or Select Subject with Apple subject detection on macOS 14 or later.",
        alt: "A leaf on transparency beside a leaf with its selection outline.",
      },
      "lightcraft-darkroom": {
        task: "Give your photo more room",
        workflow:
          "Choose View → Appearance → Darkroom. Switch back to Charcoal from the same menu. The theme leaves photo colors untouched.",
        alt: "The dark editor surrounds a landscape with a floating tool rail, filmstrip and adjustment panels.",
      },
      "figcraft-pdf-page-order": {
        task: "Arrange frames for a PDF export",
        workflow:
          "Choose File → PDF page order. Drag frames into reading order or sort by name, then export a single PDF.",
        alt: "A page order dialog over a canvas of presentation frames.",
      },
      "thread-notifications": {
        task: "Mute a busy thread without silencing the rest",
        workflow:
          "Right-click a thread, open Notifications and choose Mute. Switch back to Default to follow your usual settings.",
        alt: "A thread menu with Notify + sound selected and separate options for sound only and mute.",
      },
      "thread-compaction": {
        task: "Choose what your agent remembers",
        workflow:
          "Right-click a thread, open Compaction and choose Loop. Each turn starts fresh with the thread’s note. Click the loop icon to edit it. You can still scroll back through the full conversation.",
        alt: "The Compaction menu shows Standard, Eager, Stateless and Loop with Loop selected.",
      },
      captains: {
        task: "Give each agent a regular job",
        workflow:
          "Choose New captain in the sidebar and describe a job. Open the captain to pick up its conversation or find the threads it started.",
        alt: "Pixel portraits of captains above their threads in T3 Code.",
        link: "Captains · @be_arsh",
      },
      foyer: {
        link: "Foyer · @_spacepi",
        task: "See what needs your attention",
        workflow:
          "Open Home to answer questions, check failed runs and resume recent chats. Customize Foyer lets you choose the cards and wallpaper. Fleet and Live Activity are included.",
        alt: "Foyer home with an inbox and recent chats",
      },
      "foyer-fleet": {
        link: "Foyer · @_spacepi",
        task: "Arrange chats on a canvas",
        workflow:
          "Open Fleet beside Search. Drag related cards together, filter by Live or click a title to open the chat.",
        alt: "Six chat cards connected to one machine",
      },
      "foyer-activity": {
        link: "Foyer · @_spacepi",
        task: "Follow the files your agent reads and changes",
        workflow:
          "Click the pulse icon in a chat. Choose Touched, then click a file to see its history. Turn on Follow in Files to track the agent across folders.",
        alt: "Three edited files beside a chat",
      },
      "j3-code": {
        link: "J3 Code · @worlz_",
        task: "Give T3 Code a compact glass-like workspace",
        workflow:
          "Keep chats in a compact one-line list by default, open skills first in the / menu, and archive settled chats after confirming. Includes Workspace Panel and Image Switcher.",
        alt: "Launch checklist chat and compact threads with workspace details.",
      },
      "workspace-panel": {
        link: "J3 Code · @worlz_",
        task: "Keep workspace details and usage in one side panel",
        workflow:
          "Open Thread details to see your branch and context usage. Click a heading to collapse the section.",
        alt: "Workspace and usage in a side panel.",
      },
      "image-switcher": {
        link: "J3 Code · @worlz_",
        task: "Jump directly between images in a group",
        workflow:
          "Open a group of images in T3 Code on desktop and click the named buttons below the preview to switch directly between them. Arrow keys still work.",
        alt: "Glacier.png selected between Dusk.png and Sunrise.png.",
      },
      "actual-budget-check-balances": {
        task: "Check a YNAB export before you import it",
        workflow:
          "Choose Import my budget → nYNAB → Check balances without importing, then select the JSON export of your plan. Accounts whose reported balance differs from their transactions come first, marked Different. Totals include future transactions, so a difference can come from the export date. Nothing is imported until you go back and choose the file again.",
        alt: "A Check balances window lists three accounts. Everyday Card is marked Different and the other two are marked Matches.",
      },
      "actual-budget-find-repeats": {
        task: "Find payments you may have entered twice",
        workflow:
          "Open an account, clear any search or filters and choose Find possible duplicates in the account menu. Payments or deposits with the same payee, date and amount appear one below the other. Read the notes before you delete anything, because two identical entries can both be real. Run the check again after an edit.",
        alt: "Everyday Card filtered to three pairs of matching payments for a cinema, a fuel station and a grocer.",
      },
      "mailcraft-split-inbox": {
        task: "Try separate tabs in MailCraft’s sample inbox",
        workflow:
          "In the sample inbox, open the By Date menu and choose Split inbox. Switch between Direct and Lists above the messages. Press Esc to see all the sample messages together again without moving them.",
        alt: "A sample MailCraft inbox on the Direct tab, with messages from colleagues and no newsletters.",
        detailAlt:
          "The same inbox on the Lists tab, with newsletters and automated notices.",
      },
      "figcraft-swatch-pinning": {
        task: "Keep your brand colors one click away",
        workflow:
          "Select a layer and open its Fill color picker. Right-click a swatch and choose Pin swatch. Pinned swatches move to the front and gain an outline, like the teal, indigo and red ones here. Click any swatch to apply it. To drop a pin, right-click it and choose Unpin swatch.",
        alt: "A color picker with three outlined pinned swatches at the start of the grid and a Pin swatch menu open.",
      },
      "figcraft-export-presets": {
        task: "Export a poster at three PNG sizes",
        workflow:
          "Select Festival poster and click + beside Export. Open Presets and choose PNG 1x, 2x, 3x. You get three rows, with @2x and @3x suffixes on the larger sizes. Click Export Festival poster. To take the set out, choose its checked entry again, or Undo your last choice.",
        alt: "A festival poster selected, with 1x, 2x and 3x PNG export rows under a closed Presets button.",
      },
      "code-server-modern-workbench": {
        task: "Ask about a function without leaving it",
        workflow:
          "Highlight lines 24–27 of welcome.ts and press Cmd+K, or Ctrl+K on Windows and Linux. Type your question, check the @welcome.ts:24-27 label, then press Return. The Agents panel opens with your question filled in, ready for you to send. Esc closes the box.",
        alt: "A question box above a highlighted function, labeled @welcome.ts:24-27.",
      },
      "excalidraw-select-branch": {
        task: "Move one branch of a release pipeline flowchart",
        workflow:
          "Right-click Staging Build and choose Select branch. Staging Build, Canary 10%, Prod Release and the arrows between them are selected together. Drag the branch into open space and the Preview Deploy branch stays in place while the arrow from CI Checks stays attached. You can also recolor the selection, undo the move, or click empty canvas to clear it.",
        alt: "A CI/CD Release Pipeline flowchart in Excalidraw with Staging Build, Canary 10%, Prod Release and their connecting arrows selected and moved together as one branch below the Preview Deploy branch.",
      },
      "excalidraw-insert-equation": {
        task: "Put the standard deviation formula on a board",
        workflow:
          "Open More tools in the toolbar and choose Equation. Replace the example in the LaTeX box with the sample below. Once the preview appears, press Enter. The formula lands on your board with σ, a long square root and a sum running from i = 1 to N. To close the box without adding anything, click Cancel.",
        alt: "A dark Excalidraw board titled Population standard deviation, with the square root formula for sigma typeset large beneath a blue question about scores.",
      },
      "squoosh-crop-freely": {
        task: "Crop a mountain photo to its ridge",
        workflow:
          "In the Edit panel, click Crop. Drag the corners and edges of the frame to fit the ridge, or drag inside it to move it. A drag outside it draws a new frame. Watch the size below, such as 640 × 440 px. Click Apply to crop both sides, or press Escape to leave the photo as it was. To bring back the whole photo, click Crop again, then Reset and Apply.",
        alt: "A mountain photo in Squoosh cropped to a section of its ridge, with 640 × 440 beside Crop in the Edit panel.",
      },
      "photocraft-keep-the-warp": {
        task: "Replace a warped picture and keep its bend",
        workflow:
          "Open the PSD, select the warped smart object and choose Replace Contents. Pick the new picture and it follows the same curve. Undo brings the old picture back, redo returns the new one. Save and reopen the PSD and the bend is still there. The wave shown here uses a 4×2 warp mesh.",
        alt: "In PhotoCraft, a green and gold nebula follows the same wave after Replace Contents on a warped smart object.",
        beforeAlt:
          "Without the mod, the replacement nebula on the Sheet layer is flat.",
      },
      "photocraft-smooth-brush": {
        task: "Draw quick curves with fewer visible corners",
        workflow:
          "Draw a quick curve with a small brush, then undo the stroke. Try the same path with and without Smooth brush. The bends looked rounder with the mod on.",
        alt: "In PhotoCraft, a black cursive flourish drawn quickly with a small brush across the sky of the Montara lighthouse photo. With Smooth brush the curve comes out rounder.",
        beforeAlt:
          "In PhotoCraft without Smooth brush, the same black flourish shows corners where the mouse points join.",
      },
      "photocraft-turbo": {
        task: "Open PSDs, export PNGs and resize photos faster",
        workflow:
          "Speed up layered PSD import, layer compositing, PNG export and bicubic resizing. Turbo reuses identical rows of pixels. That gives the repeating pattern in the chart a bigger speedup than the photo.",
        alt: "A 44 MP photo resized in Chrome. PhotoCraft took 2.29 s and Turbo took 1.06 s.",
        detailAlt:
          "Repeating pattern, PhotoCraft and Turbo in seconds. Open PSD 1.75 and 0.73, export PNG 2.04 and 0.53, resize 2.22 and 0.51.",
        actionAlt:
          "Bicubic selected in Image Size with proportions linked at 3,840 × 2,880 pixels.",
      },
      "photocraft-check-fringes": {
        task: "Find halo fringes around a cutout",
        workflow:
          "In Select and Mask, tick Check fringes under View Mode. This coastline cutout reports “24 light · 0 dark halo regions”. Click “Light halo · 1140 px” in the list to zoom to that edge. Untick Check fringes to return to your earlier view. The check edits no pixels.",
        alt: "Select and Mask in PhotoCraft with Check fringes on: a camera cutout on a dark matte, halo areas boxed in cyan and magenta, and regions listed.",
      },
      "lightcraft-focus-peaking": {
        task: "Check which details came out sharp",
        workflow:
          "Open a photo in the Loupe and choose View → Loupe Overlay → Focus Peaking. Amber marks trace the sharpest tree edges and water reflections while softer areas stay plain. Press Esc to turn them off. Your photo and its edits stay unchanged.",
        alt: "A landscape photo of evergreen trees reflected in a lake in LightCraft, with amber focus-peaking marks along the tree edges and across the reflections in the water.",
      },
      "lightcraft-blink-compare": {
        task: "Flip between two versions of a mountain photo",
        workflow:
          "With two shots selected, choose View → Compare, then View → Before/After → Blink Compare. They keep trading places in the same spot, and a label names the one showing, here “Candidate · Matterhorn.png”. Watch the ridge and clouds for shifts. Press Esc to return to side by side. Blinking rates and edits nothing.",
        alt: "LightCraft showing one purple flower photo in a single pane, labeled Candidate · LC01249.JPG, above a filmstrip with two versions of that shot.",
      },
      "vectorcraft-compare-gaps": {
        task: "Find the one loose badge in a row",
        workflow:
          "Select the six badges in the middle row and choose Object → Align → Compare Gaps. An orange band fills the wide space, labeled “Gap 48 px, typical 24 px”, and the status bar places it at gap 4 of 5. Press Esc to clear the band. Your shapes and selection stay as they were.",
        alt: "Six colored tiles selected in a row in VectorCraft, with an orange band in one wide space labeled Gap 48 px, typical 24 px.",
      },
      "vectorcraft-flag-fractional-edges": {
        task: "Catch half-pixel edges before a PNG export",
        workflow:
          "With nothing selected, choose File → Export → Flag Fractional Edges to check the whole drawing. Here the status bar reads “3 objects have fractional edges at 1x”. Hover it for the list. Labels name each problem, such as “Cafe: left, right 0.5 px”. Nothing gets moved. Press Esc to clear the marks.",
        alt: "Three rows of colored icon badges in VectorCraft, with dashed orange outlines and fractional edge labels on three of them.",
      },
      "squoosh-presets": {
        task: "Shrink a photo for a web page banner",
        workflow:
          "Open a photo and choose Web hero from the menu beside Compress. Squoosh switches to AVIF at quality 48, and this 2.85 MB lighthouse photo drops to 212 kB. Avatar uses WebP at quality 80 and comes to 406 kB. Drag the divider across the trees to compare the detail. If you move the Quality slider, the menu changes to Custom.",
        alt: "A red panda photo in Squoosh with the Web hero recipe selected, AVIF at quality 48 and a file 82% smaller than the original.",
      },
      "openpencil-preview-breakpoints": {
        task: "Check how a shop page fits on a phone",
        workflow:
          "Select the frame that holds the page and choose View → Preview breakpoints. The shop page appears at 390, 768 and 1280 pixels. Its four products share one row on the desktop, form two rows on the tablet and stack in one column on the phone. Check the Add to bag buttons at each width, then press Escape to go back to editing.",
        alt: "A checkout page side by side at phone, tablet and desktop widths of 390, 768 and 1280 pixels.",
      },
      "excalidraw-code-window": {
        task: "Show a function next to your diagram",
        workflow:
          "Click the code window button in the toolbar. A dark window with sample code appears in a clear spot on the board, here below Auth Middleware in the API Request Pipeline diagram. Double-click the code, select it all and replace it with your own function, such as verifyToken. Press Escape to finish and see the syntax colors. To remove the window, select it and press Delete.",
        alt: "An API Request Pipeline diagram in Excalidraw showing Client Request, Rate Limiter, Auth Middleware and Orders API above a dark TypeScript code window with a verifyToken function.",
      },
      "photocraft-history-wipe": {
        task: "Compare an edit with the original photo",
        workflow:
          "Open the History panel. The list at the top starts on the snapshot from when you opened the file. Click Pin Wipe. The left side shows the original poster in teal and yellow, and the right side shows it in black and white. Drag the handle across the title to compare the lettering. Press Escape to close the comparison and keep your edits.",
        alt: "A surf film poster in PhotoCraft, split by a divider: the original in teal and yellow on the left, the black and white edit on the right.",
      },
      "excalidraw-slides": {
        task: "Present a product release from your whiteboard",
        workflow:
          "Draw a frame around each part of the board you want to show. Choose Present frames in the menu, or press Alt+P (Option+P on a Mac), and move between frames with the arrow keys or corner arrows. This release walkthrough has three frames, stepping from Q2 Launch Roadmap and Release Architecture to Rollout Gates at 3 / 3. To start from a specific slide, select its frame first. Press Escape to return to the board.",
        alt: "The third of three presentation frames shows Rollout Gates with 10% Canary, 50% Cohort and 100% GA checkpoints and a 3 / 3 counter in the corner.",
      },
      "photocraft-darkroom": {
        task: "Focus on the colors in a photo",
        workflow:
          "PhotoCraft opens in Darkroom the first time you use the mod. To return later, choose Darkroom in the workspace switcher. Pick a range in Color & Tone, then move the saturation slider a little at a time. Watch the mountain shadows as well as the sky so a deeper blue doesn’t wash out the detail in the rocks.",
        alt: "A mountain lake fills the PhotoCraft canvas between the Layers and Color Adjustments panels.",
      },
      "appflowy-export-markdown": {
        task: "Export a folder of notes as Markdown",
        workflow:
          "Open the menu beside a page or space and choose Export Markdown. Pick a destination for the new folder, then open a file to check headings, lists and code blocks. To export all the notes in your workspace, use Settings → Manage data. Databases and attachments stay in AppFlowy.",
        detailAlt:
          "Release plan.md shows the exported checklist, rollout table and code block beside the Markdown file tree.",
        alt: "The Export Markdown command beside a release plan with a checklist and a table.",
        link: "AppFlowy users on exporting a collection of notes",
      },
      "dbeaver-copy-mermaid": {
        task: "Copy a database diagram into a README",
        workflow:
          "Select related tables in DBeaver’s database navigator, right-click and choose Copy Mermaid. Compare the diagram with the generated Markdown before pasting it into your README. When a column changes, you can edit the diagram as text alongside the code.",
        detailAlt:
          "DBeaver shows the customers, orders and receipts diagram beside its Mermaid code and confirms the copy to the clipboard.",
        alt: "Teams, projects and milestones connected by foreign keys beside the Mermaid source.",
        link: "A request for Mermaid diagrams in DBeaver",
      },
      "excalidraw-highlight-words": {
        task: "Highlight part of a paragraph",
        workflow:
          "Double-click a text box and select just the words you want to mark, such as “before Friday deploy” or “Session Cache”. Choose a color under Highlight in the left panel. If the deadline moves, edit the sentence in place. Click inside a highlight to change or clear its color without moving the rest of the paragraph.",
        alt: "In an Auth & Session Architecture diagram in Excalidraw, the words “before Friday deploy” are highlighted in yellow and “Session Cache” in green inside a single note.",
        link: "Why Excalidraw users wanted word-level highlighting",
      },
      "excalidraw-run-diagram": {
        task: "Follow a photo upload through a pipeline",
        workflow:
          "Click Originals and press the play button that appears beside it. A pulse runs along the arrows, splits at Upload topic and reaches Gallery and Photo index. Drag the tip of the Gallery arrow to Review and press play again. This time it reaches Review instead of Gallery. Press Escape to stop a run early.",
        alt: "In Excalidraw, a photo upload diagram plays step by step. An arrow is dragged from Gallery to Review, and the diagram runs again along the new path.",
      },
      "excalidraw-paste-table": {
        task: "Spreadsheet cells as an editable table",
        workflow:
          "Copy a range from a spreadsheet, including the header row. Paste them onto the Excalidraw canvas and choose Table in the paste dialog. Here the pasted table lists each service’s owner, latency and release status under API Release Readiness. To change a value, double-click the cell and press Enter to edit its text.",
        detailAlt:
          "A close-up of the pasted API Release Readiness table on the Excalidraw canvas showing Service, Owner, Latency and Status for Auth API, Billing Worker, Search Index and Webhook Queue.",
        alt: "An API Release Readiness board in Excalidraw with a pasted table listing Service, Owner, Latency and Status for Auth API, Billing Worker, Search Index and Webhook Queue.",
        link: "The Excalidraw community’s request for editable tables",
      },
      "figcraft-compare-gaps": {
        task: "Measure the gaps between cards",
        workflow:
          "Select a row of sibling layers or the frame around them and choose View → Compare gaps. Read the distances between neighboring cards. Here the last gap is 36 pixels while the others are 24, so you can see exactly where the row loses its rhythm.",
        alt: "Four product cards with gaps of 24, 24 and 36 pixels and the last distance marked in red.",
      },
      "figcraft-merge-shades": {
        task: "Consolidate near-identical colors",
        workflow:
          "Select the frame you want to clean up and choose Edit → Merge shades. FigCraft groups similar colors and suggests the most common shade in each group. Pick a different swatch if your design system specifies one, then review the groups before merging.",
        alt: "A finance dashboard with groups of similar gray, purple and green swatches in the Merge shades panel.",
        link: "How Figma designers deal with near-identical colors",
      },
      "figcraft-explode-layers": {
        task: "Select a layer hidden behind another",
        workflow:
          "Tilt the current frame and spread its layers apart. Select the layer that was hidden. The document stays unchanged.",
        beforeAlt: "Overlapping layers in a flat view of the frame.",
        alt: "The same frame tilted in 3D with space between its layers.",
      },
      "figcraft-simulate-colorblindness": {
        task: "Check a page for colors people may confuse",
        workflow:
          "Open View → Color vision and choose Deuteranopia. Compare the button and the photos with the original. If something stands out only by its color, add a label or an icon. Switch back to Normal to check the original palette.",
        alt: "A travel page under the Deuteranopia preview, with the red button and the red flowers turned olive.",
        beforeAlt:
          "The same travel page in Normal mode, with a red button, a pink desert sky and red and yellow flowers.",
        link: "Color vision tools used by Figma designers",
      },
      "figcraft-stress-test-text": {
        task: "Test button labels before translation",
        workflow:
          "Select a frame and choose Text → Stress test text. A temporary copy appears beside the original with labels about 35% longer. Compare the two order buttons and look for clipped letters or a second line before deciding how much space to leave.",
        alt: "A coffee order screen beside a longer accented version whose title and button text no longer fit.",
        link: "How design teams check layouts across languages",
      },
      "zed-test-screenshot": {
        requires:
          "Apple silicon Mac only. Needs Apple’s Command Line Tools, Rust, CMake, Node.js 22.18 or newer and 16 GB free. The first install can take 20 minutes. Sign-ins and AI keys are saved unencrypted. Built from Zed’s source. Not affiliated with Zed.",
        task: "See what a failed screenshot test caught",
        workflow:
          "In a project with Playwright and saved reference screenshots, click the triangle next to a test. If the page has changed, the picture appears under the failing line. Drag across it to compare, or show only the changed pixels. Fix the page and run the test again, and the picture goes away.",
        beforeAlt:
          "A test file in Zed with a picture of a lamp shop under the failing line. The Buy now button shows on the expected side and is missing on the actual side.",
        alt: "The same test with only the changed pixels. The shape of the missing Buy now button stands out in red.",
        clipNote: "The clip is sped up.",
      },
      "ghostty-tag-agent": {
        requires:
          "Apple silicon Mac only. Needs Xcode 26 with the Metal toolchain, Zig 0.17.0, gettext, Node.js 22.18 or newer, 3 GB free, and Claude Code or Codex signed in.",
        task: "Change a suggested command",
        workflow:
          "At an empty prompt, type @claude or @codex and ask about the error. The agent explains it and puts one command at the prompt. Press Command-R to ask for a change. Nothing runs until you press Return.",
        alt: "A terminal shows that port 3000 is reserved. Claude has put PORT=3001 npm run dev at the prompt, with a short explanation below.",
      },
      "ghostty-toggle-tabs": {
        task: "Jump back to the last active terminal tab",
        workflow:
          "With Agent-Native open and macOS Accessibility access enabled, visit two tabs in one Ghostty window. Press ⌘B to return to the previous tab, even while a log stream is running. Press it again to get back to your shell. ⌘9 still selects the rightmost tab.",
        alt: "The shell in tab 9 is active again while the log stream remains open in tab 2.",
        beforeAlt:
          "A live log stream in tab 2 with the shell in tab 9 of the same Ghostty window.",
        link: "The Ghostty request for a last-active-tab shortcut",
      },
      "opendaw-strip-silence": {
        task: "Remove silence between vocal phrases",
        workflow:
          "Right-click an audio region and choose Strip silence. Check the shaded gaps before applying the edit. Lower Threshold to keep a quiet syllable, raise Min gap to preserve a short breath and adjust Fade to soften the cuts. The remaining phrases stay in time with the other tracks.",
        detailAlt:
          "A vocal waveform divided into six phrases with threshold, gap and fade controls.",
        alt: "Six separate lead vocal clips sit above continuous harmony, electric piano, bass and drum tracks in openDAW.",
        link: "How Ableton users cut pauses from recorded clips",
      },
      "openpencil-merge-shades": {
        task: "Unify near-matching shades across selected shapes",
        workflow:
          "Select the shapes and choose Edit → Merge shades. OpenPencil compares visible solid fills and strokes, then uses the most frequent shade in each group. If a subtle difference was intentional, undo the merge in one step.",
        detailAlt:
          "Three selected Harbor blue swatches in OpenPencil unified to a single 2563EB fill.",
        alt: "Six selected icon backgrounds in OpenPencil now share a single gray fill, #404040.",
        link: "A Figma discussion about cleaning up similar colors",
      },
      "openpencil-remap-fonts": {
        task: "Replace fonts and map missing weights",
        workflow:
          "Choose Text → Remap fonts and set the scope to the selection or the entire page. Pick the new typeface, then check the weight mappings. If it lacks Semibold, try Medium for that row and keep Bold for headings. Review the affected layer count before applying.",
        alt: "A font mapping from Inter to IBM Plex Sans with Semibold mapped to Medium across twelve layers.",
        link: "How Figma users replace fonts across a design",
      },
      "openpencil-simulate-colorblindness": {
        task: "Preview a design with different color vision",
        workflow:
          "Choose View → Color vision → Deuteranopia and look at the parts of your design that only color tells apart. Reds and greens can turn into similar shades of olive and brown. Try Protanopia and Tritanopia too, then choose Normal to bring the colors back. The preview leaves the document’s fills and strokes untouched.",
        alt: "The two monthly order lines look almost identical under the Deuteranopia simulation.",
        beforeAlt:
          "The Color vision menu beside a monthly orders chart with red and green series.",
        link: "A discussion of color vision previews in design work",
      },
      "vscode-agent-workbench": {
        intro:
          "Keep chat beside your code and browse agent sessions in their own window. The look is made for dark themes. In light and high contrast themes, you see VS Code’s standard look.",
        requires:
          "Mac only. Needs Xcode Command Line Tools, Node.js 22.18 or newer, Git and 12 GB free. Chat needs your own agent, and most need you to sign in. Commit your work before you use Start Over or edit an earlier message: VS Code can undo the agent’s file changes, along with anything you changed in those files afterwards. To update, quit My Code, run npx an-mod@latest remove vscode-agent-workbench --repo vscode and then the install command again.",
        task: "Ask about the code you’re reading",
        workflow:
          "Press Command-I to open chat. Select code and press Command-L to attach it. Press Command-E to switch between the editor and the Agents window. The project shown is made up.",
        alt: "The editor in a compact dark layout with a made-up project called tide-clock. Files are on the left, tide.ts is in the middle and an empty chat is on the right.",
      },
      "vscode-code-move": {
        intro:
          "Code that moved to another file looks like a big deletion and a big addition. Watch it slide to its new place, then read what’s left.",
        requires:
          "Mac only. Needs Xcode Command Line Tools, Node.js 22.18 or newer, Git and 12 GB free. The first install takes about 5 minutes.",
        task: "Review code that moved between files",
        workflow:
          "Open a diff with several files and press Option-F7. The moved lines fold into a row in both files. Click a file name to go to the other end. Lines that were also edited stay visible.",
        alt: "A VS Code comparison where a class moved to its own file. The block slides from the old file to the new one and folds into a row that says where it came from. Then the lines come back.",
      },
      "vscode-pr-map": {
        intro:
          "Open a pull request and see every changed file as a tile, grouped by folder. Bigger changes get bigger tiles.",
        requires:
          "Mac only. Needs Xcode Command Line Tools, Node.js 22.18 or newer, and Git. Private pull requests don’t open from their address. Compare the branches on your Mac instead.",
        task: "Find your way through a large pull request",
        workflow:
          "Choose Pull Request Map: Open Comparison in the Command Palette and paste the address of a public pull request. With the comparison open and Canvas off, choose Pull Request Map: Toggle Map from the palette. Click a tile to open its diff, then press Option-Command-R to mark the file reviewed.",
        alt: "A map of the 192 changed files in a VS Code pull request, grouped by folder. The name throwIfCanceled is chosen and the files that use it stay bright. One of them opens as a diff, then the map returns.",
      },
      "vscode-peel-stack": {
        intro:
          "See a stack of pull requests as one diff, then look at what each one changed by itself.",
        requires:
          "Mac only. Needs Xcode Command Line Tools, Node.js 22.18 or newer, and Git. Private pull requests don’t open from their address. Compare the branches on your Mac instead.",
        task: "Review pull requests that build on each other",
        workflow:
          "Choose Git: Peel the Stack in the Command Palette and paste the address of a public pull request from the stack. Press Enter for the combined diff. Pull a number to the right and drag down to go through the pull requests one at a time.",
        alt: "A list of 21 PyTorch pull requests folds into one combined diff. The pointer pulls out the first number and moves down, and the diff shows one pull request at a time. Then the list opens again.",
      },
      "vscode-canvas": {
        requires:
          "Mac only. Needs Xcode Command Line Tools, Node.js 22.18 or newer, Git and 12 GB free. The first install takes about 5 minutes.",
        task: "Follow an import between open files",
        workflow:
          "Choose View → Appearance → Toggle Canvas. Follow a line to the imported file and edit it on its card. Choose Toggle Canvas again to return to tabs.",
        alt: "In VS Code, three lighthouse posters and three code files sit on one canvas. Lines join index.html to the two files it loads. The view zooms in on the Heceta Head poster and back out.",
      },
      "openpencil-spacing-guides": {
        task: "Measure the gaps between shapes in a row",
        workflow:
          "Select the shapes together and choose View → Compare gaps, or press Alt+Shift+R. Read the pixel distances between neighboring shapes. Matching gaps have gray labels, and one that differs is red. Check which shape is out of place before moving it.",
        alt: "Four colored squares selected in a row, with gray labels on two 24-pixel gaps and a red one on a 40-pixel gap.",
      },
      "openpencil-stress-test-text": {
        task: "Find text that overflows a translated layout",
        workflow:
          "Select one frame and press Alt+Shift+T. OpenPencil puts a temporary copy to its right with accented, longer text. Check the trial button, then scan the feature list for extra lines. The longer labels simulate expansion so you can test the layout before the translations arrive.",
        alt: "Two versions of a subscription card showing the longer trial label clipped at the right edge.",
        link: "How teams test longer translations in a design",
      },
      "openslide-print-handouts": {
        task: "Print three slides per page with notes",
        workflow:
          "Open Download and choose Print handouts. Each A4 page pairs three slide thumbnails with eight ruled lines per slide. Save a PDF first to check small chart labels, then print copies for the room. A short final page keeps the same space for writing.",
        detailAlt:
          "Print handouts is highlighted in the Open Slide export menu above the Papercut Zine Fest 2027 deck.",
        alt: "Two handout pages with slide thumbnails on the left and ruled space for notes on the right.",
        link: "PowerPoint users on leaving room for handwritten notes",
      },
      "pdfcraft-find-duplicates": {
        task: "Review repeated pages in a merged PDF",
        workflow:
          "Choose Edit → Pages → Find duplicate pages. Check each match before deleting and deselect any repeats you want to keep.",
        alt: "A travel guide in PdfCraft opens on a photograph of a rocky coast.",
      },
      "photocraft-layer-names": {
        task: "Rename a group of selected layers",
        workflow:
          "Select layers and choose Layer → Find and Replace Layer Names. Enter the text to find and its replacement, or leave the replacement empty to remove it.",
        alt: "A coastal poster in PhotoCraft with five layer names starting with Spring.",
      },
      "openpencil-copy-all-text": {
        task: "Collect the words in a design for review",
        workflow:
          "Right-click a frame or several selected layers and choose Copy/Paste as → Copy all text.",
        alt: "An OpenPencil ferry card with a departure time and a Book crossing button.",
      },
      "pdfcraft-find-blanks": {
        task: "Find blank backs in a double-sided PDF scan",
        workflow:
          "Choose Edit → Pages → Find blank pages. PDFCraft checks the scan locally and selects likely blanks. Look through the selected thumbnails for faint signatures, pencil marks or a short final paragraph. Deselect pages you need to keep before deleting the rest together.",
        detailAlt:
          "The Find blank pages command in the PDF page thumbnails menu.",
        alt: "PDFCraft shows a sample purchase order beside a blank scan, with pages 2, 4 and 6 selected in the thumbnail panel.",
        link: "How Acrobat users handle blank pages in scans",
      },
      "photocraft-separate-texture": {
        task: "Retouch a photo with frequency separation",
        workflow:
          "Select a visible pixel layer in an 8-bit RGB photo and choose Image → Separate texture. In the Tone preview, raise Radius until the pores in the orange peel disappear but the outline stays sharp. Switch to Texture to check the detail, then apply and retouch the two layers independently.",
        detailAlt:
          "PhotoCraft shows the citrus image with Texture and Tone layers in the Frequency Separation group above the original background.",
        alt: "A close-up of orange peel with the Tone preview and a three-pixel separation radius.",
        link: "Retouchers discussing frequency separation in Photoshop",
      },
      "excalidraw-tidy-diagram": {
        task: "Straighten a tangled flowchart",
        workflow:
          "Select the shapes and arrows, right-click a shape and choose Tidy diagram. The branches line up side by side and the arrows stay connected. Locked shapes stay where you put them. Undo restores the original layout.",
        beforeAlt:
          "Arrows cross between the boxes of a photo upload diagram, and some run behind other boxes.",
        alt: "The same diagram in four rows. The arrows run from top to bottom without crossing.",
      },
      "svgedit-merge-shades": {
        task: "Merge near-identical fill colors in an SVG",
        workflow:
          "Choose Merge shades from the SVG-Edit menu. Check the preview and uncheck any solid fills you want to keep separate. Choose Merge to apply the checked groups or press Escape to cancel. One Undo restores all the original shades.",
        alt: "The Merge shades dialog in SVG-Edit groups five shapes in three close blues.",
      },
      "squoosh-limit-size": {
        task: "Compress a JPEG to fit a size limit",
        workflow:
          "Choose MozJPEG, enter 50 KB in Limit size and click Fit. Drag the divider over the petals to check the detail. If even the lowest quality exceeds the limit, resize the image and try again.",
        alt: "Squoosh shows a divider over a red panda and the Limit size field.",
      },
      "univer-compare-sheets": {
        task: "Compare two versions of a spreadsheet",
        workflow:
          "Right-click the original sheet tab, choose Compare sheets and select the revised sheet. Use a stable identifier such as a product code to pair rows. In the comparison sheet, check changed prices separately from added or removed items so a reordered quote is easier to review.",
        alt: "A comparison sheet showing old and new prices, differences and color-coded added and removed rows.",
        link: "An Excel user comparing revised estimates",
      },
      "univer-formula-auditor": {
        task: "Trace a formula back to its inputs",
        workflow:
          "Select the total and choose Formulas → Audit formulas. Read the intermediate values in the sidebar to find the first unexpected result. Follow Precedents to see which cells feed the formula, then check Dependents to see which other totals a correction would affect.",
        detailAlt:
          "Univer traces the contingency formula in F9 to the project subtotals and a 7.5% rate, with the total budget highlighted as a dependent.",
        alt: "A sales forecast with the cells used in a calculation highlighted beside the formula and its result.",
      },
      "univer-match-names": {
        task: "Match company names across two lists",
        workflow:
          "Select the first list, right-click and choose Match names. Pick the second range and check whether the first row contains headings. Review uncertain pairs before relying on the results. A spelling variation can refer to the same business, but two similar names can also be separate accounts.",
        alt: "The new sheet separates confident matches, possible matches and unmatched names.",
        beforeAlt:
          "Billing and CRM accounts beside match scores and a count of pairs that need review.",
        link: "An Excel discussion about matching inconsistent names",
      },
      "univer-split-rows": {
        task: "Split a list in one cell into separate rows",
        workflow:
          "Select the guest list column, right-click and choose Split rows. Commas, semicolons and line breaks separate the names. Put a name such as “Lee, Kim” in double quotes to keep it together. The new sheet repeats the event, time and room for each guest.",
        alt: "One row per guest with the event date, time and room repeated alongside each name.",
        link: "An Excel user turning attendee lists into rows",
      },
      "univer-unpivot-columns": {
        task: "Unpivot monthly columns into rows",
        workflow:
          "Select the table and choose Unpivot columns from the context menu. Keep Item as the identifier, check the live preview and click Create sheet. Each month now has its own row with Item, Date and Value on a new sheet, and the original stays unchanged.",
        alt: "Each item has one row per month in the new sheet, with Item, Date and Value columns.",
        beforeAlt:
          "Monthly columns beside the Unpivot columns panel with its preview.",
        link: "An Excel discussion about turning monthly reports into rows",
      },
      "zed-compare-syntax": {
        task: "Read a code diff without formatting noise",
        workflow:
          "Open a file with local edits and run Compare syntax from Zed’s task runner, or press ⌥⇧⌘D. Review the changes against Git HEAD. A changed calculation stands out even after a formatter has rewrapped the whole file. Zed uses Difftastic if available. Otherwise the mod compares the code with its built-in parser.",
        detailAlt:
          "Zed reports no syntax changes in pricing.ts after ignoring 57 lines of formatting changes.",
        alt: "Zed highlights the change from North to South in ferry-a.ts. The departure times stay the same.",
        link: "Zed users asking for Difftastic support",
      },
      "zed-open-workspace": {
        task: "Open a VS Code workspace in Zed",
        workflow:
          "Run Open workspace from the Zed task runner or press ⌥⇧⌘O. Choose a .code-workspace file to open its local folders in one window. Expand each project root in the sidebar to check that the API, shared library and web client are all present.",
        alt: "A Zed project tree with multiple local folders open beside a TypeScript editor.",
        link: "The Zed request for .code-workspace support",
      },
      "rscode-pr-map": {
        task: "Review a pull request or branch as a visual map",
        workflow:
          "Open a trusted project in RSCode. Press ⌃⌘M (or run Pull Request Map: Open Comparison), choose a local Git range, working tree changes or a public GitHub pull request URL. Bigger changes appear as larger tiles grouped by folder. Click any tile to open RSCode’s native diff editor, press ⌥⌘R to mark it reviewed and step through unreviewed files with ⌥] and ⌥[.",
        alt: "Pull Request Map in RSCode showing changed billing TypeScript files as folder-grouped treemap tiles with line counts, added symbols and local review notes.",
        detailAlt:
          "Pull Request Map in Light Modern inside RSCode showing folder tiles, diff snippets and the right-hand file inspector.",
      },
      "rscode-peel-stack": {
        task: "Inspect a commit or branch stack one layer at a time",
        workflow:
          "Open a trusted project in RSCode. Press ⌃⌘K (or run Peel the Stack: Open Stack) and pick a commit range or comma-separated branch chain. Start on All for the combined diff, then use the numbered strip or Up and Down arrows to peel out any single commit and open its native diff in RSCode.",
        alt: "Peel the Stack in RSCode showing Layer 2 selected on the left numbered strip with a Later edited in layer 3 badge on invoice.ts.",
        detailAlt:
          "Peel the Stack in Light Modern inside RSCode with numbered layers on the left and inline diff hunks on the right.",
      },
      "zen-snooze-tabs": {
        task: "Bring a browser tab back tomorrow",
        workflow:
          "Open Snooze tabs on the page you want to revisit. Choose Tomorrow 9 AM or set a custom time. The tab leaves the workspace until it is due. If you need it sooner, find the page in the snoozed list and choose Wake now.",
        alt: "A travel article with choices for tomorrow, next week or a custom time and a Wake now action.",
        link: "A Zen user’s approach to snoozing tabs",
      },
      "vscode-live-component": {
        intro:
          "See your React component right below its line of code. Drag a number and it changes live.",
        requires:
          "Mac only. Needs Xcode Command Line Tools, Node.js 22.18 or newer, Git and 12 GB free. The first install takes about 5 minutes. Works with React projects that use Vite.",
        task: "Adjust a value in a JSX tag",
        workflow:
          "Start the component server in your trusted Vite project. Place the caret inside a JSX tag and choose Toggle Live Component. Hold Command and drag a number left or right. Undo once to reverse the whole drag.",
        beforeAlt: "A JSX tag with a numeric value in the editor.",
        alt: "The rendered React component just below the tag.",
      },
      "code-server-vertical-tabs": {
        task: "Find an open editor in a vertical tab list",
        workflow:
          "Open the Tabs view in the sidebar and type part of a filename, such as .test, into Filter open tabs. Only matching files like cart.test.ts and tax.test.ts stay in the list. Select an entry to switch to that file.",
        detailAlt:
          "The vertical Tabs sidebar groups six files by editor pane, with orbit.ts and planets.ts open side by side.",
        alt: "A vertical list of open TypeScript files, filtered to cart.test.ts and tax.test.ts, beside the active file.",
      },
      "excalidraw-export-grid": {
        task: "Keep the grid when exporting a drawing",
        workflow:
          "Open Export image and turn on Include grid. Check your shapes against the grid lines in the preview, then save a PNG or SVG. You can also copy a PNG straight into a document. Background and Dark mode work independently of the grid.",
        alt: "A rounded rectangle and an ellipse in Excalidraw’s export preview with Include grid turned on.",
        link: "Why Excalidraw users want the grid in exported images",
      },
    },
    listing: {
      drawio: {
        features: {
          "0": "Shape libraries for flowcharts and networks",
          "1": "Connectors that follow shapes as you move them",
          "2": "Multiple pages in one diagram",
          "3": "Import from Visio (.vsdx)",
          "4": "Export to PNG, SVG and PDF",
        },
      },
      hex: {
        overview:
          "Dictate a message or a draft on an Apple silicon Mac running macOS 15 or later.\n\nOn our Mac, Hex automatically downloaded about 733 MB of speech model files the first time we opened it. The 49.8 MB app is separate. Once the models are ready, you can dictate offline.",
        features: {
          "0": "Paste dictated text at the cursor",
          "1": "Remove filler words",
          "2": "Add names to your vocabulary",
        },
      },
      handy: {
        overview:
          "Press a shortcut, speak, and Handy pastes your words where you’re typing. The speech model runs on your computer.\n\nGet installs Handy on Macs with Apple silicon. Handy asks for microphone and accessibility access, and downloads the speech model you choose before your first dictation.\n\nVoice snippets and Spoken formatting work on a copy of text you paste from Handy’s History. Snippets expand a saved phrase. Formatting turns “new line” and “new paragraph” into breaks. Neither one changes what Handy types while you dictate.",
        features: {
          "0": "Dictate into the app you’re typing in",
          "1": "Choose a local speech model",
          "2": "Copy a recent transcript from History",
        },
      },
      openwhispr: {
        overview:
          "Dictate into the app you’re writing in or turn a recording into text. Choose a local speech model to keep the audio on your computer, or connect a cloud provider.\n\nGet installs OpenWhispr on Macs with Apple silicon. The video shows the Linux app.\n\nWhen we transcribed a short recording with Ribbon, the exported SRT caption covered only the first three seconds.",
        features: {
          "0": "Dictate into a note",
          "1": "Import audio files",
          "2": "Export text and SRT captions",
        },
      },
      yogurt: {
        overview:
          "Yogurt transcribes calls and drafts a summary without a bot joining the meeting. Check names and deadlines against the transcript before sharing.\n\nGet installs Yogurt on Apple silicon Macs running macOS 14.4 or later. The first launch downloads several gigabytes of models. The screenshots show the Linux app.",
        features: {
          "0": "Import notes from Granola",
          "1": "Search meeting transcripts",
          "2": "Review next steps",
        },
      },
      meetily: {
        overview:
          "Meetily Community requires an Apple silicon Mac. When you click Get, Desktop asks before downloading the app (48.1 MB) from Zackriya Solutions and five model files (3.41 GB total) from Hugging Face. Parakeet transcribes recordings and Qwen creates summaries on your Mac.\n\nFor a recording in Downloads or on your Desktop, open Meetily first. In Agent-Native, choose “Copy recording to Meetily”, then import the copy in Meetily.\n\nCheck names and deadlines against the transcript before sharing your notes. The pictures show the Linux edition.",
        features: {
          "0": "Transcribe recorded meetings",
          "1": "Search the transcript",
          "2": "Summarize a call locally",
        },
      },
      opendesign: {
        overview:
          "Review a prototype in a local build of OpenDesign and leave questions on individual elements.",
        features: {
          "0": "Inspect the code",
          "1": "Pin comments to elements",
          "2": "Browse design templates",
        },
      },
      pireel: {
        overview:
          "Trim and arrange clips on a timeline, add captions by hand to the first video clip and export an MP4. This build has no hosted AI or automatic transcription.",
        features: {
          "0": "Import video clips",
          "1": "Edit caption text",
          "2": "Export an MP4",
        },
      },
      presenton: {
        overview:
          "Presenton is a slide editor for talks that start with an outline. Draft slides yourself or configure an AI model to help.",
        features: {
          "0": "Edit slide text",
          "1": "Change layouts",
          "2": "Review the outline",
        },
      },
      lightcraft: {
        overview:
          "LightCraft is a free, open-source Lightroom alternative for sorting a shoot and editing photos without changing the originals. Zoom in on two frames together or flip between them with the optional Blink Compare mod to see which is sharper. You can save your picks as a PDF contact sheet with filenames, ready to print.\n\nUse the Mac app to import a Lightroom Classic catalog. Smart Collections become ordinary albums.",
      },
    },
    modNames: {
      "photocraft-clean-cutout": "Clean cutout",
      "lightcraft-darkroom": "Darkroom theme",
      "figcraft-pdf-page-order": "PDF page order",
      "thread-notifications": "Thread Notifications",
      "thread-compaction": "Thread Compaction Mode",
      captains: "Captains",
      foyer: "Foyer",
      "foyer-fleet": "Foyer Fleet",
      "foyer-activity": "Live Activity",
      "j3-code": "J3 Code",
      "workspace-panel": "Workspace Panel",
      "image-switcher": "Image Switcher",
      "excalidraw-run-diagram": "Run diagram",
      "drawdb-copy-join": "Copy join",
      "drawdb-find-unindexed-keys": "Find unindexed keys",
      "actual-budget-check-balances": "Check balances",
      "actual-budget-find-repeats": "Find possible duplicates",
      "stackedit-paste-table": "Paste table",
      "stackedit-check-anchors": "Check anchors",
      "mermaid-rename-node": "Preview rename",
      "mermaid-number-edges": "Number edges",
      "plannotator-check-overlaps": "Check overlaps",
      "plannotator-check-anchors": "Check anchors",
      "open-webui-compare-answers": "Compare answers",
      "open-webui-collect-code": "Collect code",
      "svgedit-select-matching-paint": "Select matching paint",
      "svgedit-merge-shades": "Merge shades",
      "graphviz-trace-branch": "Trace branch",
      "graphviz-shortest-route": "Shortest route",
      "jsoncrack-create-patch": "Create patch",
      "jsoncrack-find-outliers": "Find outliers",
      "dbeaver-compare-results": "Compare results",
      "figcraft-check-tap-zones": "Check tap zones",
      "openpencil-preview-breakpoints": "Preview breakpoints",
      "openslide-speaker-teleprompter": "Speaker teleprompter",
      "hyperframes-zoom-clicks": "Zoom clicks",
      "pdfcraft-interleave-scans": "Interleave scans",
      "pdfcraft-split-spreads": "Split spreads",
      "jspaint-mirror-brush": "Mirror brush",
      "jspaint-tile-preview": "Tile preview",
      "deckcraft-estimate-pacing": "Estimate pacing",
      "vscode-code-move": "Watch Code Move",
      "vscode-canvas": "Canvas",
      "deckcraft-flag-overflow": "Flag overflow",
      "wordcraft-find-repeats": "Find repeats",
      "wordcraft-check-acronyms": "Check acronyms",
      "vscode-live-component": "Live Component",
      "vscode-agent-workbench": "Agent Workbench",
      "vscode-pr-map": "Pull Request Map",
      "vscode-peel-stack": "Peel the Stack",
      "designcraft-size-cover": "Size cover",
      "designcraft-weigh-copies": "Weigh copies",
      "cadcraft-total-paths": "Total paths",
      "cadcraft-group-circles": "Group circles",
      "filmcraft-copy-chapters": "Copy chapters",
      "filmcraft-zoom-clicks": "Zoom clicks",
      "zed-test-screenshot": "Screenshot under the test",
      "ghostty-tag-agent": "Tag your agent",
      "soundcraft-select-alternates": "Select alternates",
      "soundcraft-strum-chords": "Strum chords",
      "materialcraft-find-dead-ends": "Find dead ends",
      "materialcraft-trace-impact": "Trace impact",
      "effectcraft-find-gaps": "Find gaps",
      "effectcraft-find-busy-frames": "Find busy frames",
      "notecraft-show-backlinks": "Show backlinks",
      "notecraft-find-broken-links": "Find broken links",
      "mailcraft-split-inbox": "Split inbox",
      "mailcraft-check-audience": "Check audience",
      "figcraft-explode-layers": "Explode layers",
      "vectorcraft-compare-gaps": "Compare gaps",
      "vectorcraft-flag-fractional-edges": "Flag fractional edges",
      "lightcraft-focus-peaking": "Focus peaking",
      "lightcraft-blink-compare": "Blink compare",
      "solidcraft-check-bed-fit": "Check bed fit",
      "solidcraft-compare-blanks": "Compare blanks",
      "texturecraft-check-seams": "Check seams",
      "texturecraft-budget-maps": "Budget maps",
      "photocraft-keep-the-warp": "Keep the warp",
      "photocraft-turbo": "PhotoCraft Turbo",
      "photocraft-check-fringes": "Check fringes",
      "photocraft-smooth-brush": "Smooth brush",
      "posthog-rotate-dashboards": "Rotate dashboards",
      "opendesign-comments": "Design feedback",
      "opendesign-check-tap-targets": "Check tap targets",
      "presenton-comments": "Deck feedback",
      "presenton-flag-overflow": "Flag overflow",
      "pireel-import-captions": "Import captions",
      "pireel-correct-all": "Find and replace",
      "musescore-find-parallels": "Find parallels",
      "musescore-check-page-turns": "Check page turns",
      "kdenlive-cut-pauses": "Cut the pauses",
      "kdenlive-vertical-copy": "Make a vertical copy",
      "audacity-detect-plosives": "Detect plosives",
      "audacity-tame-sibilance": "Tame sibilance",
      "figcraft-classic-tools": "Classic UI",
      "figcraft-original-tabs": "Original tabs",
      "figcraft-agent-mentions": "Agent mentions",
      "figcraft-compare-gaps": "Compare gaps",
      "figcraft-export-presets": "Export sets",
      "figcraft-merge-shades": "Merge shades",
      "figcraft-simulate-colorblindness": "Simulate colorblindness",
      "figcraft-stress-test-text": "Stress test text",
      "figcraft-swatch-pinning": "Pinned Swatches",
      "openpencil-simulate-colorblindness": "Simulate colorblindness",
      "openpencil-agent-mentions": "Agent mentions",
      "openpencil-merge-shades": "Merge shades",
      "openpencil-remap-fonts": "Remap fonts",
      "openpencil-spacing-guides": "Compare gaps",
      "openpencil-stress-test-text": "Stress test text",
      "openpencil-copy-all-text": "Copy all text",
      "openpencil-export-sets": "Export sets",
      "design-check-tap-zones": "Check tap zones",
      "design-stress-text": "Stress text",
      "photocraft-history-wipe": "History wipe",
      "photocraft-darkroom": "Darkroom Layout",
      "photocraft-agent-mentions": "Agent mentions",
      "photocraft-layer-names": "Find and replace layer names",
      "photocraft-separate-texture": "Separate texture",
      "compositor-compare-edits": "Compare edits",
      "immich-library-shortcuts": "Library shortcuts",
      "immich-selection-focus": "Selection focus",
      "immich-thumbnail-privacy": "Blur thumbnails",
      "immich-compare-details": "Compare details",
      "immich-rank-sharpness": "Rank sharpness",
      "excalidraw-tidy-diagram": "Tidy diagram",
      "excalidraw-code-window": "Code window",
      "excalidraw-slides": "Present frames",
      "excalidraw-agent-mentions": "Agent mentions",
      "excalidraw-export-grid": "Export grid",
      "excalidraw-highlight-words": "Highlight words",
      "excalidraw-insert-equation": "Insert equation",
      "excalidraw-paste-table": "Paste table",
      "excalidraw-select-branch": "Select branch",
      "comfyui-compare-workflows": "Compare workflows",
      "comfyui-trace-inputs": "Trace inputs",
      "squoosh-batch-compression": "Compress multiple images",
      "squoosh-choose-background": "Choose background",
      "squoosh-crop-freely": "Crop freely",
      "squoosh-limit-size": "Limit size",
      "squoosh-presets": "Compression recipes",
      "simple-sidebar": "Simple Sidebar",
      "browser-element-picker": "Browser Element Picker",
      inbox: "Inbox",
      "last-project": "New Chat in Last Project",
      "code-server-ask-selection": "Ask about selected code",
      "code-server-modern-workbench": "Modern Workbench",
      "code-server-vertical-tabs": "Vertical Tabs",
      "code-server-route-comments": "Route comments",
      "zed-agent-tasks": "Ask from Zed",
      "zed-compare-syntax": "Compare syntax",
      "zed-open-workspace": "Open workspace",
      "rscode-pr-map": "Pull Request Map",
      "rscode-peel-stack": "Peel the Stack",
      "zed-cursor-mode": "Cursor mode",
      "ghostty-assistant-handoff": "Assistant scrollback & screen handoff",
      "ghostty-fix-this-error": "Fix errors",
      "ghostty-natural-language-terminal": "Suggest commands",
      "ghostty-toggle-tabs": "Toggle tabs",
      "opencode-diff-bookmarks": "Diff bookmarks",
      "opencode-review": "Review progress",
      "openclaw-prompt-preflight": "Check before sending",
      "openclaw-session-brief-export": "Copy a handoff",
      "opendaw-select-alternates": "Select alternates",
      "opendaw-strip-silence": "Strip silence",
      "helio-arpeggio-patterns": "Arpeggio patterns",
      "helio-custom-scale": "Custom scale",
      "hyperframes-copy-chapters": "Copy chapters",
      "hyperframes-linked-narration": "Replace narration",
      "appflowy-agent-mentions": "Mention agents",
      "appflowy-assistant": "Ask an assistant about selected text",
      "appflowy-export-markdown": "Export Markdown",
      "memos-carry-unfinished": "Carry unfinished",
      "memos-split-headings": "Split headings",
      "gridcraft-compare-sheets": "Compare sheets",
      "gridcraft-unpivot-columns": "Unpivot columns",
      "univer-match-names": "Match names",
      "univer-agent-mentions": "Agent mentions",
      "univer-compare-sheets": "Compare sheets",
      "univer-formula-auditor": "Audit formulas",
      "univer-split-rows": "Split rows",
      "univer-unpivot-columns": "Unpivot columns",
      "univer-highlight-duplicates": "Highlight duplicates",
      "univer-quick-pivot": "Quick pivot",
      "univer-keep-latest": "Keep latest",
      "openslide-agent-mentions": "Agent mentions",
      "openslide-loop-slides": "Loop slides",
      "openslide-print-handouts": "Print handouts",
      "openslide-skip-slides": "Skip slides",
      "openslide-speaker-notes": "Rehearse slide timing",
      "pdfcraft-agent-mentions": "Agent mentions",
      "pdfcraft-compare-ocr": "Compare scanned text",
      "pdfcraft-find-blanks": "Find blank pages",
      "pdfcraft-find-duplicates": "Find duplicate pages",
      "dbeaver-assistant": "Ask an assistant about SQL",
      "dbeaver-copy-mermaid": "Copy Mermaid",
      "dbeaver-query-studio": "Query studio",
      "posthog-pin-baseline": "Pin baseline",
      "zen-agent-split-view": "Agent Split View",
      "zen-ask-my-tabs": "Ask across tabs",
      "zen-link-scrolling": "Link scrolling",
      "zen-smart-history": "Find a past visit",
      "zen-snooze-tabs": "Snooze tabs",
      "zen-tab-cleanup": "Archive idle tabs",
      "zen-website-redesign": "Site reading styles",
      "brave-ask-my-tabs": "Compare selected tabs",
      "drawio-loose-connectors": "Check loose connectors",
      "drawio-compare-revisions": "Compare revisions",
      "rustyfiles-compare-folders": "Compare folders",
      "syncthing-sync-help": "Copy a sync report",
      "syncthing-test-ignores": "Test ignores",
      "mail-priority-inbox": "Priority Inbox",
      "mail-split-pane": "Split Reading Pane",
      "mail-compose-dock": "Docked Compose",
      "mail-unanswered-questions": "Unanswered questions",
      "clips-copy-chapters": "Copy chapters",
      "clips-loop-selection": "Loop selection",
      "calendar-conflict-preview": "Conflict Preview",
      "calendar-focus-blocks": "Focus Blocks",
      "calendar-meeting-briefs": "Pre-Meeting Briefs",
      "super-productivity-freshstart": "Reschedule overdue tasks",
      "super-productivity-focus3": "Today three",
      "super-productivity-quick-capture": "Quick capture",
      "lapce-review-changes": "Review changes",
      "codeedit-review-changes": "Review changes",
      "mailspring-split-inbox": "Split inbox",
      "chrome-devtools-quick-ports": "Quick Dev Server Presets",
      "chrome-devtools-responsive-bar": "Responsive Viewport Bar",
      "mailspring-check-recipients": "Check recipients",
      "mailspring-palette": "Mail commands",
      "mailspring-smart-followups": "Follow-up nudges",
      "storybook-story-jump": "Quick Story Jump",
      "storybook-viewport-bar": "Responsive Viewport Bar",
    },
    modSummaries: {
      "lightcraft-darkroom":
        "Choose Darkroom in View → Appearance for floating panels and a slim tool rail.",
      "figcraft-pdf-page-order":
        "Open PDF page order in File to reorder frames without moving them on the canvas.",
      "thread-notifications":
        "Right-click a thread to choose alerts, sound or mute for just that chat.",
      "thread-compaction":
        "Control how much history each thread keeps. Start each loop with a short handoff note.",
      captains:
        "Keep agents and their threads at the top of the sidebar. By @be_arsh.",
      foyer: "See what needs your attention when you start a new chat.",
      "foyer-fleet":
        "Arrange chats on a canvas and open the one that needs you.",
      "foyer-activity": "Follow the files your agent reads and changes.",
      "j3-code":
        "Fit more chats in the sidebar, group workspace details and jump between images.",
      "workspace-panel":
        "Check your branch, context and usage in a collapsible right sidebar.",
      "image-switcher": "Jump to an image by filename or use the arrow keys.",
      "excalidraw-run-diagram":
        "Press play to follow a pulse along the arrows in a diagram.",
      "mailspring-check-recipients":
        "For existing Mailspring installs. Catch a reply headed to the whole group and switch to the sender before sending.",
      "mailspring-palette":
        "For existing Mailspring installs. Type an action and apply it to the selected message.",
      "mailspring-smart-followups":
        "For existing Mailspring installs. Flag sent threads still awaiting a reply with one-click snooze or follow-up draft.",
      "mailspring-split-inbox":
        "For existing Mailspring installs. Switch from a crowded inbox to conversations with people while newsletters wait in their own view.",
      "drawdb-copy-join": "Copy the shortest SQL join between two tables.",
      "drawdb-find-unindexed-keys":
        "Find foreign keys without a matching index.",
      "actual-budget-check-balances":
        "Check account balances against transactions in a full YNAB JSON export before importing it.",
      "actual-budget-find-repeats":
        "Spot possible repeat payments and deposits by account, payee, date and amount.",
      "stackedit-paste-table":
        "Paste a range of spreadsheet cells into the editor to make a Markdown table.",
      "stackedit-check-anchors":
        "Right-click a heading link in the preview to find broken links and jump to their Markdown.",
      "mermaid-rename-node":
        "See every affected line before renaming a node ID.",
      "mermaid-number-edges":
        "Click the number beside a flowchart arrow to jump to its line of code.",
      "plannotator-check-overlaps":
        "Jump between edits that touch the same words before you send feedback.",
      "plannotator-check-anchors":
        "Jump from a link that goes nowhere to its place in the Markdown.",
      "open-webui-compare-answers":
        "See which words or lines changed between two replies to the same prompt.",
      "open-webui-collect-code":
        "Download every code block in a reply as one Markdown file, in order.",
      "svgedit-select-matching-paint":
        "Select visible, unlocked shapes with the same fill or outline color.",
      "svgedit-merge-shades":
        "Preview similar fill colors, choose which shades to merge and undo all the changes at once.",
      "graphviz-trace-branch":
        "See which nodes a chosen node can never reach, without rewriting your DOT source.",
      "graphviz-shortest-route":
        "See the route with the fewest edges between two nodes.",
      "jsoncrack-create-patch":
        "Compare two versions of your JSON and copy or download the changes as a patch.",
      "jsoncrack-find-outliers":
        "Right-click an array to jump to objects with missing keys or inconsistent value types. Press Escape to clear.",
      "dbeaver-compare-results":
        "Match two SQL results by a unique column to find added, removed and changed cells.",
      "figcraft-check-tap-zones":
        "Find small tap targets and see which would overlap if enlarged.",
      "openpencil-preview-breakpoints":
        "Compare one auto-layout frame at phone, tablet and desktop widths side by side.",
      "openslide-speaker-teleprompter":
        "Read scrolling speaker notes while keeping the next slide and elapsed time in view.",
      "hyperframes-zoom-clicks":
        "Zoom in on clicked controls using a recording’s click log.",
      "pdfcraft-interleave-scans":
        "Combine a stack of fronts and a reversed stack of backs into one correctly ordered PDF.",
      "pdfcraft-split-spreads":
        "Turn a scan with two book pages per image into individually readable pages in order.",
      "jspaint-mirror-brush":
        "Paint symmetrical shapes in one stroke with horizontal or vertical brush mirroring.",
      "jspaint-tile-preview":
        "Preview seamless patterns in a live 3x3 grid while painting the center tile.",
      "deckcraft-estimate-pacing":
        "Find slides whose notes take longer to read aloud than the slide allows.",
      "vscode-code-move":
        "Watch moved code travel to its new file, then read what’s left.",
      "vscode-canvas": "Edit open files on cards connected by their imports.",
      "deckcraft-flag-overflow":
        "Jump to text boxes that still spill past their edges after auto-fit.",
      "wordcraft-find-repeats":
        "Jump between copies of the same paragraph in your document.",
      "wordcraft-check-acronyms":
        "Find acronyms used before you spell them out.",
      "vscode-live-component":
        "Drag a number in React code and watch the component change just below it.",
      "vscode-agent-workbench":
        "Keep chat beside your code and switch to a separate Agents window in a compact dark layout.",
      "vscode-pr-map":
        "See every file in a pull request as a tile and zoom into its diff.",
      "vscode-peel-stack":
        "Read a stack of pull requests as one diff, then pull out any one of them.",
      "designcraft-size-cover":
        "Calculate the spine, folds and full cover size for a perfect-bound book.",
      "designcraft-weigh-copies":
        "Estimate the paper weight of one copy or a whole print run.",
      "cadcraft-total-paths":
        "Add up the lengths of lines, arcs, circles and lightweight polylines by layer for a cutting estimate. Blocks are skipped.",
      "cadcraft-group-circles":
        "Compare standalone circles by diameter and copy their center coordinates by layer.",
      "filmcraft-copy-chapters":
        "Copy chapter timestamps from your markers for a YouTube video.",
      "filmcraft-zoom-clicks":
        "Turn recorded clicks into editable zoom keyframes on a video clip.",
      "zed-test-screenshot":
        "See the failed screenshot under the Playwright test that caught it, and drag to compare it.",
      "ghostty-tag-agent":
        "Ask @claude or @codex about a terminal error, then follow up to change the suggested command.",
      "soundcraft-select-alternates":
        "Select every other hit of each MIDI pitch to adjust its velocity.",
      "soundcraft-strum-chords":
        "Stagger MIDI chord notes from low to high or high to low in one edit.",
      "materialcraft-find-dead-ends":
        "Jump to branches that never reach a material output.",
      "materialcraft-trace-impact":
        "See the shortest path from a selected node to each output it affects.",
      "effectcraft-find-gaps":
        "Find gaps in the work area where no visual layer is active.",
      "effectcraft-find-busy-frames":
        "Jump to the parts of the work area where the most visual layers overlap.",
      "notecraft-show-backlinks":
        "Jump to paragraphs on other pages that link to the current page.",
      "notecraft-find-broken-links":
        "Find links to missing pages in the part of your notebook you’re searching.",
      "mailcraft-split-inbox":
        "Read personal messages separately from newsletters with Direct and Lists tabs in MailCraft’s sample inbox.",
      "mailcraft-check-audience":
        "Highlight recipients added since the previous reply alongside external and lookalike checks on Reply All.",
      "figcraft-explode-layers":
        "Tilt a frame in 3D and pull its layers apart to see what’s underneath.",
      "vectorcraft-compare-gaps":
        "Mark the one uneven gap in a row of selected shapes right on the canvas.",
      "vectorcraft-flag-fractional-edges":
        "Find shapes whose edges fall between pixels at your chosen export size.",
      "lightcraft-focus-peaking": "Highlight sharp edges to check focus.",
      "lightcraft-blink-compare":
        "Flip between two shots at the exact same pan and zoom so small focus and exposure shifts stand out.",
      "solidcraft-check-bed-fit":
        "Check whether a part fits your 3D printer in six different orientations.",
      "solidcraft-compare-blanks":
        "Compare how much material you’d remove from a rectangular block or a round bar.",
      "texturecraft-check-seams":
        "Find mismatched edges that could leave visible seams when a texture repeats.",
      "texturecraft-budget-maps":
        "Compare estimated graphics memory use for your textures at full and half resolution.",
      "photocraft-keep-the-warp":
        "Keep a 4 × 2, 2 × 4 or 4 × 4 warp when you use Replace Contents on a smart object.",
      "photocraft-turbo":
        "Speed up layered PSD import, layer compositing, PNG export and bicubic resizing.",
      "photocraft-check-fringes":
        "Find light or dark halos around a cutout and jump to each one in Select and Mask.",
      "photocraft-smooth-brush":
        "Make fast brush strokes rounder, less jagged.",
      "posthog-rotate-dashboards":
        "Choose which dashboards to cycle through on a shared screen and how often to switch.",
      "opendesign-comments":
        "Tag @Claude in a comment to get feedback without leaving your design.",
      "opendesign-check-tap-targets":
        "Find small buttons and links at the current preview size.",
      "presenton-comments": "Ask @Claude to refine a slide.",
      "presenton-flag-overflow": "Jump to slides with clipped text.",
      "pireel-import-captions":
        "Click Import SRT and pick your .srt file to add editable captions to the timeline.",
      "pireel-correct-all":
        "Replace repeated text within each caption without changing its timing.",
      "musescore-find-parallels":
        "Find parallel fifths and octaves where two parts play single notes starting together.",
      "musescore-check-page-turns":
        "Find page turns where a player has too little time to turn the page.",
      "kdenlive-cut-pauses":
        "Make a tighter copy of your timeline with the silent gaps removed.",
      "kdenlive-vertical-copy":
        "Turn a wide project into a 9:16 copy you can still adjust clip by clip.",
      "audacity-detect-plosives":
        "Label the pops and thumps in a voice recording so you can fix each one.",
      "audacity-tame-sibilance":
        "Soften harsh S and SH sounds in a voice recording.",

      "excalidraw-code-window":
        "Add syntax highlighting to code snippets in an Excalidraw sketch.",
      "super-productivity-focus3":
        "Star three tasks in Today to fold away the rest while keeping urgent tasks visible.",
      "squoosh-batch-compression":
        "Compare file sizes and save the JPEGs individually or together in a ZIP file.",
      "opencode-review": "Mark a file as reviewed and jump to the next diff.",
      "figcraft-classic-tools":
        "Dock tools across the top, with Layers on the left and Design on the right.",
      "photocraft-history-wipe":
        "Drag a divider to compare the canvas with a pinned history state.",
      "photocraft-clean-cutout":
        "Use Apple’s subject detection in Agent-Native Desktop on macOS 14 or later. Standalone PhotoCraft uses its own cutout.",
      "pdfcraft-compare-ocr":
        "Compare a scanned PDF’s text with a fresh OCR pass and apply only the corrections you choose.",
      "hyperframes-linked-narration":
        "Audition a new take and replace a caption and its audio together.",
      "appflowy-export-markdown":
        "Export pages or spaces to Markdown with headings, checklists, simple tables and code.",
      "excalidraw-paste-table":
        "Turn copied spreadsheet cells into an editable whiteboard table in one paste.",
      "univer-compare-sheets":
        "See exactly which values changed between two versions of a sheet.",
      "univer-formula-auditor":
        "Step through a formula and highlight its inputs and the cells that directly use its result.",
      "univer-match-names":
        "Pair 'Acme, Inc.' with 'ACME Incorporated' across two lists and leave ambiguous matches for review.",
      "univer-split-rows":
        "Turn a comma-separated guest list into one row per person with the event details copied down.",
      "univer-unpivot-columns":
        "Turn monthly columns into rows of dates and sales while keeping each customer’s name.",
      "excalidraw-tidy-diagram":
        "Turn a tangled flowchart into readable rows while keeping its arrows attached.",
      "excalidraw-slides":
        "Use the arrow keys to move between frames and Esc to return to your canvas.",
      "appflowy-assistant": "Ask about selected text on a page.",
      "excalidraw-agent-mentions":
        "Tag @Claude or @ChatGPT in a diagram comment to ask for missing steps.",
      "excalidraw-export-grid":
        "Keep the grid behind your drawing when exporting a PNG or SVG.",
      "excalidraw-highlight-words":
        "Mark just the deadline in yellow without breaking a paragraph into separate boxes.",
      "excalidraw-insert-equation":
        "Type a LaTeX fraction and get a sharp equation you can reopen and edit on the board.",
      "drawio-loose-connectors":
        "Find loose ends near shapes in a saved diagram from the menu bar.",
      "drawio-compare-revisions":
        "Review label and connection changes between two saved diagrams from the menu bar.",
      "rustyfiles-compare-folders":
        "Find missing and changed files in two folders from the menu bar.",
      "univer-agent-mentions":
        "Tag @Claude or @ChatGPT in a cell comment and reply in the same thread.",
      "appflowy-agent-mentions":
        "Ask @Claude or @ChatGPT about a note or selected text in a comment.",
      "excalidraw-select-branch":
        "Drag a flowchart branch together without moving shapes shared with another branch.",
      "gridcraft-compare-sheets":
        "Highlight changed, added and removed values across two sheets.",
      "gridcraft-unpivot-columns":
        "Turn monthly columns into rows on a new sheet and keep the original intact.",
      "hyperframes-copy-chapters":
        "Copy chapter titles and timestamps for your video description.",
      "memos-carry-unfinished":
        "Start a linked draft with only the unchecked tasks from a memo.",
      "memos-split-headings":
        "Review and create a linked memo for each Markdown heading.",
      "univer-highlight-duplicates":
        "Spot repeated values or rows and copy clean data to a new sheet.",
      "univer-quick-pivot":
        "Choose how to group sales by region and month, then put the totals on a new sheet.",
      "posthog-pin-baseline":
        "Pin the values of loaded number tiles and see what changes when you refresh the dashboard.",
      "univer-keep-latest":
        "Keep the newest row for each ID and save older rows for reference.",
      "design-check-tap-zones": "Highlight small or overlapping touch targets.",
      "design-stress-text": "Expand labels by 35% without changing the design.",
      "figcraft-simulate-colorblindness":
        "See how your design looks with four types of color blindness without changing its colors.",
      "openpencil-merge-shades":
        "Match similar fills and strokes across a set of icons using the most common shade in each group.",
      "openpencil-simulate-colorblindness":
        "Preview your design as people with different color vision may see it.",
      "openslide-print-handouts":
        "Put three slides beside ruled note space on each PDF page.",
      "pdfcraft-find-duplicates":
        "Spot repeated pages in a merged PDF and choose which copies to keep.",
      "photocraft-layer-names":
        "Replace a word in selected layer names without changing the artwork.",
      "openpencil-copy-all-text":
        "Copy text from a frame or several layers into a document for editing or translation.",
      "pdfcraft-find-blanks":
        "Review likely blank pages in a double-sided scan and delete only the pages you select.",
      "figcraft-original-tabs": "Open each design file in its own tab.",
      "figcraft-agent-mentions": "Tag Claude or Codex in a design comment.",
      "chrome-devtools-responsive-bar":
        "Find elements that push a local page past the edge of the viewport.",
      "figcraft-compare-gaps": "Spot the one uneven gap in a row of cards.",
      "figcraft-export-presets":
        "Add 1x, 2x and 3x PNG exports to a layer or frame together.",
      "figcraft-merge-shades":
        "Merge similar fill colors across a selection while keeping intentional differences.",
      "figcraft-stress-test-text":
        "Stretch labels by 35% to see which buttons break when the design gets translated.",
      "figcraft-swatch-pinning":
        "Pin favorite color swatches in the color picker and reuse them across files.",
      "openpencil-agent-mentions":
        "Tag @Claude or @ChatGPT to edit text or layout in a design comment.",
      "openpencil-remap-fonts":
        "Change a typeface and choose replacements for missing font weights.",
      "openpencil-spacing-guides":
        "Measure the space between shapes in pixels before moving anything.",
      "openpencil-stress-test-text":
        "Preview longer, accented labels on a copy of your frame to catch clipped text before translation.",
      "openslide-agent-mentions":
        "Tag @Claude or @ChatGPT in a slide comment for suggestions about the selected text or region.",
      "openslide-loop-slides":
        "Choose which slide the loop starts on and how long each slide stays on screen.",
      "openslide-skip-slides":
        "Give the short version of a talk without deleting the technical slides from your deck.",
      "openslide-speaker-notes":
        "Set a time limit for each slide and see which ones run long in rehearsal.",
      "pdfcraft-agent-mentions":
        "Ask @Claude or @ChatGPT about a clause in a PDF comment.",
      "storybook-story-jump":
        "Pick any story from the top bar to open it in your local Storybook.",
      "storybook-viewport-bar":
        "Check whether a story fits on mobile, tablet and full-width screens.",
      "comfyui-compare-workflows":
        "Open Workflow to compare seeds, steps, samplers and links with another JSON file.",
      "comfyui-trace-inputs":
        "Right-click a node to select everything that feeds it. Press Esc to clear.",
      "openpencil-export-sets":
        "Export each selected layer as an SVG and three PNG sizes in one ZIP.",
      "clips-copy-chapters":
        "Preview and copy edited chapters as YouTube timestamps.",
      "clips-loop-selection":
        "Replay a selected transcript passage until you press Escape.",
      "opendaw-strip-silence":
        "Cut the dead air between vocal takes while keeping every phrase on the beat.",
      "photocraft-separate-texture":
        "Split a photo layer into texture and tone so you can retouch each separately.",
      "super-productivity-freshstart":
        "Reschedule overdue tasks together without moving their deadlines.",
      "photocraft-darkroom":
        "Give your photo more room with a dark workspace and floating panels.",
      "photocraft-agent-mentions":
        "Ask @Claude or @Codex about a layer and get a reply in its comment thread.",
      "brave-ask-my-tabs":
        "Put the tabs you choose into one question, and check the sources and wording before you share it.",
      "compositor-compare-edits":
        "Drag a divider across two saved projects or images from the menu bar.",
      "helio-arpeggio-patterns":
        "Try five arpeggio patterns on selected chords.",
      "helio-custom-scale":
        "Add a blues scale you can edit. Use this if you haven’t added custom scales yet.",
      "opendaw-select-alternates":
        "Select every second, third or fourth note to edit them together.",
      "squoosh-choose-background":
        "Put a transparent logo on the exact brand color before exporting a JPEG.",
      "squoosh-crop-freely":
        "Drag a crop around the part you want to keep and compare both encoders on that exact image.",
      "squoosh-limit-size":
        "Adjust JPEG, WebP or AVIF quality automatically to fit a file size limit.",
      "squoosh-presets":
        "Pick a recipe for web images, avatars or social posts, then fine-tune the quality.",
      "zen-agent-split-view":
        "Open Agent-Native beside the current page in Zen’s sidebar.",
      "zen-ask-my-tabs":
        "Choose tabs to ask about and review what you’ll share with your assistant.",
      "zen-link-scrolling":
        "Scroll two versions of a document together in split view.",
      "zen-snooze-tabs":
        "Send a research tab away until tomorrow morning and have it reopen in its workspace.",
      "zen-tab-cleanup":
        "Close duplicate and idle tabs in one pass and restore them later.",
      "zen-website-redesign":
        "Save a type size and contrast setting for one site.",
      "immich-selection-focus":
        "Dim unselected thumbnails while you choose photos.",
      "immich-thumbnail-privacy":
        "Reveal each photo on hover or keyboard focus.",
      "syncthing-sync-help":
        "Review a report that omits folder names, paths and device IDs.",
      "super-productivity-quick-capture":
        "Type a task, date, #project and duration in one line. Press Enter to save.",
      "syncthing-test-ignores":
        "Paste relative paths in Ignore Patterns to see the first matching rule before saving.",
      "immich-compare-details":
        "Zoom and pan two photos together to compare the same spot side by side.",
      "immich-rank-sharpness":
        "See which near-duplicate has the clearest detail before choosing what to keep.",
      "dbeaver-copy-mermaid":
        "Paste an editable database relationship diagram straight into a README.",
      "ghostty-toggle-tabs":
        "Press Command+B to jump back to your previous Ghostty tab, and again to return.",
      "zed-compare-syntax":
        "See the one expression that changed inside a file full of formatting edits.",
      "zed-open-workspace":
        "Open a VS Code workspace file and watch every local project folder appear together in Zed.",
      "rscode-pr-map":
        "See every changed file as a treemap tile grouped by folder and zoom straight into its diff.",
      "rscode-peel-stack":
        "Read a stack of commits or branches as one diff, then peel out any layer by itself.",
      "code-server-vertical-tabs":
        "Search open files by editor group in a vertical sidebar.",
      "mail-priority-inbox": "Show important conversations first.",
      "calendar-conflict-preview":
        "See which events overlap and try up to two other times before saving.",
      "mail-split-pane":
        "Keep your inbox on the left and read the selected conversation on the right.",
      inbox: "See which chats need an answer, a plan review or an approval.",
      "calendar-focus-blocks":
        "Choose how long you need to focus and find open times on your calendar.",
      "mail-compose-dock": "Write a draft while browsing your inbox.",
      "mail-unanswered-questions": "Spot questions your draft hasn’t answered.",
      "calendar-meeting-briefs": "Prepare a private brief from an event.",
      "dbeaver-assistant": "Ask about selected SQL without running it.",
      "last-project":
        "Press ⌘N to start a chat in your current or last project. If no project is available, choose one.",
      "codeedit-review-changes":
        "Step through code changes from the menu bar and mark what you’ve checked.",
      "ghostty-assistant-handoff":
        "Press Cmd+Shift+A to copy the path to a file of terminal history or Cmd+Option+A for just the current screen.",
      "ghostty-fix-this-error":
        "Select an error and press ⇧⌘I to ask Agent-Native how to fix it.",
      "ghostty-natural-language-terminal":
        "Press ⌘I to describe what you want and ask Agent-Native for a shell command.",
      "lapce-review-changes":
        "Step through code changes from the menu bar and mark what you’ve checked.",
      "openclaw-prompt-preflight":
        "Review warnings about risky commands in your prompt before you send it.",
      "openclaw-session-brief-export":
        "Copy excerpts from your first request and latest messages into an editable handoff.",
      "opencode-diff-bookmarks":
        "Pin diff hunks to revisit and track reviewed files across your workspace.",
      "zed-agent-tasks":
        "Save selected code with its file name and line number, so you can ask an assistant about it.",
      "code-server-ask-selection":
        "Copy selected code and its file name for chat.",
      "code-server-modern-workbench":
        "Move the toolbar above the sidebar and press Cmd+K to ask an agent about selected code.",
      "dbeaver-query-studio":
        "See more SQL and results with a smaller toolbar and compact, striped rows.",
      "zed-cursor-mode":
        "Use Cursor light and dark themes with familiar VS Code and Cursor shortcuts.",
      "code-server-route-comments":
        "Turn a // @Claude or // @ChatGPT review note into a targeted edit you can inspect before applying.",
      "immich-library-shortcuts":
        "Press Alt + Shift + 1, 2 or 3 to open Photos, Albums or Favorites.",
      "zen-smart-history":
        "Search your history for one site within a date range, from the keyboard.",
      "chrome-devtools-quick-ports":
        "Fill in the localhost address for Vite, Next.js, Astro or Storybook in one click. It doesn’t scan your ports.",
    },
    modImages: {
      figcraft: {
        before: "Floating toolbar below the selected layer",
        after: "The same layer selected with the toolbar docked at the top",
      },
      pdfcraft: {
        before: "The original invoice number is kept",
        after: "The corrected total is selected for replacement",
      },
      hyperframes: {
        before: "A new take ready to compare with the original caption",
        after: "The updated caption and recording with Undo available",
      },
    },
    freeAlternative: "Free, open-source alternative to {{product}}",
    installCount_one: "{{formatted}} install",
    installCount_other: "{{formatted}} installs",
    modInstallOptions: "Use the terminal or your agent",
    skillInstall: "Install via skill",
    installSkill: "Install the skill first",
    terminalInstall: "Install via terminal",
    excalidrawIntro:
      "Sketch a flowchart on a shared whiteboard. Add Tidy diagram to line up connected shapes, or paste cells from a spreadsheet as an editable table.",
    otherAlternatives: "Other alternatives to {{product}}",
    sourceChecked: "checked {{date}}",
    openpencilIntro:
      "Open a .fig file and edit its layers locally. Customize OpenPencil in Agent-Native with mods that remap fonts or show the spacing between layers.",
    figcraftIntro:
      "Build a clickable prototype from your screens. Customize FigCraft in Agent-Native with mods that flag small tap targets or test how longer labels fit.",
    photocraftIntro:
      "Edit photos with layers and masks. Customize PhotoCraft in Agent-Native with a draggable divider that compares your edits with an earlier version.",
    modDetail: {
      // i18n-copy-ignore: Japanese, Korean and Chinese already say "About"; the other locales change here too
      about: "About {{app}}",
      more: "More mods for {{app}}",
      alternativeInfo:
        "{{app}} is an open-source alternative to {{product}}. Download it for free and customize it with Agent-Native.",
      appInfo: "Download {{app}} for free and customize it with Agent-Native.",
      unavailable: "{{name}} isn’t available to install right now.",
      spedUp: "Recording sped up.",
      get: "Get this mod",
      forApp: "for {{app}}",
      selectMod: "In the {{app}} listing, choose {{name}} under Mods.",
      before: "Before",
      after: "After",
      figcraft:
        "In FigCraft, choose View → Panels → Classic UI. Select a layer on the left, then adjust its fill on the right. Switch back from the same menu without moving anything on the canvas. If you still see the compact toolbar, widen the editor.",
      pdfcraft:
        "In OCR Verify, compare the embedded text with a fresh scan. Keep the original invoice number, select the corrected total and apply the changes together.",
      hyperframes:
        "Select a caption in Narration, edit the line and choose a recording. Listen to both takes and check that the new one fits before the next cue. Apply the change to update the text and audio together.",
      host: "A mod for {{app}}",
    },
    community: {
      all: "All",
      official: "Official",
      community: "Community",
      originLabel: "Origin",
      shelf: "Community mods",
      appsShelf: "Community apps",
      byCreator: "By {{creator}}",
      revision: "Revision {{revision}}",
      basicPassedDetail: "Basic checks passed",
      basicFailed: "Basic checks failed",
      basicPending: "Basic checks pending",
      basicNotRun: "Basic checks not run",
      aiPassed: "AI found no obvious security issues in the code.",
      aiFailed: "Agent-Native AI scan found problems",
      aiPending: "Agent-Native AI scan pending",
      securityChecks: "Security checks",
      loadingChanges: "Loading changes…",
      changesError: "Couldn’t load the changes.",
      viewChanges: "View code changes",
      howChecksBody:
        "Checks can miss harmful code. A mod can use the same files, accounts and tools as its app. Removing it cannot undo actions it already took.",
      t3Access:
        "This mod can access your chats, files and agent tools in T3 Code.",
      accessTitle: "What can this code do?",
      accessDescription:
        "Community code can change any part of the app. It could read your files, run commands or send data over the internet.",
      hostWarning:
        "Only install if you trust {{creator}}. This code hasn’t been independently reviewed.",
      hostWarningAccess: "This mod can use {{access}} in {{app}}.",
      loading: "Loading community mods…",
      appsLoading: "Loading community apps…",
      loadError:
        "Community mods aren’t loading right now. Official mods still work.",
      loadErrorTitle: "Community mods aren’t loading",
      empty: "No community mods are listed right now.",
      appsLoadErrorTitle: "Community apps aren’t loading",
      appsLoadError:
        "Community apps aren’t loading right now. Official apps still work.",
      appsEmpty: "No community apps are listed right now.",
      retry: "Try again",
      share: "Copy link",
      copied: "Link copied",
      copyFailed: "Copy the link from your address bar.",
      inspect: "Inspect in the terminal",
      homepage: "Creator homepage",
      source: "View source on GitHub",
    },
    report: {
      button: "Report",
      title: "Report this mod",
      appTitle: "Report this app",
      body: "Tell us what happened with {{name}}.",
      reasonLabel: "What’s wrong?",
      reasonPlaceholder: "Describe the problem with this revision.",
      reasonHint: "Leave out passwords and private details.",
      send: "Send report",
      sending: "Sending…",
      cancel: "Cancel",
      done: "Done",
      sentTitle: "Thanks for reporting",
      sentBody:
        "We’ll review this revision. Reporting doesn’t change your installed copy; remove the mod in Agent-Native if you don’t want to keep it.",
      appSentBody:
        "We’ll look into this report. Your installed copy stays on your computer until you remove it.",
      error:
        "We couldn’t send the report. Your text is still here; try again in a moment.",
      limit:
        "Too many reports right now. Your text is still here; try again later.",
    },
    storeName: "Apps & Mods",
    discover: "Discover",
    openInApp: "Open in app",
    openInAgentNative: "Open in Agent-Native",
    seeAllMods: "See all mods",
    trademarkNotice:
      "All trademarks belong to their respective owners. Listings do not imply affiliation or endorsement.",
    seeAll: "See all",
    featured: "Featured apps",
    creative: "Creative tools",
    communication: "Communication",
    data: "Data and diagrams",
    media: "Audio and video",
    popularMods: "Popular mods",
    searchMods: "Search mods",
    viewDetails: "View",
    linuxOnly: "Linux only",
    overview: "Overview",
    sort: "Sort by",
    category: "Category",
    stars: "GitHub stars",
    name: "Name",
    productivity: "Productivity",
    documents: "Documents and notes",
    utilities: "Browsers and utilities",
    develop: "Developer tools",
    modsShelf: "Free mods",
    title: "Apps that adapt to every person.",
    tagline:
      "Free apps, including open-source apps you can make your own. Tell your AI agent what to change, or install mods from the community. Works with your Claude or ChatGPT plan.",
    demo: "Install two FigCraft mods, then ask Claude for a tool that edits text without moving the artwork.",
    appsPageTitle: "Free Apps, Most of Them Open Source",
    browseAll: "Browse all apps",
    mods: "Free mods",
    framework:
      "Build with the Agent-Native framework so people and agents can use the same tools, work on the same data, and customize the app together.",
    download: "Download for macOS",
    apps: "Apps",
    reviewHeading: "{{app}} review",
    reviews: "Reviews",
    intro:
      "Search for the app you use now to find free alternatives. Most are open source, and many let you add features with mods.",
    search: "Search apps",
    results: "Results",
    more: "More apps",
    clear: "Clear search",
    make: "Build an app with the framework",
    templates: "Start with a working template",
    begin: "Get started",
    all: "All apps",
    get: "Download Agent-Native",
    source: "View source",
    builtWith: "Built with Agent-Native",
    explore: "More to explore",
    open: "Open {{app}}",
    desktop: "Desktop preview",
    web: "Web app",
    project: "Source project",
    view: "View app",
    sidebarMod: "Pin your chats and spot replies at a glance.",
    pickerMod: "Point to a page element to show your agent what to change.",
    cornersMod: "Give buttons and fields sharper corners.",
    scrollMod: "Make scrollbars easier to grab.",
    craftTagline: "Open source {{product}} alternative",
    summaries: {
      hex: "Turn speech into text offline with Hex.",
      anarlog: "Record meetings and take notes.",
      yogurt: "Record calls and turn them into meeting notes on your computer.",
      meetily: "Turn a meeting recording into a transcript and summary.",
      handy: "Dictate into any app with speech recognition on your computer.",
      openwhispr: "Dictate text or transcribe a recording locally.",
      opendesign: "Pin feedback to individual parts of a prototype.",
      pireel: "Trim clips, add captions and export an MP4.",
      presenton: "Draft slides by hand or with an AI model you choose.",

      kdenlive: "Edit video on a multitrack timeline.",
      audacity: "Clean up and cut podcasts, interviews and voice-overs.",
      "chrome-devtools": "Inspect local web pages in Chromium.",
      codeedit: "Edit projects in a native Swift editor.",
      compositor: "Make posters and edit photos in layers.",
      helio: "Write melodies and chords on one shared note grid.",
      immich: "Organize photos and videos locally.",
      lapce: "Edit code in a fast editor written in Rust.",
      rscode:
        "Visual Studio Code, rebuilt in Rust, with your VS Code settings, shortcuts and extensions.",
      musescore: "Write sheet music, hear it back and print every part.",
      opendaw: "Make beats and songs with built-in instruments.",
      drawio: "Draw flowcharts and network diagrams offline.",
      rustyfiles: "A fast file manager written in Rust.",
      storybook: "Preview and adjust components in your local Storybook.",
      appflowy: "Plan projects with notes and databases.",
      dbeaver: "Browse tables, run SQL and move data between databases.",
      posthog: "Explore dashboards from your PostHog project.",
      plannotator: "Annotate plans and review changes.",
      hyperframes: "Turn web pages into videos you can update and reuse.",
      clips: "Record your screen and share a walkthrough.",
      design: "Turn a prompt into a working HTML prototype.",
      mail: "Read and reply from your existing Gmail inbox.",
      calendar: "Sync with your existing Google Calendar.",
      "super-productivity":
        "Plan tasks and track time offline, with no account.",
      readest: "Read ebooks, highlight passages and take notes.",
      marimo: "Explore data in a reactive Python notebook.",
      drawdb: "Design database tables and generate SQL.",
      figcraft: "Design interfaces and interactive prototypes.",
      photocraft: "Edit photos, masks and layered PSD files.",
      vectorcraft: "Draw logos and icons or trace photos into shapes.",
      filmcraft: "Cut video, mix sound and add captions.",
      lightcraft: "Compare shots, pick favorites and edit light and color.",
      pdfcraft: "Combine PDFs and rearrange or remove pages.",
      effectcraft: "Animate titles and layer visual effects.",
      designcraft: "Lay out books, magazines and reports.",
      wordcraft: "Write reports and edit Word documents.",
      soundcraft: "Mix voices and music into a finished show.",
      deckcraft: "Edit PowerPoint slides and rehearse a talk.",
      cadcraft: "Draw 2D plans and add precise dimensions to DXF files.",
      gridcraft: "Build budgets and chart sales in a spreadsheet.",
      texturecraft: "Paint textures directly onto 3D models.",
      materialcraft: "Build repeating textures for 3D models with blocks.",
      solidcraft: "Design parts for 3D printing from measured sketches.",
      notecraft: "Take notes and sketch. Your pages stay inside the app.",
      mailcraft:
        "Try sample mail, or import saved .eml and .mbox files. On a Mac, Get builds the Mac edition.",
      artcraft: "Create images and video with AI.",
      anicraft: "Animate 2D vector artwork.",
      fontcraft: "Browse, compare and organize fonts.",
      loopcraft: "Sequence beats and arrange songs.",
      stencilcraft: "Design stencils and prepare cuts.",
      opencode: "Write and edit code with your choice of AI model.",
      t3: "Claude Code and Codex in one app.",
      excalidraw: "Sketch diagrams on a whiteboard with a hand-drawn look.",
      mermaid: "Turn text into flowcharts and sequence diagrams.",
      squoosh: "Compress images and compare quality side by side.",
      jsoncrack: "Explore JSON as an interactive graph.",
      "actual-budget": "Plan a monthly budget that stays on your computer.",
      stackedit: "Write Markdown with a live preview.",
      svgedit: "Draw vector icons and edit SVG files.",
      jspaint: "Sketch and draw pixel art with classic Paint tools.",
      graphviz: "Turn DOT text into diagrams that update as you type.",
      memos: "Jot down notes and find them by tag.",
      "open-webui":
        "Chat with AI models on your own computer or from a provider you connect.",
      zen: "A Firefox-based browser with workspaces and split views.",
      syncthing: "Keep folders in step with your other devices, privately.",
      openslide: "Build and present a widescreen slide deck.",
      brave: "Block ads and trackers for faster, more private browsing.",
      univer: "Sort lists and calculate totals on your computer.",
      mailspring: "Read mail from several accounts in one fast inbox.",
      "code-server":
        "Edit local projects in the open-source version of VS Code.",
      zed: "A high-performance, open-source code editor.",
      ghostty: "A fast, GPU-accelerated terminal with a native interface.",
      openclaw: "An open-source AI assistant on your own computer.",
      markmap: "Turn Markdown outlines into interactive mind maps.",
      worldmonitor: "Track global news and events on one live map.",
      openpencil: "Open Figma files and edit a local copy.",
      sculta: "Model 3D parts and export GLB, STL or STEP.",
      comfyui: "Save and reuse the steps behind an AI image.",
      pixelorama: "Draw pixel art and animate sprites one frame at a time.",
      opencut: "Edit video on a timeline, with files kept on your device.",
    },
  },
  siteContent: {
    articlesMetaTitle: "Practical Guides to Working with AI Agents",
    articlesPage: "Page {{page}}",
    recipeWhen: "When",
    howOften: "How often",
    filterRole: "Role",
    filterAll: "All",
    filterEngineering: "Engineering",
    filterProduct: "Product",
    filterDesign: "Design",
    filterMarketing: "Marketing",
    filterRevops: "RevOps",
    filterSales: "Sales",
    filterFounders: "Founders",
    filterFinance: "Finance",
    filterEmpty: "No use cases match these filters.",
    filterClear: "Clear filters",
    browseArticles: "Or browse the {{articles}} for templates and how-tos.",
    articlesLink: "articles",
    whatYouUse: "What you use",
    usedFor: "For",
    whereItBreaks: "Where it breaks",
    updatedDate: "Updated {{date}}",
    publishedDate: "Published {{date}}",
    useCases: "Use cases",
    useCasesDescription: "Pages for recurring jobs, by app",
    useCasesTitle:
      "Recurring work, done with an Agent-Native app and your AI agent",
    useCasesIntro:
      "Pick the job you do again and again, or browse the {{articles}} for templates and how-tos.",
    articles: "Articles",
    articlesIntro:
      "Experiments with AI coding tools, and step-by-step help with the meetings, reports and decks you do every week.",
    articleCount_one: "{{count}} article",
    articleCount_other: "{{count}} articles",
    copyPage: "Copy page",
    enlargeImage: "Enlarge image",
    closeImage: "Close image",
    copyPrompt: "Copy prompt",
    promptHint: "Paste the prompt into the {{app}} prompt box.",
    copyLink: "Copy link",
    copied: "Copied",
    copyFailed: "Could not copy. Please try again.",
    breadcrumb: "Breadcrumb",
    readTime_one: "{{count}} min read",
    readTime_other: "{{count}} min read",
    partOf: "Part of:",
    moreArticles: "More {{category}} articles",
    genericMore: "More articles",
    showMore: "Show more articles",
    topics: {
      clips: "Screen recordings, meetings, and dictation your AI agent can use",
      design: "Interactive prototypes with your AI agent",
      slides: "On-brand presentations with your AI agent",
      plans: "Visual plans and recaps for your AI coding agent",
      analytics: "Plain-language questions, charts, and dashboards",
    },
  },
  agentChat: {
    setup: {
      providerStatusUnavailable: "Couldn't confirm AI is ready.",
    },
    common: { retry: "Retry" },
  },
  language: {
    label: "Language",
    system: "System",
    systemDescription: "Use your browser language",
    suggestionTitle: "Read this page in {{language}}?",
    suggestionDescription: "Your browser language is {{language}}.",
    suggestionSwitch: "Switch to {{language}}",
    suggestionKeepEnglish: "Keep English",
  },
  header: {
    docs: "Docs",
    templates: "Apps",
    download: "Download",
    skills: "Skills",
    searchAria: "Search docs",
    searchPlaceholder: "Search docs...",
    askAssistant: "Ask AI",
    toggleNavigation: "Toggle navigation menu",
    copyLogoSvg: "Copy Logo SVG",
    copyWordmark: "Copy Wordmark",
    brandAssets: "Brand Assets",
    tryNow: "Try Now",
  },
  footer: {
    download: "Download",
    pricing: "Pricing",
    brand: "Brand",
    privacy: "Privacy",
    terms: "Terms",
  },
  feedback: {
    gradeRule:
      "A grade needs 3 firsthand reports. We mark 3 to 9 as a small sample. With fewer than 3, we leave User feedback out of Overall.",
    fileRule:
      "We use files other people have published. When a format’s projects aren’t published anywhere, we make ten in the original app ourselves and say so.",
    smallSample: "small sample",
    noPublic: "No public reviews yet",
    onlyOne: "Only 1 public review so far",
    onlyTwo: "Only 2 public reviews so far",
    label: "Feedback",
    placeholder: "Tell us what would make these docs better.",
    evidence: "Read the reports",
    love: "Users love",
    miss: "Users miss",
    barPositive: "positive",
    barMixed: "mixed",
    barNegative: "negative",
    sourcesMethod: "Methodology and sources",
    title: "What people say about {{name}}",
    from: "From {{sources}}",
    countedOne: "One person’s report. A grade needs {{reportsNeeded}}.",
    countedMany:
      "{{count}} firsthand reports. A grade needs {{reportsNeeded}}.",
    reportsCount: "{{total}} reports",
    reportsCountOne: "{{total}} report",
    twoRecent: "We found two recent firsthand reports, too few for a grade.",
    mobileReports:
      "{{mobile}} of these {{total}} reports are about the iPhone and iPad app.",
    newerOnComputer:
      "The iPhone and iPad reports are the earlier ones. The newer ones are mostly about using it on a computer or the web.",
    macLaunch:
      "Both negative reports are from people whose Mac couldn’t open it (macOS Sequoia).",
    alternativeToSince2023: "Its AlternativeTo reports are from 2023 on.",
    ownVideo: "Counted from comments on our own video.",
    rustyFilesPlatforms:
      "Of 92 reports, 35 came from people on Windows and one from someone who used RustyFiles on both Windows and Mac. The other 56 didn’t say, so these reports tell you little about the Mac version.",
    trackerVerdicts:
      "Most of these reports come from the project’s own GitHub tracker, where people mostly go with problems. Crash and bug reports with no overall verdict aren’t counted.",
    trackerEarly:
      "Most of these reports come from the project’s own GitHub tracker, where people mostly go with problems. Crash and bug reports with no overall verdict aren’t counted. They’re about early versions, mostly 0.1 to 0.4, from November and December 2026.",
    noneFound: "We found no firsthand reports to grade.",
    designSearch:
      "We found no recent firsthand reports from people outside the Agent-Native team.",
    noReports: "No reports counted in this sample.",
    fewReports: "A grade needs {{reportsNeeded}} reports.",
  },
  demoVideo: {
    visualPlanningAria: "Agent-Native visual planning demo",
  },
  docBlocks: {
    blockLabel: "{{alias}} block",
    unknownBlockType: "unknown block type",
  },
  theme: {
    light: "light",
    dark: "dark",
    toggle: "Toggle theme",
    label: "Theme: {{theme}}",
  },
  docs: {
    app: "App",
    navigateAria: "Navigate docs",
    pages: "Pages",
    onThisPage: "On this page",
    copyMarkdown: "Copy doc as Markdown",
    copiedMarkdown: "Copied Markdown",
    copyMarkdownError: "Couldn't copy Markdown",
    previous: "Previous",
    next: "Next",
    draftLabel: "Draft",
    draftDescription:
      "This page is a work in progress. Content may be incomplete or subject to change before publication.",
    translationLabel: "Machine-translated",
    translationDescription:
      "This page was translated automatically and may not be fully accurate.",
    translationViewOriginal: "View the original in English",
  },
  common: {
    copied: "Copied",
    copyFailed: "Copy failed",
    copyCommand: "Copy command",
    copyCode: "Copy code",
    tryIt: "Try It",
    customizeIt: "Customize It",
    editOnline: "Edit Online",
    runLocally: "Run Locally",
    viewDocs: "View Docs",
    source: "Source",
    readDocs: "Read the docs",
    signIn: "Sign in",
    tryTemplateFree: "Try {{name}} free",
    designForFree: "Design for free",
    recordForFree: "Record for free",
    getStarted: "Get started",
    freeAndOpenSource: "100% free • open source",
    viewAllApps: "View all apps",
  },
  search: {
    dialogLabel: "Search",
    placeholder: "Search…",
    empty: "Search apps, mods, and docs",
    loading: "Searching docs…",
    toggleChatSidebar: "Toggle chat sidebar",
    loadError: "Search couldn't load. Try again.",
    retry: "Try again",
    noResults: 'No results found for "{{query}}"',
    browseAllDocs: "Browse all docs",
    navigate: "navigate",
    open: "open",
    close: "close",
  },
  agent: {
    emptyState: "Ask me anything about Agent-Native",
    suggestionGettingStarted: "How do I get started with Agent-Native?",
    suggestionActions: "How do actions work?",
    suggestionPolling: "Explain the polling sync model",
    suggestionDeploy: "How do I deploy to production?",
  },
  errors: {
    loadingLatest: "Loading the latest version...",
    notFoundTitle: "Page not found",
    notFoundBody:
      "The page you're looking for doesn't exist or has been moved.",
    goHome: "Go home",
    refresh: "Refresh page",
    readDocs: "Read the docs",
    genericTitle: "Something went wrong",
    genericBody: "An unexpected error occurred.",
    sendFeedback: "Send feedback",
    feedbackPlaceholder:
      "Describe what happened before this Docs error appeared.",
    openGitHubIssue: "Open GitHub issue",
  },
  home: {
    hero: {
      titleLine1: "The framework for",
      titleAccent: "agentic apps",
      body: "Don't pick between apps or agents. Agent-Native apps are both.",
      primaryCta: "Try an app",
      secondaryCta: "Read the docs",
    },
    code: {
      quickStartComment: "Create an app with one command",
      skillInstallComment:
        "Add agent-native planning to a coding agent you already use",
      frameworkComment:
        "One action powers the agent, UI, HTTP, MCP, A2A, and CLI.",
      frameworkDescription: "Say hello from the local app-agent loop.",
    },
    actionSurface: {
      eyebrow: "Deeply agentic, not AI-adjacent",
      title: "One action gives you the whole surface",
      body: "Define an operation once. Agent-Native turns it into the UI action, agent tool, HTTP endpoint, MCP/A2A surface, CLI command, scoped permission check, and audit trail.",
      buildAction: "Build an action",
      benefits: {
        oneActionDefinition: {
          title: "One action definition",
          body: "UI, agent, HTTP, MCP, A2A, and CLI all call the same operation.",
        },
        scopedByDefault: {
          title: "Scoped by default",
          body: "Auth, sharing, governance, and audit logs travel with the work.",
        },
        headedOrHeadless: {
          title: "Apps, automations, and agents",
          body: "Run the same operation from chat, UI, scheduled jobs, queues, external agents, or scripts.",
        },
        contextRichInput: {
          title: "Context-rich input",
          body: "Chat, voice, skills, instructions, and UI state stay in the loop.",
        },
        openAgentProtocols: {
          title: "Open agent protocols",
          body: "A2A, MCP, MCP apps, and external agents are framework-level primitives.",
        },
        observableByDesign: {
          title: "Observable by design",
          body: "Traces, evals, feedback, and audit history make agent work inspectable.",
        },
      },
    },
    modules: {
      pageEyebrow: "Modular framework",
      title: "Built-in modules for agentic apps",
      body: "Human-verified pieces for the production parts agents should not invent from scratch. Use them as-is, inspect the source, or replace the module when your app needs something different.",
      pageBody:
        "Agent-Native ships human-verified pieces for the production work agents should not improvise from scratch. Use them as-is, inspect the source, or replace the module when your product needs something different.",
      viewAll: "View all modules",
      browseApps: "Browse apps built from modules",
      items: {
        autoStateSyncing: {
          title: "Auto state syncing",
          body: "Agent changes update the UI, and the UI state stays visible to the agent without another bridge.",
        },
        actions: {
          title: "Actions",
          body: "Define work once and use it from the UI, agent, HTTP, MCP, A2A, and CLI.",
        },
        sqlStateOrm: {
          title: "PostgreSQL state and ORM",
          body: "Durable app data, application state, migrations, and PostgreSQL/PGlite schemas.",
        },
        dbAdmin: {
          title: "DB admin",
          body: "Agent-readable schemas, query surfaces, migrations, and admin tools without a custom back office.",
        },
        authGovernance: {
          title: "Auth and governance",
          body: "Login, organizations, multi-tenancy, permissions, approvals, and policy hooks.",
        },
        sharing: {
          title: "Sharing",
          body: "Share links, scoped access, public/private resources, comments, and review surfaces.",
        },
        realtimeCollaboration: {
          title: "Realtime collaboration",
          body: "Multi-user editing, live presence, optimistic UI, and server-backed reconciliation.",
        },
        agentInteroperability: {
          title: "Agent interoperability",
          body: "A2A, MCP, MCP apps, external agents, harness agents, and cross-app handoffs.",
        },
        automationsQueues: {
          title: "Automations and queues",
          body: "Event-triggered work, scheduled tasks, background runs, and reliable mutations.",
        },
        agentUiSurface: {
          title: "Agent UI surface",
          body: "Chat, skills, instructions, generative UI, voice input, and agent-visible context.",
        },
        observability: {
          title: "Observability",
          body: "Tracing, evals, feedback, experiments, and proof that agents did what they claimed.",
        },
        workspaces: {
          title: "Workspaces",
          body: "Composable agentic apps that discover each other and coordinate over A2A.",
        },
        sourceOwnership: {
          title: "Source ownership",
          body: "Docs and source live where agents can inspect, own, eject, patch, or replace them.",
        },
        auditLogs: {
          title: "Audit logs",
          body: "A durable record of human and agent changes, scoped to the resources users can access.",
        },
      },
    },
    framework: {
      title: "The framework for agent-native apps",
      body1:
        "Agent-Native is an open-source framework for building agentic applications: start with chat, define shared actions, then add UI, jobs, and collaboration around the same state.",
      body2:
        "Use local PGlite or hosted PostgreSQL, your hosting provider, model stack, and app code.",
      cta: "Read the framework guide",
      primitives: {
        actions: {
          title: "Actions",
          description:
            "Define work once. Use it from agent, UI, API, MCP, and A2A.",
        },
        sharedState: {
          title: "Shared state",
          description:
            "PostgreSQL/PGlite-backed app state keeps humans, agents, and sessions in sync.",
        },
        agentRuntime: {
          title: "Agent runtime",
          description:
            "The app-agent loop, tools, skills, memory, jobs, and observability ship together.",
        },
        postgresSpecific: {
          title: "PostgreSQL-specific",
          description:
            "Use the framework’s PostgreSQL schema helpers with local PGlite or hosted Postgres on any Nitro-compatible host.",
        },
      },
    },
    templates: {
      title: "Try an Agent-Native app",
      eyebrow: "Start from a working app and let the agent evolve it.",
      cta: "Browse apps",
    },
    skills: {
      title: "Skill-backed apps",
      body: "Add app-backed skills like visual planning and PR recaps to Claude Code, Codex, Cursor, Pi, OpenCode, or VS Code with one command.",
      planBody:
        "Reviewable plans with diagrams, wireframes, file maps, and comments before code changes.",
      recapBody:
        "A visual summary of a PR or diff so reviewers see the shape before the raw lines.",
      cta: "Browse the Skills Guide",
    },
    connected: {
      title: "Agents and apps share the same core",
      body: "The agent and the app are equal citizens of the same system. Every action works both ways: click it or ask for it.",
      tabs: {
        agentSees: {
          title: "The agent sees everything",
          description:
            "It can read and update any UI, any data, any state in the application.",
        },
        uiTalks: {
          title: "The UI talks to the agent",
          description:
            "Buttons, forms, and workflows push structured content to the agent, giving you guided flows that all go through the agent — including skills, rules, and instructions.",
        },
        agentUpdates: {
          title: "The agent updates its own code",
          description:
            "It can modify the app itself to change features and functionality. Your tools get better over time.",
        },
        everything: {
          title: "Everything works both ways",
          description:
            "Every action available in the UI is also available to the agent. You can click to do something, or ask the agent to do it.",
        },
      },
    },
    comparison: {
      titleLine1: "Don't pick between apps or agents.",
      titleAccent: "Agent-Native apps are both",
      columns: {
        saas: "SaaS Tools",
        agents: "Raw AI Agents",
        internal: "Internal Tools",
        native: "Agent-Native App",
      },
      rows: {
        ui: "UI",
        ai: "AI",
        customization: "Customization",
        ownership: "Ownership",
      },
      cells: {
        polishedButRigid: "Polished but rigid",
        none: "None",
        mixedQuality: "Mixed quality",
        fullUi: "Full UI, customize & go",
        boltedOn: "Bolted on",
        powerful: "Powerful",
        shallowlyConnected: "Shallowly connected",
        agentFirst: "Agent-first, integrated",
        cant: "Can't",
        instructionsAndSkills: "Instructions and skills",
        fullHighMaintenance: "Full, but high maintenance",
        agentModifies: "Agent modifies the app",
        rented: "Rented",
        somewhatYours: "Somewhat yours",
        youOwnCode: "You own the code",
      },
    },
    quickStart: {
      title: "Start with a Command",
      body: "One command creates a chat-first local app backed by actions, durable threads, and PGlite. Use `--headless` only for automation-first workflows with no browser UI yet.",
    },
    finalCta: {
      title: "Software built for the agentic era",
      body: "Start with a command or a durable action, run it through the app-agent loop, then grow it into UI, jobs, and collaboration without rewriting the operation. Open source. Cloneable SaaS. Yours.",
      primaryCta: "Try an app",
      secondaryCta: "Read the docs",
      githubCta: "View on GitHub",
    },
    batteries: {
      titleLine1: "Batteries included,",
      titleLine2: "battle tested",
      body: "Instead of starting from a blank prompt and a pile of improvised code, Agent-Native gives agents the battle-tested parts and best practices they need to build real software.",
      browseToolkits: "Browse toolkits",
    },
    featureCloud: {
      notifications: "Notifications",
      recurringJobs: "Recurring jobs",
      actions: "Actions",
      agentTeams: "Agent teams",
      monorepos: "Monorepos",
      permissions: "Permissions",
      rbac: "RBAC",
      organizations: "Organizations",
      workspaceSecrets: "Workspace secrets",
      docsSearch: "Docs search",
      sourceSearch: "Source search",
      contextAwareness: "Context awareness",
      observability: "Observability",
      realtimeSync: "Realtime sync",
      sqlState: "SQL state",
      multiTenancy: "Multi-tenancy",
      dataLoaders: "Data loaders",
      liveQueries: "Live queries",
      agentInstructions: "Agent instructions",
      providerGrants: "Provider grants",
      comments: "Comments",
      reviewLinks: "Review links",
      privacyControls: "Privacy controls",
      skills: "Skills",
      security: "Security",
      auditLogs: "Audit logs",
      workspaces: "Workspaces",
      voiceInput: "Voice input",
      mcpApps: "MCP apps",
      generativeUi: "Generative UI",
      toolCalls: "Tool calls",
      agentSidebar: "Agent sidebar",
      sharedActions: "Shared actions",
      uiSurfaces: "UI surfaces",
      i18n: "i18n",
      mcpAuth: "MCP Auth",
      battleTestedComponents: "Built-in building blocks",
      mcpA2a: "MCP + A2A",
      externalAgents: "External agents",
      a2aHandoffs: "A2A handoffs",
      humanHandoff: "Human handoff",
      agentContext: "Agent context",
      durableResume: "Durable resume",
      extensions: "Extensions",
      sharingPrivacy: "Sharing & privacy",
      realTimeCollaboration: "Real-time collaboration",
      sso: "SSO",
      oauth: "OAuth",
      mcpServers: "MCP servers",
      scopedAccess: "Scoped access",
      dbAdapters: "DB adapters",
      auth: "Auth",
      approvals: "Approvals",
      automations: "Automations",
      governance: "Governance",
      jobs: "Jobs",
      agUi: "AG-UI",
      dispatch: "Dispatch",
      backgroundRuns: "Background runs",
      rateLimits: "Rate limits",
      queues: "Queues",
      cronSchedules: "Cron schedules",
      analytics: "Analytics",
      experiments: "Experiments",
      feedbackLoops: "Feedback loops",
      fileUploads: "File uploads",
      evals: "Evals",
      templates: "Apps",
      providerApis: "Provider APIs",
      agentWebSurfaces: "Agent web surfaces",
      templateSkills: "App skills",
      oneClickForks: "One-click app creation",
      localFileMode: "Local file mode",
      memory: "Memory",
      webhooks: "Webhooks",
      http: "HTTP",
      selfEditingCode: "Self-editing code",
      cli: "CLI",
      crossAppSso: "Cross-app SSO",
      schemaMigrations: "Schema migrations",
      hostedDeploys: "Hosted deploys",
      environmentSetup: "Environment setup",
      oauthCallbacks: "OAuth callbacks",
      exports: "Exports",
      dashboards: "Dashboards",
    },
  },
  homepage: {
    apps: {
      title: "Apps built with Agent-Native",
      compare: "Compare with Next.js, Remix and Astro",
    },
    hero: {
      title: "The framework for apps that adapt to every user",
      bodyLine1: "People can make any part of your app their own with mods.",
      bodyLine2: "Bring your own LLM. Deploy anywhere.",
      tryAnApp: "Try an app",
    },
    install: {
      copyCommand: "Copy install command",
    },
    mods: {
      title: "Personalize anything with mods",
      body: "Share your app’s code, and people can change how it looks, rearrange it, and add features you never thought of. They describe what they want to an AI agent, or add a mod someone else made. Mods can change any of the code, so no part is off limits.",
      link: "How to make a mod",
      original: "The original calendar app",
      versions: {
        family: "Calendar for a family",
        freelancer: "Calendar for a freelancer",
        day: "Calendar for one day at a time",
      },
    },
    actions: {
      title: "One Action powers every surface",
      bodyLine1: "Define a capability once with defineAction().",
      bodyLine2:
        "Your agent, UI, HTTP clients, and integrations all call the same code.",
      diagramAlt:
        "One Action powers UI, MCP, Agent Chat, A2A, HTTP API, and CLI",
    },
    builtIn: {
      title: "Everything your agent needs",
      body: "UI, context, data, permissions, and infrastructure, already wired together.",
      pillars: {
        screens: {
          title: "Full app UI",
          body: "Give users familiar screens for browsing, editing, and reviewing work.",
        },
        agentChat: {
          title: "Embedded agent chat",
          body: "Let users delegate work, ask questions, and review results in the same UI.",
        },
        sharedState: {
          title: "Shared application state",
          body: "The agent knows what users are viewing, selecting, and editing.",
        },
        sharedSql: {
          title: "Shared PostgreSQL data",
          body: "Users and agents read and update the same source of truth.",
        },
        skillsMemory: {
          title: "Skills and memory",
          body: "Give agents reusable expertise and persistent context.",
        },
        automations: {
          title: "Automations",
          body: "Run agent work automatically on schedules or events.",
        },
        agentTeams: {
          title: "Agent teams",
          body: "Delegate work to specialist agents in the same workspace or across connected agents.",
        },
        auth: {
          title: "Authentication and organizations",
          body: "Sign-in, user accounts, and organization membership are built in.",
        },
        sharing: {
          title: "Sharing and permissions",
          body: "Control who can view, comment, edit, or manage what people share.",
        },
      },
    },
    stack: {
      title: "Bring your own stack",
      body: "Agent-Native is open-source TypeScript. Choose your model, PostgreSQL database, and host, then keep the application code in your repository.",
      integrations: "See all integrations",
    },
    showcase: {
      scrollLeft: "Scroll apps left",
      scrollRight: "Scroll apps right",
    },
    bottomCta: {
      title: "Build your first app",
      body: "The agent and UI share the same capabilities. Bring your own LLM and deploy anywhere.",
    },
    footer: {
      tagline: "Apps that adapt to every person.",
      framework: "Framework",
      resources: "Resources",
      community: "Community",
      company: "Company",
      overview: "Overview",
      docs: "Docs",
      download: "Download",
      apps: "Apps",
      privacyPolicy: "Privacy Policy",
      saasTerms: "SaaS Terms",
      // i18n-copy-ignore: English-only capitalization fix; translations unchanged
      legalResources: "Legal Resources",
    },
  },
  gettingStarted: {
    tabs: {
      label: "Choose how to build",
      local: "Build locally",
      localDescription: "Use the CLI to build on your machine.",
      cloud: "Build in the cloud",
      cloudDescription: "Build in the browser with Builder.io.",
    },
    cloud: {
      intro:
        "Build the same apps without installing anything. You describe what you want; the agent writes and runs the code in a workspace Builder hosts for you.",
      stepOneTitle: "Create a Builder account",
      stepOneBody:
        "Use your Builder account to build in the browser. Free to start, and no API keys to bring.",
      stepTwoTitle: "Prompt away",
      stepTwoBody:
        "Describe what you want to build in plain language and the agent will create it for you.",
      stepThreeTitle: "Deploy",
      stepThreeBody:
        "When you're ready, deploy your agent and its UI with one click in Builder.",
    },
  },
  templatesPage: {
    launchApps: {
      mail: {
        name: "Mail",
        description: "Read and reply from your existing Gmail inbox.",
      },
      calendar: {
        name: "Calendar",
        description: "Sync with your existing Google Calendar.",
      },
      content: {
        name: "Docs",
        description: "Sync pages from your Notion workspace.",
      },
      "team-chat": {
        name: "Team Chat",
        description: "Connect your team’s Slack workspace.",
      },
      design: {
        name: "Design",
        description: "Turn an idea into an interactive prototype.",
      },
      clips: {
        name: "Clips",
        description: "Record your screen and share the walkthrough.",
      },
    },
    title: "Open-source agentic apps you own",
    eyebrow: "Start from a working app and let the agent evolve it.",
    body: "You can customize everything.",
    firstPartyTitle: "Built by Agent-Native",
    downloadDesktopApp: "Download the desktop app",
    legacyApps: "Legacy apps",
    community:
      "Want a blank app instead? Start from scratch with the framework guide.",
    createYourOwn: "Start from scratch",
    communityTitle: "Community apps",
    communityDescription:
      "Discover apps maintained by their authors. Try a hosted version when one is available, or inspect the source and customize it yourself.",
    submitCommunityTemplate: "Submit an app",
    communityEmpty:
      "Community listings are open. Publish a focused Agent-Native app and submit it for the catalog.",
    publishGuide: "Read the publishing guide",
    communityTrust:
      "Community apps are third-party code. Review the source, license, dependencies, and install scripts before running them.",
    copyCommunityInstallCommand: "Copy install command",
    viewRepository: "View repository",
    tryCommunityDemo: "Try demo",
    customizeDescription: "Use this app as a starting point.",
    customizeOnline: "Online",
    customizeOnlineBadge: "Join waitlist",
    customizeLocally: "Local",
    newerAppNote:
      "The desktop app opens a newer version of {{name}} that is separate from this template.",
    communityNew: "New",
    communityComingSoon: "Coming soon",
    communityGithubStars: "{{count}} GitHub stars",
    tryCommunityApp: "Try app",
    viewCommunitySource: "View source",
    communityEyebrow: "Community app",
    communityScreenshots: "Screenshots",
    previousScreenshot: "Previous screenshot",
    nextScreenshot: "Next screenshot",
    communityNoScreenshots: "Screenshots will appear here after review.",
    communityScreenshotAlt: "{{name}} screenshot {{index}}",
    communityNoHostedVersion:
      "A hosted version is coming soon. Use the source link to follow development.",
    communitySubmissionTitle: "Share a community app",
    communitySubmissionDescription:
      "Tell us where to find your app and what it does. We will review the details before publishing the listing.",
    communitySubmissionName: "App name",
    communitySubmissionNamePlaceholder: "Customer Support Hub",
    communitySubmissionUrl: "App URL",
    communitySubmissionUrlPlaceholder: "example.com",
    communitySubmissionDescriptionLabel: "Description",
    communitySubmissionDescriptionPlaceholder:
      "What does the app do, and who is it for?",
    communitySubmissionRepository: "GitHub repository (optional)",
    communitySubmissionRepositoryPlaceholder: "github.com/owner/repository",
    communitySubmissionScreenshots: "Screenshots (optional)",
    communitySubmissionScreenshotsPlaceholder: "Drop up to 5 images here",
    communitySubmissionScreenshotDropHint:
      "PNG, JPG, or WebP. 1.5 MB max each.",
    communitySubmissionScreenshotSlot: "Screenshot {{index}}",
    communitySubmissionScreenshotsAdd: "Add screenshots",
    communitySubmissionScreenshotsCount: "{{count}} / 5 selected",
    communitySubmissionScreenshotRemove: "Remove screenshot {{index}}",
    communitySubmissionSubmit: "Submit app",
    communitySubmissionReady:
      "Thanks. We will review your app before publishing it.",
    communitySubmissionNameError: "Enter an app name.",
    communitySubmissionDescriptionError: "Add a short description.",
    communitySubmissionUrlError: "Enter a valid app link, such as example.com.",
    communitySubmissionRepositoryError: "Enter a GitHub repository link.",
    communitySubmissionScreenshotsError:
      "Use PNG, JPG, or WebP images up to 1.5 MB each, with up to 5 images.",
    communitySubmissionSubmitError:
      "Couldn’t submit right now. Check the highlighted fields and try again.",
    communitySubmissionSubmitting: "Submitting…",
  },
  buildFromScratch: {
    title: "Build from scratch",
    description: "Use the framework guide or build online with Builder.io.",
    readDocs: "Read the docs",
    buildOnline: "Build online",
    popoverTitle: "Build in the browser",
    popoverBody:
      "Rapidly generate agent-native apps in the cloud with Builder.io.",
    waitlistBody:
      "Rapidly generate agent-native apps in the cloud. Join the waitlist for early access.",
    emailLabel: "Email",
    emailPlaceholder: "you@company.com",
    joinWaitlist: "Join waitlist",
    joining: "Joining…",
    joined:
      "You're on the waitlist. We'll email you when build-online access opens.",
    invalidEmail: "Enter a valid email address.",
    submitError: "Couldn't join the waitlist. Please try again.",
    waitlistUnavailable:
      "Waitlist signups aren't available in this environment yet. Please try the hosted docs site instead.",
    launchBuilder: "Launch Builder",
    newAppPrompt: "Create a new Agent-Native app.",
    customizeTemplatePrompt:
      "Customize the Agent-Native {{template}} template for my workflow.",
  },
  templateCard: {
    pasteIntoTerminal: "Paste into your terminal.",
    newToCli: "New to the CLI?",
    screenshotAlt: "{{name}} app screenshot",
  },
  templateDetail: {
    allTemplates: "All Apps",
    notFoundMetaTitle: "App Not Found — Agent-Native",
    notFoundTitle: "App not found",
    notFoundBody: "Browse the app catalog to find an available app.",
    badge: "Agent-Native {{name}}",
    title: "Open-Source {{name}} app",
  },
  templates: {
    clips: {
      replaces: "Screen clips for humans and agents",
      description:
        "Records your screen, meetings, and voice notes so agents can understand what happened and take action.",
    },
    plan: {
      replaces: "Visual plan mode for Codex, Claude Code, and coding agents",
      description:
        "Install visual planning as an app-backed skill. Your coding agent can open structured plans with diagrams, wireframes, prototypes, annotations, comments, and shareable review links.",
    },
    design: {
      replaces: "Agent-Native Design studio",
      description:
        "Turns prompts into interactive designs that follow your design system and improve with agent feedback.",
    },
    content: {
      replaces: "Agent-Native Notion/Obsidian",
      description:
        "Lets an agent work in your documents to draft in your voice, create interactive content, and publish to your site.",
    },
    slides: {
      replaces: "Agent-Native Google Slides",
      description:
        "Creates on-brand presentations from prompts or existing slides, which an agent can build, edit, and refine.",
    },
    analytics: {
      replaces: "Open-source alternative to Amplitude and FullStory",
      description:
        "Connects your data so an agent can answer questions in plain language and turn results into charts and dashboards.",
    },
    mail: {
      replaces: "Replaces or augments Superhuman, Gmail",
      description:
        "A keyboard-first inbox where an agent prioritizes mail, drafts replies, summarizes threads, and follows up.",
    },
    forms: {
      replaces: "Replaces or augments Typeform, Google Forms",
      description:
        "Agent-Native form builder. Generate forms from a prompt, edit fields visually or conversationally, and send submissions to Slack, Discord, Google Sheets, or webhooks.",
    },
    assets: {
      replaces:
        "Replaces or augments DAMs, brand asset libraries, and AI media generators",
      description:
        "Gives agents shared brand guidelines, images and videos to create and choose on-brand media across apps.",
    },
    calendar: {
      replaces: "Replaces or augments Google Calendar, Calendly",
      description:
        "Brings your Google Calendars together so an agent can find time, schedule or move events, and manage bookings.",
    },
    dispatch: {
      replaces: "Mission control for your agent-native apps",
      description:
        "Centralized messaging and management for every agent in your stack. Talk to your agents from Slack, Telegram, or the web; route jobs, hold memory, approve actions, and delegate across apps over A2A.",
    },
    chat: {
      replaces: "A minimal ChatGPT-style app for your own agent",
      description:
        "Chat-first app scaffold with durable threads, a standard sidebar, actions, auth, live sync, and a clean path to add screens or plug in your own agent backend.",
    },
  },
  templateLanding: {
    faq: {
      eyebrow: "FAQs",
      title: "Get answers to common questions",
    },
    assets: {
      faq: {
        question1: "What is Agent-Native Assets?",
        answer1:
          "Agent-Native Assets is a free and open-source brand asset library with AI image and video generation. Organize existing media, supply brand references, and work with an AI agent to generate, edit, and reuse assets across projects.",
        question2: "How does Assets use my brand guidelines?",
        answer2:
          "Add your logo, reference images, colors, and style notes to a brand kit. Reusable templates provide instructions for specific types of content. Your AI agent uses that context to guide generation, and you can review and refine the results before saving them.",
        question3: "Can I upload and organize existing images and videos?",
        answer3:
          "Yes. Upload existing media or import an asset from a URL, then organize it in libraries and folders alongside generated work. You can browse and search the library, reuse assets as references, or export them for another project.",
        question4: "Can my AI agent use Assets from another app?",
        answer4:
          "Yes. Connect a supported agent through Assets' MCP integration to search, generate, and select media from chat. Agent-Native apps can also request assets or embed a picker. The available experience depends on the host app and its connection to Assets.",
        question5: "Can Assets use my actual logo in generated images?",
        answer5:
          "Yes. Set a canonical logo in your brand kit and enable logo compositing for the generation. Assets places the original logo onto the image after generation, so the image model does not redraw it. Review its placement and the surrounding image before use.",
      },
      s001: "Assets app screenshot",
      imageCredits: "Image credits",
      heroEyebrow: "Assets",
      heroTitle: "Generate on-brand images in a conversation",
      heroDescription:
        "Describe what you need, give your agent a brand kit or reference, and compare generated variations right alongside the conversation.",
      heroCta: "Generate an image",
      useCasesHeading: "What can you do with Assets?",
      useCasesBody:
        "Create campaign images, adapt visuals for new projects, or give your team and AI agents a shared brand library.",
      useCase1Title: "Create campaign visuals",
      useCase1Body:
        "Ask your AI agent for blog images, social graphics, or launch visuals using your brand references. Compare options and refine the one you choose.",
      useCase2Title: "Adapt images for new projects",
      useCase2Body:
        "Give your AI agent an existing image and describe the changes you need, such as a different background or space for a headline.",
      useCase3Title: "Share brand assets across your work",
      useCase3Body:
        "Keep logos, product images, and brand references together so teammates and connected AI agents can find media for presentations, websites, and other projects.",
      keyFeaturesEyebrow: "Key features",
      keyFeaturesHeading: "Everything you need to generate, refine, and reuse",
      feature1Title: "Brand asset libraries",
      feature1Body:
        "Organize uploaded and generated media in libraries and folders. Add logos, reference images, and style notes for your AI agent to use.",
      feature2Title: "AI image and video generation",
      feature2Body:
        "Describe the media you need and choose your brand references. Generate image options or short videos, then review the results before saving.",
      feature3Title: "Image editing",
      feature3Body:
        "Ask your AI agent to edit or restyle an image. Use the existing asset as a reference and refine it through feedback.",
      feature4Title: "Reusable templates",
      feature4Body:
        "Save generation instructions for recurring work, such as blog covers or social graphics. Associate templates with a brand kit to reuse its references.",
      feature5Title: "Original logo placement",
      feature5Body:
        "Set your brand kit's logo and add it to generated images. Logo compositing places the original file instead of generating a new version.",
      feature6Title: "Agent access",
      feature6Body:
        "Connect your AI agent to search the library, generate media, and choose assets from chat. Supported apps can also embed an asset picker.",
      finalCtaHeading: "Create your next brand asset",
      finalCtaBody:
        "Choose your references and tell your AI agent what you need.",
      finalCtaButton: "Generate an image",
    },
    chat: {
      faq: {
        question1: "What is Agent-Native Chat?",
        answer1:
          "Agent-Native Chat is a free and open-source AI chat app starter for developers. It includes saved threads, an agent chat interface, authentication, shared actions, and live sync. You add the domain-specific data and behavior for your application.",
        question2: "Is Chat a finished AI assistant?",
        answer2:
          "Chat provides a working conversation interface and the framework underneath it. It includes an example action, but business workflows and provider integrations are yours to implement and configure.",
        question3: "Can I add screens beyond the chat interface?",
        answer3:
          "Yes. Add routes and components for lists, queues, editors, or other views your workflow needs. Connect them to the same actions and application data the agent uses.",
        question4: "Does Chat include connections to my business tools?",
        answer4:
          "The minimal template does not include domain-specific provider integrations. Add the connections and access rules your app needs. If an existing Agent-Native app already matches your workflow, its template may be a more suitable starting point.",
        question5: "Can I customize and deploy my own version?",
        answer5:
          "Yes. Create a copy with the CLI, add your actions, data, and interface, then deploy your application. Configure authentication and provider access for your environment, and test the workflows you add before sharing it with users.",
      },
      s001: "Chat app screenshot",
      heroEyebrow: "Chat",
      heroTitle: "Build your own AI chat app",
      heroDescription:
        "A free and open-source chat starter with durable threads, authentication, shared actions, and an agent you can extend with your own tools and screens.",
      heroCta: "Build your chat",
      heroSecondaryCta: "Open Chat",
      useCasesHeading: "Turn conversations into working assistants",
      useCasesBody:
        "Add the actions, data, and screens that let your agent answer questions and move work forward.",
      useCase1Title: "Answer questions with your team’s context",
      useCase1Body:
        "Connect the sources your app needs through actions, then let the agent bring notes, files, and project details into one reply.",
      useCase2Title: "Give your agent tools to act",
      useCase2Body:
        "Prototype a workflow in chat, call the actions you define, and refine how the agent handles each step.",
      useCase3Title: "Make results usable",
      useCase3Body:
        "Open agent work in a queue, table, or editor so people can inspect and continue from the same shared data.",
      keyFeaturesEyebrow: "Key features",
      keyFeaturesHeading: "A starting point for your agent and its interface",
      feature1Title: "Durable conversations",
      feature1Body:
        "Create, reopen, rename, pin, and archive threads from the included history sidebar.",
      feature2Title: "Full-page agent chat",
      feature2Body:
        "Start with the chat surface and runtime, ready for your own instructions, tools, and workflows.",
      feature3Title: "Connect your own services",
      feature3Body:
        "Add provider actions and connection flows for tools like Granola, Linear, Drive, or Notion; the starter leaves those integrations to your app.",
      feature4Title: "Shared actions",
      feature4Body:
        "Keep agent tools and interface operations on the same action surface.",
      feature5Title: "Live workspace state",
      feature5Body:
        "Keep current navigation and selected work synchronized for the user and agent.",
      feature6Title: "Custom screens",
      feature6Body:
        "Add focused views when a conversation needs a queue, editor, or other domain interface.",
      finalCtaHeading: "Build your first agent workflow",
      finalCtaBody:
        "Create your copy and add the first action your users need.",
      finalCtaButton: "Build your chat",
    },
    analytics: {
      faq: {
        question1: "What is Agent-Native Analytics?",
        answer1:
          "Agent-Native Analytics is a free and open-source AI analytics tool. Ask an AI agent questions about connected data, inspect queries, and build reusable dashboards. It also includes session replay, error tracking, and uptime monitoring.",
        question2: "Do I need to know SQL to use Analytics?",
        answer2:
          "You can ask questions in plain language and have your AI agent write the queries. For BigQuery, you can also build charts by selecting tables, metrics, and filters in the Explorer. SQL remains available to inspect, and someone familiar with your data may need to help connect sources and define metrics.",
        question3: "Which data sources can I connect?",
        answer3:
          "Supported sources include BigQuery, Google Analytics 4, Amplitude, Mixpanel, PostHog, HubSpot, and Stripe. Each source needs the appropriate credentials or a shared workspace connection granted to Analytics. Available answers depend on the data and permissions you connect.",
        question4: "Can I use our own metric definitions?",
        answer4:
          "Yes. Use the data dictionary to document definitions, table and column names, query examples, and exceptions such as excluding internal accounts. Your AI agent can use those definitions when writing queries. Review the SQL and results when checking a business metric.",
        question5: "Can I share dashboards and schedule reports?",
        answer5:
          "Yes. Share dashboards with teammates or your organization using viewer, editor, or admin access. You can also schedule email reports with current dashboard results, or configure alerts for conditions you want to track.",
      },
      heroEyebrow: "Analytics",
      heroTitle: "Ask a question. Get the chart, query, and context.",
      heroDescription:
        "Bring warehouse, product, and revenue data together. The agent checks your metric definitions, writes the SQL, and turns the answer into a reusable dashboard.",
      heroCta: "Explore your data",
      useCasesHeading: "Follow the signal from metric to session",
      useCasesBody:
        "Keep the reasoning beside each result, then carry a chart into a dashboard or a session investigation.",
      useCase1Title: "Explain a change in activation",
      useCase1Body:
        "Compare cohorts and channels in a conversation. The agent uses your documented metric definitions, writes the query, and shows the evidence behind the change.",
      useCase2Title: "Build a living revenue review",
      useCase2Body:
        "Ask the agent to combine billing, CRM, or warehouse metrics into a dashboard. Filters and panels persist for your next review.",
      useCase3Title: "Trace a metric to a real session",
      useCase3Body:
        "Move from a spike or error to the session behind it. Inspect console and network activity, then share temporary diagnostic context with the agent.",
      keyFeaturesEyebrow: "Key features",
      keyFeaturesHeading:
        "Everything you need to query, visualize, and explore",
      feature1Title: "Ask across connected data",
      feature1Body:
        "Ask a question across warehouse, product, and revenue sources. The agent turns the answer into a chart and supports follow-up breakdowns.",
      feature2Title: "Dashboards the agent can edit",
      feature2Body:
        "Have the agent add or reshape panels, filters, and breakdowns. Changes stay in a reusable dashboard your team can share.",
      feature3Title: "Visible SQL and metric context",
      feature3Body:
        "Inspect the query behind a result and the metric definition used to write it. Refine the SQL when you need more control.",
      feature4Title: "One workspace for data sources",
      feature4Body:
        "Connect BigQuery, GA4, product analytics, HubSpot, and Stripe, then explore their permitted data from the same app.",
      feature5Title: "Definitions the agent follows",
      feature5Body:
        "Document metric rules, joins, examples, and known gotchas. Analytics gives that context to the agent when it writes queries.",
      feature6Title: "Session replay with diagnostics",
      feature6Body:
        "Jump from an error to a recording with console and network events in view. Share a temporary diagnostic link for agent-assisted investigation.",
      finalCtaHeading: "Start with a question about your data",
      finalCtaBody:
        "Connect a source and ask your AI agent for the first chart.",
      finalCtaButton: "Explore your data",
      s001: "Analytics app screenshot",
      s002: "Data connectors",
      s003: "Chart types",
      s004: "Query explorer",
      s005: "Natural language",
      s006: "All Apps",
      s007Primary: "Open-Source Alternative",
      s007Secondary: "to Amplitude & FullStory",
      s008: "Connect any data source, prompt for any chart, build reusable dashboards — the AI agent writes the SQL.",
      s009: "Try It",
      s010: "What you can do",
      s011: "Everything you need to replace your analytics stack.",
      s012: "Natural Language Queries",
      s013: "Ask in plain English. The agent writes the SQL and builds the chart.",
      s014: "Reusable Dashboards",
      s015: "Persistent dashboards with date controls, subviews, and resizable panels.",
      s016: "Direct BigQuery access with history, row counts, and shareable URLs.",
      s017: "Self-Improving",
      s018: "The agent modifies the app itself. Need a new chart type? Just ask.",
      s019: "Connect everything",
      s020: "Multiple built-in connectors for popular services. The agent writes new ones on demand.",
      s021: "CRM & Revenue",
      s022: "Engineering",
      s023: "GitHub, Jira, Sentry — PRs, tickets, sprints, and error tracking.",
      s024: "Infrastructure",
      s025: "Communication",
      s026: "Content & SEO",
      s027: "Community",
      s028: "Living data dictionary",
      s029: "Metric definitions with query templates, join patterns, known gotchas, and update frequency. Synced from Notion with community-driven validation.",
      s030: "Query templates and example outputs for every metric",
      s031: "Trust scoring and validation with reviewer approvals",
      s032: "AI-powered metric suggestions and discovery",
      s033: "Data lag, dependencies, and valid date ranges documented",
      s034: "Weekly Active Users",
      s035: "Daily",
      s036: "~2 hours",
      s037: "Excludes internal @company emails",
      s038: "Validated ✓",
      s039: "How it compares",
      s040: "Dashboard UI",
      s041: "Yes, rigid",
      s042: "No",
      s043: "Yes, fully customizable",
      s044: "Limited",
      s045: "Yes, ephemeral",
      s046: "Yes, persistent charts",
      s047: "Built-in SDKs",
      s048: "Manual upload",
      s049: "Multiple sources + custom",
      s050: "Data dictionary",
      s051: "Basic",
      s052: "Full metrics with context",
      s053: "Customization",
      s054: "Config only",
      s055: "Prompt only",
      s056: "Full source code",
      s057: "Pricing",
      s058: "Per-seat, per-event",
      s059: "Subscription",
      s060: "Free & open source",
      s061: "Get started in minutes",
      s062: "Start from the app, connect your data, and start building dashboards.",
      s063: "Read the docs",
      s064: "View all apps",
    },
    calendar: {
      faq: {
        question1: "What is Agent-Native Calendar?",
        answer1:
          "The Agent-Native Calendar template is free and open source. It is an AI scheduling assistant that connects to Google Calendar. Use an AI agent to manage events and find meeting times, or share booking links so people can schedule with you.",
        question2: "Which calendars can I connect?",
        answer2:
          "Connect multiple Google accounts to view their events together. New and updated events are written to the selected account's primary calendar. You can also display read-only ICS or webcal feeds; these are not two-way Outlook or Apple Calendar integrations. Shared Google calendars are view-only.",
        question3: "What can the AI agent do with my calendar?",
        answer3:
          "Your AI agent can check your schedule, find available meeting times, and create or reschedule events. When you ask it to find a time, it checks your availability rules and existing events, plus named attendees' free/busy information when accessible. You choose a suggested time before it books the meeting.",
        question4: "Do people need an account to book a meeting with me?",
        answer4:
          "No. Anyone with your public booking link can choose an available time and answer your booking questions without signing in. After booking, they receive a private link to reschedule or cancel the meeting.",
        question5: "Can a booking link check availability for multiple hosts?",
        answer5:
          "Yes. Add required co-hosts, and Calendar checks their free/busy information before offering a time. To also respect each co-host's configured working hours, you and that co-host must add each other's calendars as overlays. Without that mutual sharing, Calendar checks their free/busy information only.",
      },
      s001: "Calendar app screenshot",
      heroEyebrow: "Calendar",
      heroTitle: "Find time, book meetings, and adapt your day with an agent",
      heroDescription:
        "Calendar brings your Google calendars and availability rules together so the agent can find shared openings, prepare bookings, and help update events.",
      heroCta: "Start scheduling",
      useCasesHeading: "Let the agent handle the scheduling details",
      useCasesBody:
        "Check real availability across calendars, then review a clear proposal before a meeting is created or moved.",
      useCase1Title: "Turn a booking link into a prepared meeting",
      useCase1Body:
        "Offer only times that respect working hours, notice, and buffers. Collect the details you need, then add the video link when the guest books.",
      useCase2Title: "Find a slot everyone can make",
      useCase2Body:
        "Ask the agent to compare attendee free/busy time and calendar overlays. It returns the shared opening and the calendars it checked.",
      useCase3Title: "Reschedule without losing the thread",
      useCase3Body:
        "Ask for a later time and let the agent check guests, preserve meeting details, and prepare the updated invite for your review.",
      keyFeaturesEyebrow: "Key features",
      keyFeaturesHeading:
        "Everything you need to schedule, book, and reschedule",
      feature1Title: "Natural-language scheduling",
      feature1Body:
        "Ask the agent to check availability, propose a time, and create or move an event with its guests and meeting details.",
      feature2Title: "Availability across accounts",
      feature2Body:
        "View connected Google calendars together and include read-only feeds as schedule context.",
      feature3Title: "Booking pages with intake",
      feature3Body:
        "Create links for different meeting types, set duration and booking questions, and let guests choose an available slot.",
      feature4Title: "Rules that shape every slot",
      feature4Body:
        "Set working hours, buffers, notice, time zone, and booking horizon so suggested and public times fit your schedule.",
      feature5Title: "Real multi-host checks",
      feature5Body:
        "Add required co-hosts and check their free/busy availability before offering a time. Calendar also respects shared working-hour overlays when configured.",
      feature6Title: "Agent-managed meeting follow-through",
      feature6Body:
        "Keep Google Meet or Zoom details attached as the agent prepares event changes and updated invitations.",
      finalCtaHeading: "Put your next meeting on the calendar",
      finalCtaBody: "Find a time with your AI agent, or send a booking link.",
      finalCtaButton: "Start scheduling",
      s002: "Calendar views",
      s003: "Agent actions",
      s004: "Booking link types",
      s005: "All Apps",
      s006Primary: "The open-source alternative to",
      s006Secondary: "Google Calendar & Calendly",
      s007: "Multi-account Google Calendar sync, configurable availability, and customizable Calendly-style booking links — with an AI agent that schedules on your behalf.",
      s008: "Try It",
      s009: "Signing in only uses basic Google identity, but connecting Calendar sync asks for calendar access. Some Workspace admins may require approval for the hosted demo. Run locally to use your own Google OAuth client.",
      s010: "What you can do",
      s011: "Everything you need to replace your calendar and scheduling stack.",
      s012: "Multiple Calendar Views",
      s013: "Month, week, and day views with drag-and-drop event management.",
      s014: "Natural Language Scheduling",
      s015: "Tell the agent to find a slot, create an event, or reschedule — it handles the rest.",
      s016: "Customizable Booking Links",
      s017: "Create multiple Calendly-style booking pages with different durations and availability. Visitors pick a slot that works.",
      s018: "Self-Improving",
      s019: "The agent modifies the app itself. Need a new view or booking flow? Just ask.",
      s020: "Connect multiple Google accounts via OAuth 2.0. Pull events from all your calendars and create events that sync back to Google.",
      s021: "Multi-account OAuth 2.0 with automatic token refresh",
      s022: "Pull-based sync — no webhooks needed",
      s023: "Create, update, and delete events on Google",
      s024: "Create customizable booking links where anyone can book time with you. Configurable availability settings per booking type.",
      s025: "Date picker + time slot selection",
      s026: "Respects your availability and existing events",
      s027: "Visitor info capture + confirmation",
      s028: "Agent-powered scheduling",
      s029: "The agent runs scripts to sync calendars, create events, check availability, and manage bookings. All through natural language.",
      s030: '"Sync my Google Calendar for this month"',
      s031: '"Find a 30-minute slot next Tuesday for a team meeting"',
      s032: '"Create a recurring standup at 9am every weekday"',
      s033: '"Show me my availability for next week"',
      s034: "How it compares",
      s035: "Calendar UI",
      s036: "Full, rigid",
      s037: "Minimal",
      s038: "Full, fully customizable",
      s039: "AI scheduling",
      s040: "Natural language, full control",
      s041: "Booking page",
      s042: "Appointment slots",
      s043: "Yes, limited branding",
      s044: "Fully customizable, own domain",
      s045: "Customization",
      s046: "Settings only",
      s047: "Branding only",
      s048: "Full source code",
      s049: "Pricing",
      s050: "Free / Workspace",
      s051: "$10+/mo per seat",
      s052: "Free & open source",
      s053: "Get started in minutes",
      s054: "Start from the app, connect Google Calendar, and start scheduling with AI.",
      s055: "Read the docs",
      s056: "View all apps",
      s057: "Hosted demo note",
      s058: "Two-way sync",
    },
    clips: {
      s001: "Clips app screenshot",
      heroEyebrow: "Clips",
      heroTitle: "Screen recordings your AI agent can see and hear",
      heroDescription:
        "Clips is a free and open-source screen recorder for sharing bugs, feedback, and walkthroughs with AI agents.",
      heroCta: "Record a clip",
      useCasesHeading: "What can you do with Clips?",
      useCasesBody:
        "Start with a clip you recorded or one someone shared with you. Give your AI agent the context and tell it what you need.",
      useCase1Title: "Act on recorded feedback",
      useCase1Body:
        "Give your AI agent recorded feedback to turn into a plan or help implement the requested changes.",
      useCase2Title: "Investigate a reported bug",
      useCase2Body:
        "Share a bug recording with your AI agent to investigate what went wrong and work out the next steps.",
      useCase3Title: "Create from a recorded brief",
      useCase3Body:
        "Use a recorded brief to guide your AI agent in creating a presentation, design, content, or app change.",
      keyFeaturesEyebrow: "Key features",
      keyFeaturesHeading:
        "Everything you need to record, transcribe, and share",
      feature1Title: "Agent-readable recordings",
      feature1Body:
        "Share a clip's transcript and timestamped images with your AI agent through one agent-readable link.",
      feature2Title: "Automatic transcripts",
      feature2Body:
        "Get transcripts of recordings, meetings, and dictations. Click any transcript line to replay that moment.",
      feature3Title: "Browser debug logs",
      feature3Body:
        "Capture console errors and failed requests alongside your recording with the Clips Chrome extension.",
      feature4Title: "Built-in AI agent",
      feature4Body:
        "Ask the built-in AI agent about one clip or your whole library, and have it edit transcripts in chat.",
      feature5Title: "Searchable recording library",
      feature5Body:
        "Find clips by searching their transcripts. Organize your recordings with folders, tags, and team spaces.",
      feature6Title: "Push-to-talk dictation",
      feature6Body:
        "Hold Fn in the desktop app to dictate into other apps. Revisit transcripts and cleaned-up text in your history.",
      teammatesLine:
        "Your teammates can watch the same recording in the player.",
      teammatesLinkLabel: "Read the agent-sharing guide",
      finalCtaHeading: "Put your next clip to work",
      finalCtaBody:
        "Record an explanation or bring a shared clip to your AI agent.",
      finalCtaButton: "Record a clip",
      s002: "Screen Record",
      s003: "Browser Debug Logs",
      s004: "Dictate",
      s005: "Can See + Hear",
      s006: "All Apps",
      s007Primary: "Screen recordings your",
      s007Secondary: "AI can see and hear.",
      s008: "Capture browser debug logs, get transcripts, and use built-in dictation. 100% free, open-source, and customizable.",
      s009: "Try it",
      s063: "Get a personalized recommendation",
      s064: "Paste this prompt into Claude, ChatGPT, or Cursor to see how Clips could impact your workflow.",
      s010: "What you can do",
      s011: "Record, transcribe, and debug — one app, one library, without the subscription stack.",
      s012: "One-Click Screen Recording",
      s013: "Auto Transcripts",
      s014: "Every screen recording, meeting, and dictation gets a full transcript. Agents can use that as the audio layer, and viewers can click any line to jump to that moment.",
      s015: "Push-to-Talk Dictation",
      s016: "Searchable Video Library",
      s017: "Screen recordings, meeting transcripts, and dictations all indexed together. Search across your whole library by what was said, not just by title.",
      s018: "Full-text search across every transcript",
      s019: "Folders, tags, and team workspaces",
      s020: "Timestamped comments and reactions",
      s021: "Branded Player Page",
      s022: "Self-host the player. Customize the brand, the call-to-action, and the analytics — it's your code.",
      s023: "Custom domain and theming",
      s024: "View counts, watch-through rate, drop-off",
      s025: "Embeddable on any site",
      s026: "Agent-powered video workflows",
      s027: "Ask the agent anything about your library, or paste a shared Clips link into another agent — it can read transcripts, inspect timestamped frames, read the captured console errors and failed requests behind a bug, and draft written follow-ups from your recordings.",
      s028: '"Pull action items from today\'s standup"',
      s029: '"Find the dictation where I described the launch plan"',
      s030: '"Draft a follow-up email from this meeting"',
      s031: '"Read the console errors in this bug clip and propose a fix"',
      s032: "How it compares",
      s033: "Screen recording",
      s034: "Yes",
      s035: "No",
      s036: "Browser debug capture (console + network)",
      s037: "Calendar-synced meeting notes",
      s038: "Push-to-talk dictation",
      s039: "AI summaries & action items",
      s040: "Limited",
      s041: "Full agent: chapters, actions, Q&A",
      s042: "Agent edits transcripts & code",
      s043: "Pasteable agent media links",
      s044: "Transcript only",
      s045: "Log + screenshot bundle",
      s046: "Notes only",
      s047: "Text only",
      s048: "Transcript + timestamped frames",
      s049: "Data ownership",
      s050: "Vendor's storage",
      s051: "Vendor's cloud",
      s052: "You own your data and even the app code itself.",
      s053: "Pricing",
      s054: "$15-30/mo per user",
      s055: "Free + paid tiers",
      s056: "$18-25/mo per user",
      s057: "$12-15/mo per user",
      s058: "Free & open source",
      s059: "Need to see more first?",
      s060: "Choose what to capture, then start recording in Clips.",
      s062: "View all apps",
      faq: {
        question1: "What is Agent-Native Clips?",
        answer1:
          "Agent-Native Clips is a free and open-source screen recorder for sharing bugs, feedback, and walkthroughs with AI agents. It gives your AI agent a transcript and timestamped images from a recording, while people can watch the same clip.",
        question2: "Can I share recordings with Claude, ChatGPT, or Cursor?",
        answer2:
          "Clips provides an agent-readable link with a transcript and timestamped images. Your agent needs to be able to open the linked content and read images to use both. Some chat modes can read the transcript but need you to upload an image separately.",
        question3: "Do I need the Chrome extension to record my screen?",
        answer3:
          "No. You can record in the Clips web app. Use the Chrome extension when you also want console messages and network diagnostics from the tab you're demonstrating.",
        question4: "Can AI agents watch my screen recordings?",
        answer4:
          "With Clips, compatible AI agents can understand your recording through a transcript and timestamped images. They use the text and images rather than playing the video, so you can ask questions about what happened or give your AI agent a task based on the recording.",
        question5: "Who can access a shared recording?",
        answer5:
          "Recordings use public links by default unless your organization changes that setting. Anyone with the link can access them. Private and organization access options are available, and private clips can be shared with agents through temporary links without making the recording public.",
      },
      quickStart: {
        recordingMode: "Recording mode",
        modeScreenCamera: "Screen + cam",
        modeScreenOnly: "Screen only",
        modeCameraOnly: "Camera only",
        captureSource: "Capture source",
        surfaceWindow: "Window",
        surfaceBrowser: "Browser tab",
        surfaceScreen: "Screen",
        audioSource: "Audio source",
        defaultMicrophone: "Default microphone",
        startRecording: "Start recording",
        uploadVideo: "Upload video",
        importLoom: "Import Loom",
      },
    },
    content: {
      faq: {
        question1: "What is Agent-Native Content?",
        answer1:
          "Agent-Native Content is a free and open-source workspace for documents, tasks, and databases. It combines an AI document editor with structured tables and shared pages that people and connected AI agents can read and update together.",
        question2: "Can I use my own AI agent with Content?",
        answer2:
          "Yes. Content provides an MCP connection for supported tools such as Claude Code, Codex, and Cursor. After connecting and authorizing access, your agent can work with the documents and databases available to it. You can also use Content's built-in agent.",
        question3:
          "Can I ask the AI to review my writing without rewriting it?",
        answer3:
          "Yes. Ask your AI agent to leave comments on a document or passage. You can read the feedback and make changes yourself, or ask the agent to edit the text. Requesting comments does not require handing over the writing.",
        question4: "Can Content track tasks and collect team requests?",
        answer4:
          "Yes. Create a database with fields such as owner, status, delivery date, and next step. Add descriptions explaining what each field should contain. Those descriptions guide your AI agent when creating or updating entries, including asking for missing information.",
        question5:
          "Can I control who edits my work and restore an earlier version?",
        answer5:
          "Yes. New documents are private by default. Share them with viewer, editor, or admin access, and use page version history to restore an earlier snapshot. Restoring a snapshot replaces the page's current content.",
      },
      s001: "Content app screenshot",
      heroEyebrow: "Content",
      heroTitle: "Create and organize your work with your AI agent",
      heroDescription:
        "Content is a free and open-source workspace for documents, task lists, and databases that you and your AI agents can read and update together.",
      heroCta: "Organize your work",
      useCasesHeading: "What can you do with Content?",
      useCasesBody:
        "Work on a draft, track what needs doing, or collect the details for a new request.",
      useCase1Title: "Write and review content",
      useCase1Body:
        "Ask your AI agent to draft a page, revise a passage, or leave comments on your writing. Choose how you want it to help.",
      useCase2Title: "Track work with your agents",
      useCase2Body:
        "Keep tasks, status, and next steps in a shared table. Ask your connected AI agents to update it as you work through a project.",
      useCase3Title: "Collect project requests",
      useCase3Body:
        "Set up a table for design requests or other team work. Give each field instructions so your AI agent can ask for missing details.",
      keyFeaturesEyebrow: "Key features",
      keyFeaturesHeading:
        "Everything you need to write, organize, and collaborate",
      feature1Title: "AI writing and review",
      feature1Body:
        "Get a first draft, request changes to selected text, or ask for comments. Your AI agent works directly in the document.",
      feature2Title: "Documents and nested pages",
      feature2Body:
        "Write pages with headings, tables, images, and code blocks. Group supporting documents under a project and search titles and content to find them.",
      feature3Title: "Databases and views",
      feature3Body:
        "Organize work in tables, boards, or calendars. Add fields for owners, dates, and status, with a full document behind each row.",
      feature4Title: "Page and field instructions",
      feature4Body:
        "Describe what belongs on a page or in a database field. Give your AI agents guidance on the information and format you expect.",
      feature5Title: "Connected AI agents",
      feature5Body:
        "Connect agents from tools such as Claude Code, Codex, or Cursor to read and update your documents and databases alongside the built-in agent.",
      feature6Title: "Team collaboration",
      feature6Body:
        "Edit pages together, comment on passages, and reply in threads. Share with specific people or your organization and choose their access level.",
      finalCtaHeading: "Bring your next project into Content",
      finalCtaBody:
        "Start with a document, a task list, or a table your team already uses.",
      finalCtaButton: "Organize your work",
      s002: "All Apps",
      s003: "Open-Source Notion/Obsidian alternative",
      s004: "Edit local Markdown/MDX files like Obsidian, generate rich interactive custom blocks, and write with an AI agent that knows your docs.",
      s005: "Try It",
      s006: "Write",
      s007: "Rich editor for local Markdown/MDX with formatting, headings, code blocks, and media.",
      s008: "Refine with AI",
      s009: "Rewrite, expand, summarize, or change tone on any selection.",
      s010: "Build MDX blocks",
      s011: "Generate interactive components and keep them editable in your docs.",
      s012: "Everything you need",
      s013: "A complete content workspace - like Obsidian for MDX, with Notion-style collaboration when you need it.",
      s014: "Projects & Documents",
      s015: "Organize into projects with nested documents. Sidebar tree nav and search.",
      s016: "Brand-Aware AI",
      s017: "The agent learns your voice, style guide, and tone. Every draft sounds like you.",
      s018: "Two-way Notion sync. Import pages from Notion, edit locally, and push changes back.",
      s019: "Local Markdown/MDX Files",
      s020: "Edit repo docs directly like Obsidian, preview changes, and sync them back when you use hosted mode.",
      s021: "Custom MDX Blocks",
      s022: "Generate interactive local components, insert them in MDX, and edit their props from the document UI.",
      s023: "Script Automation",
      s024: "Batch content generation, cross-referencing, and publishing pipelines.",
      s025: "Self-Improving",
      s026: "The agent modifies the app itself. Need a new workflow? Just ask.",
      s027: "Write here, publish everywhere",
      s028: "Connect to any headless CMS via scripts. The agent handles the entire workflow.",
      s029: "Agent runs publishing scripts autonomously",
      s030: "Markdown, HTML, or any format you prefer",
      s031: "Optional local Markdown/MDX sync for file-first workflows",
      s032: "Draft content in editor",
      s033: '"Publish this to WordPress"',
      s034: "Agent runs publish script",
      s035: "Content live on your site",
      s036: "How it compares",
      s037: "Editor UI",
      s038: "Full, rigid",
      s039: "Chat only",
      s040: "Full, customizable",
      s041: "Brand awareness",
      s042: "Per-conversation",
      s043: "Persistent, trained",
      s044: "Local MDX files",
      s045: "Markdown in some tools",
      s046: "Manual copy-paste",
      s047: "Direct file editing with custom blocks",
      s048: "CMS publishing",
      s049: "Separate step",
      s050: "Integrated workflow",
      s051: "Customization",
      s052: "Plugins only",
      s053: "Prompt only",
      s054: "Full source code",
      s055: "Pricing",
      s056: "Per-seat",
      s057: "Subscription",
      s058: "Free & open source",
      s059: "Get started in minutes",
      s060: "Bring your MDX docs, generate interactive blocks, and start writing with AI.",
      s061: "Read the docs",
      s062: "View all apps",
    },
    design: {
      faq: {
        question1: "What is Agent-Native Design?",
        answer1:
          "Agent-Native Design is a free and open-source AI design and prototyping tool. Create interactive HTML prototypes with an AI agent, apply your brand, and refine designs with visual controls or chat. Share the result for feedback or export it for development.",
        question2: "Can I edit a design after AI generates it?",
        answer2:
          "Yes. Adjust text, spacing, and styling with visual controls, or ask the AI agent to change the design. You can compare different directions and continue refining the one you choose.",
        question3: "Can I use my own design system?",
        answer3:
          "Yes. Link a design system to guide colors, typography, styling, and brand instructions. You can reuse it across designs and use it as context for the AI agent's revisions.",
        question4: "Can I work with designs from Figma?",
        answer4:
          "Yes. Design supports Figma import workflows and a dedicated Figma-ready SVG export. Review fonts, layouts, and editable elements after transferring a design, since compatibility depends on the source and export format.",
        question5: "What can I export, and is it a finished app?",
        answer5:
          "Export HTML or a ZIP of the design files, or prepare a handoff for a coding agent. The prototype provides a starting point for development; application logic, integrations, testing, and deployment still need implementation and review. HTML exports may use external runtime resources.",
      },
      s001: "Design app screenshot",
      heroEyebrow: "Design",
      heroTitle: "Design interactive prototypes with your AI agent",
      heroDescription:
        "Design is a free and open-source AI design and prototyping tool for creating on-brand pages and product interfaces, with designs you can edit yourself.",
      heroCta: "Design for free",
      useCasesHeading: "What can you do with Design?",
      useCasesBody:
        "Explore a new page, product flow, or interface before building it. Give your AI agent the brief and the details that matter.",
      useCase1Title: "Explore landing-page ideas",
      useCase1Body:
        "Turn a campaign or product brief into a landing-page prototype. Review the message, layout, and calls to action with your team.",
      useCase2Title: "Work through product flows",
      useCase2Body:
        "Prototype an onboarding, signup, or checkout flow. Walk through the steps and refine the experience before committing to implementation.",
      useCase3Title: "Design dashboards and internal tools",
      useCase3Body:
        "Turn workflow requirements into a dashboard or admin interface. Explore how people will find information and complete their daily tasks.",
      keyFeaturesEyebrow: "Key features",
      keyFeaturesHeading: "Everything you need to design, prototype, and share",
      feature1Title: "Interactive prototypes",
      feature1Body:
        "Describe the page or flow you need. Your AI agent creates an HTML prototype with interactions you can try in the preview.",
      feature2Title: "AI and visual editing",
      feature2Body:
        "Adjust text, spacing, and styling with visual controls, or ask your AI agent to change the layout and interactions.",
      feature3Title: "Side-by-side design variants",
      feature3Body:
        "Ask your AI agent for different design directions. Compare them on the canvas, choose an approach, and keep refining it.",
      feature4Title: "Reusable brand styles",
      feature4Body:
        "Link a design system with your colors, typography, and styling. Use it to guide new designs and revisions across your project.",
      feature5Title: "Design review comments",
      feature5Body:
        "Pin feedback to a specific element so the context stays clear. Send a comment to your AI agent to work through the change.",
      feature6Title: "HTML export and code handoff",
      feature6Body:
        "Export HTML or a ZIP of your design files. Give a developer or coding agent the prototype and context to continue implementation.",
      finalCtaHeading: "Start your next design",
      finalCtaBody:
        "Bring a brief. Explore the possibilities. Refine the details.",
      finalCtaButton: "Design for free",
      s002: "Describe",
      s003: "Generate",
      s004: "Refine",
      s005: "All Apps",
      s006: "Open-source design workspace",
      s007: "Create interactive designs and prototypes. Refine with familiar tools or make conversational edits. Export anywhere.",
      s008: "Design Something",
      s009: "How it works",
      s010: "Everything you need",
      s011: "A prototype studio with an agent that writes and refines the source.",
      s012: "Complete HTML Prototypes",
      s013: "Generate self-contained Alpine/Tailwind HTML that renders in the preview iframe and can be exported directly.",
      s014: "Variant Generation",
      s015: "Start from multiple directions, compare them in the app, and keep refining the strongest design.",
      s016: "Tweak Controls",
      s017: "Adjust common design variables visually while the agent handles larger structural and copy changes.",
      s018: "Conversational Edits",
      s019: '"Make the headline bolder", "try a warmer palette", "add a CTA button". The agent updates the underlying HTML.',
      s020: "Design Systems",
      s021: "Save reusable design-system preferences so new generations stay closer to your product language.",
      s022: "Export Anywhere",
      s023: "Export HTML, ZIP, or PDF from the generated prototype when you're ready to share or hand off.",
      s024: "Source-First Preview",
      s025: "The preview is rendered from the same HTML the agent edits and the export uses, so there is less translation between concept and handoff.",
      s026: "Iframe preview of the generated prototype",
      s027: "Exportable HTML, ZIP, and PDF artifacts",
      s028: "Conversational Refinement",
      s029: "The agent edits the prototype source. Plain-English instructions become changes to copy, layout, colors, spacing, and interactions.",
      s030: '"Make this look more premium"',
      s031: '"Try a darker color palette"',
      s032: '"Make the hero layout more editorial"',
      s033: '"Generate three variations of this"',
      s034: "How it compares",
      s035: "Static mockup tools",
      s036: "One-shot generators",
      s037: "Visual editor",
      s038: "Visual-first",
      s039: "Prompt-first",
      s040: "Agent + preview + code",
      s041: "AI generation",
      s042: "Limited / plugins",
      s043: "One-shot prompt",
      s044: "Iterative, conversational",
      s045: "Editable output",
      s046: "Tool-native file",
      s047: "Often static",
      s048: "Complete HTML/CSS/JS",
      s049: "Customization",
      s050: "Plugins only",
      s051: "Prompt only",
      s052: "Full source code",
      s053: "Pricing",
      s054: "$15+/mo per seat",
      s055: "Per-image credits",
      s056: "Free & open source",
      s057: "Get started in minutes",
      s058: "Start from the app and begin generating interactive prototypes with an agent that edits the source.",
      s059: "Read the docs",
      s060: "View all apps",
      s061: "100% free, open-source, and customizable.",
    },
    dispatch: {
      faq: {
        question1: "What is Agent-Native Dispatch?",
        answer1:
          "Agent-Native Dispatch is a free and open-source AI agent orchestration app for an Agent-Native workspace. It coordinates requests across connected apps, receives messages from supported channels, schedules recurring tasks, and manages shared integrations.",
        question2: "Which apps can Dispatch work with?",
        answer2:
          "Dispatch delegates to apps connected and available to it in your workspace, such as Analytics or Mail. Each app handles its own tasks and data. Configure the relevant connections and grants before asking Dispatch to use them.",
        question3: "Can I use Dispatch from Slack or Telegram?",
        answer3:
          "Yes. Configure the messaging channel and link your identity to your workspace account as needed. Dispatch can receive requests and return results through that channel. Connecting a channel does not automatically give every sender access to every app.",
        question4: "Can agents run tasks on a schedule?",
        answer4:
          "Yes. Set up a recurring task and, when needed, a delivery destination for its results. Dispatch shows the task's last run, next run, and error status so you can check whether it ran successfully.",
        question5: "Do Dispatch approvals cover everything an agent does?",
        answer5:
          "No. In a team workspace, Dispatch can require review of its own changes to shared resources and settings. Actions inside connected apps, such as sending email, follow those apps' controls. The Dispatch approval queue is not a universal gate for every agent action.",
      },
      s001: "Dispatch app screenshot",
      heroEyebrow: "Dispatch",
      heroTitle: "Coordinate your AI agents from one place",
      heroDescription:
        "Dispatch is a free and open-source AI agent orchestration app for delegating work to connected Agent-Native apps, scheduling recurring tasks, and managing shared connections.",
      heroCta: "Delegate a task",
      useCasesHeading: "What can you do with Dispatch?",
      useCasesBody:
        "Ask a connected app for help, set up a regular update, or investigate an agent run that needs attention.",
      useCase1Title: "Delegate work from one conversation",
      useCase1Body:
        "Ask for a metrics summary or a draft reply. Dispatch passes the request to the connected Analytics or Mail agent and returns the result.",
      useCase2Title: "Set up recurring team updates",
      useCase2Body:
        "Schedule a daily metrics summary or weekly digest from your connected apps. Choose a configured channel or inbox where the result should arrive.",
      useCase3Title: "Investigate agent activity",
      useCase3Body:
        "Check a task's last run and any errors. Use available thread and monitoring details to investigate what happened when a workflow needs attention.",
      keyFeaturesEyebrow: "Key features",
      keyFeaturesHeading:
        "Everything you need to delegate, schedule, and monitor",
      feature1Title: "Cross-app delegation",
      feature1Body:
        "Send requests to the connected app that handles the work. Each app uses its own agent, actions, and data to respond.",
      feature2Title: "Messaging connections",
      feature2Body:
        "Connect channels such as Slack or Telegram to send requests and receive replies. Link identities so Dispatch knows which workspace user is asking.",
      feature3Title: "Scheduled tasks",
      feature3Body:
        "Give recurring work a schedule. See whether a task is enabled, when it last ran, its next run, and any recorded error.",
      feature4Title: "Saved delivery destinations",
      feature4Body:
        "Save a Slack channel, Telegram chat, or email address as a delivery target. Reuse it for scheduled results and inspect delivery status.",
      feature5Title: "Shared integrations",
      feature5Body:
        "Configure a provider connection once and grant access to the apps that need it. Manage shared connections and app access from Dispatch.",
      feature6Title: "Workspace change approvals",
      feature6Body:
        "Require another admin to review Dispatch's changes to shared resources and settings. Review pending requests and approve or reject them in a team workspace.",
      finalCtaHeading: "Start with one connected task",
      finalCtaBody:
        "Choose the apps you need and ask Dispatch to coordinate the work.",
      finalCtaButton: "Delegate a task",
      s002: "+ Telegram",
      s003: "Inter-agent",
      s004: "Memory",
      s005: "Recurring jobs",
      s006: "All Apps",
      s007: "Your agent's home base",
      s008: "Talk to your agent from Slack, Telegram, or any messenger and it routes to your other apps. Jobs, memory, approvals, and A2A delegation — all in one place.",
      s009: "Try It",
      s010: "What you can do",
      s011: "Dispatch is the messenger-facing front door for your whole agent-native stack.",
      s012: "Bidirectional messaging with thread context, Block Kit replies, and inline approvals. Talk from anywhere.",
      s013: "Dispatch routes work to your other agent-native apps via the A2A protocol. Mail, slides, design — all reachable from one chat.",
      s014: "Recurring Jobs",
      s015: "Schedule the agent to run on a cron — daily standups, weekly digests, hourly checks. Results land in your messenger.",
      s016: "Approvals",
      s017: "Gate sensitive actions behind a one-tap approval in Slack. Configure per action: send email, post update, run automation.",
      s018: "Persistent Agent Memory",
      s019: "Dispatch remembers context across conversations, threads, and channels. Tell it your preferences once — it carries them forward.",
      s020: "Auto-captured learnings from every conversation",
      s021: "Per-user, per-org, and global memory scopes",
      s022: "Inspect and edit what the agent remembers",
      s023: "Cross-App Routing",
      s024: "Dispatch is the hub. Connect your other agent-native apps and every request gets routed to the agent that can do the job.",
      s025: '"Send a deck to the design team" → Slides agent',
      s026: '"Reply to the latest sales email" → Mail agent',
      s027: '"Summarize this quarter\'s events" → Analytics agent',
      s028: "Talk to your agent from anywhere",
      s029: 'DM your agent on Slack at 7 AM, follow up from Telegram on the train, get a Block Kit reply with an "Open thread" button to jump into the full conversation.',
      s030: '"What\'s on my calendar tomorrow?"',
      s031: '"Create a deck for the Monday all-hands"',
      s032: '"Run my morning standup at 9 AM each weekday"',
      s033: '"Tell me when the deploy finishes"',
      s034: "How it compares",
      s035: "Closed AI Assistants",
      s036: "Cross-app routing",
      s037: "Per-bot",
      s038: "Single product",
      s039: "Vendor-defined",
      s040: "Persistent, scoped, inspectable",
      s041: "Custom code",
      s042: "Limited",
      s043: "Customization",
      s044: "SDK plumbing",
      s045: "Closed",
      s046: "Full source code",
      s047: "Pricing",
      s048: "Per-app fees",
      s049: "$20+/mo per seat",
      s050: "Free & open source",
      s051: "Get started in minutes",
      s052: "Start from the app, connect Slack or Telegram, and put your agent in every conversation.",
      s053: "Read the docs",
      s054: "View all apps",
    },
    forms: {
      faq: {
        question1: "What is Agent-Native Forms?",
        answer1:
          "Agent-Native Forms is a free and open-source AI form builder. Create forms and surveys with an AI agent, edit fields visually, publish a public link, and review or analyze the responses in the same app.",
        question2: "Can I edit a form after AI creates it?",
        answer2:
          "Yes. Change questions, labels, options, required fields, and field order in the visual editor, or ask your AI agent to make the changes. Both approaches update the same form. You can also add conditional questions based on earlier answers.",
        question3: "Do people need an account to fill out my form?",
        answer3:
          "No. Anyone with a published form's public link can submit a response without an account. Draft forms are not public, and closed forms stop accepting new responses.",
        question4: "Can I collect anonymous feedback?",
        answer4:
          "Yes. Enable anonymous mode to omit submitter identity and source metadata. Also leave out questions asking for names, email addresses, or other identifying details if you want the answers to remain anonymous.",
        question5: "Can I send responses to Google Sheets or Slack?",
        answer5:
          "Yes, after configuring a destination for the form. Slack and Discord use webhook URLs. Google Sheets requires a deployed Google Apps Script endpoint that receives submissions; a spreadsheet link alone will not work. You can also use a webhook or export responses as CSV. Agent exports of all responses as CSV or JSON require connected file storage.",
      },
      s001: "Forms app screenshot",
      heroEyebrow: "Forms",
      heroTitle: "Create forms with your AI agent",
      heroDescription:
        "Forms is a free and open-source AI form builder for creating surveys, signup forms, and request forms, with questions you can edit yourself and responses your AI agent can help analyze.",
      heroCta: "Create a form",
      useCasesHeading: "What can you do with Forms?",
      useCasesBody:
        "Collect customer feedback, register people for an event, or gather the details your team needs to handle a request.",
      useCase1Title: "Collect customer feedback",
      useCase1Body:
        "Ask customers about their experience with ratings, multiple-choice questions, and written answers. Have your AI agent summarize the feedback you receive.",
      useCase2Title: "Gather signups and registrations",
      useCase2Body:
        "Create a form for a webinar, event, or product waitlist. Collect contact details and preferences, then review or export the submissions.",
      useCase3Title: "Collect project requests",
      useCase3Body:
        "Give people a form for design requests, project briefs, or internal support. Ask for deadlines, requirements, and other details your team needs.",
      keyFeaturesEyebrow: "Key features",
      keyFeaturesHeading: "Everything you need to build, share, and review",
      feature1Title: "AI form generation",
      feature1Body:
        "Describe what you want to collect and your AI agent builds the form. Ask it to add questions or revise existing fields.",
      feature2Title: "Visual field editing",
      feature2Body:
        "Edit labels, options, required fields, and question order yourself. Choose field types such as text, email, multiple choice, dates, ratings, and scales.",
      feature3Title: "Conditional questions",
      feature3Body:
        'Show a follow-up question when an earlier answer matches a rule. Ask for more detail when someone selects "Other," for example.',
      feature4Title: "Public form links",
      feature4Body:
        "Publish a form and share its link. Set a completion message or redirect, and close the form when you stop accepting responses.",
      feature5Title: "Response insights and exports",
      feature5Body:
        "Review submissions in a table or ask your AI agent for summaries and submission trends. Download the response table as a CSV.",
      feature6Title: "Submission integrations",
      feature6Body:
        "Configure delivery to Slack, Discord, Google Sheets, or a webhook. New responses go to the destination you set up for that form.",
      finalCtaHeading: "Build your next form",
      finalCtaBody: "Tell your AI agent what you want to collect.",
      finalCtaButton: "Create a form",
      s002: "Describe",
      s003: "Generate",
      s004: "Route",
      s005: "All Apps",
      s006Primary: "The open-source AI alternative",
      s006Secondary: "to Typeform & Google Forms",
      s007: "Generate a full form from a prompt, refine fields conversationally, and route submissions to Slack, Discord, Google Sheets, or webhooks. Own your data and your workflow — no per-response fees.",
      s008: "Try It",
      s009: "How it works",
      s010: "Everything you need",
      s011: "A full form builder with AI built in.",
      s012: "All Field Types",
      s013: "Text, email, number, long text, select, multi-select, checkbox, radio, date, rating, and scale.",
      s014: "Visual Field Editing",
      s015: "Update labels, placeholders, options, required state, and field order in the editor or by asking the agent.",
      s016: "Custom Styling",
      s017: 'Match your brand — colors, fonts, layout. Or just ask the agent to "make it look like our marketing site".',
      s018: "Submission Integrations",
      s019: "Send structured submissions to Slack, Discord, Google Sheets, or a webhook when each response arrives.",
      s020: "Public Share Pages",
      s021: "Each form gets a public URL with full SEO. Embed on any site, or host on your own domain.",
      s022: "Submissions Dashboard",
      s023: "Sortable table, filters, CSV export, and per-submission detail views. All the data lives in your SQL database.",
      s024: "Visual + Conversational Editing",
      s025: "Drag fields, edit labels, set validation. Or just describe the change and the agent updates the same form schema.",
      s026: "Drag-and-drop field reordering",
      s027: "Live preview alongside the editor",
      s028: "Undo/redo with full history",
      s029: "Conversational Form Building",
      s030: "Skip the field-by-field grind. Describe the form once, then refine with plain language.",
      s031: '"Create a job application form"',
      s032: '"Add a required experience level dropdown"',
      s033: '"Make the email field required"',
      s034: '"Post each submission to Slack"',
      s035: "How it compares",
      s036: "AI Form Generators",
      s037: "Visual editor",
      s038: "Yes, app-bound",
      s039: "Limited / none",
      s040: "Visual + agent + code",
      s041: "AI generation",
      s042: "None / basic",
      s043: "One-shot, rigid",
      s044: "Iterative, conversational",
      s045: "Submission integrations",
      s046: "Manual",
      s047: "Limited",
      s048: "Data ownership",
      s049: "Vendor's servers",
      s050: "Vendor-hosted",
      s051: "Your SQL database",
      s052: "Pricing",
      s053: "Per-response fees",
      s054: "Subscription",
      s055: "Free & open source",
      s056: "Get started in minutes",
      s057: "Start from the app and begin collecting submissions you fully own.",
      s058: "Read the docs",
      s059: "View all apps",
    },
    mail: {
      faq: {
        question1: "What is Agent-Native Mail?",
        answer1:
          "The Agent-Native Mail template is free and open source. It is an email client for Gmail with an AI email assistant. Read and search messages, summarize conversations, draft replies, and organize email through the inbox or your AI agent.",
        question2: "Does Mail work with my existing Gmail account?",
        answer2:
          "Yes. Connect your existing Gmail account to read and send email through Mail. You can connect multiple Gmail accounts and search across them. Mail does not provide a new email address, and it currently supports Gmail rather than Outlook or other email providers.",
        question3: "Will the AI agent send emails without my approval?",
        answer3:
          "When you ask the AI agent to send an email in chat, it requires your approval. Automation-triggered sends also require approval unless you explicitly enable automatic sending in Mail settings. You can review and edit drafts before sending them.",
        question4: "Can AI automatically organize my inbox?",
        answer4:
          "Yes. Create rules in plain language to label, archive, star, or mark incoming messages as read. Mail also supports native Gmail filters for conditions such as a sender or subject. Gmail filters run in Gmail and continue working when Mail is closed.",
        question5: "Can a teammate prepare an email for me to review?",
        answer5:
          "Yes. A teammate can request a draft that appears in your review queue. Open it, edit the message, and send it when ready. The requester cannot send it on your behalf; the draft owner or an organization admin controls sending.",
      },
      s001: "Mail app screenshot",
      heroEyebrow: "Mail",
      heroTitle: "Take control of your inbox with Jev",
      heroDescription:
        "Tell Jev what matters in plain English. It keeps human GitHub comments, moves your manager’s mail up, and clears bot notifications—then learns from your corrections.",
      heroCta: "Manage your inbox",
      mobileArchiveToast:
        "Archived 1,167 bot notifications · kept 4 PR comments",
      useCasesHeading: "A smarter inbox, powered by Jev",
      useCasesBody:
        "Set a rule in plain English. Jev prioritizes the people and conversations that matter, applies useful labels, and archives repetitive mail as it arrives.",
      useCase1Title: "Keep the people. Clear the bots.",
      useCase1Body:
        "Tell Jev what matters: keep human GitHub pull-request comments in Product, archive bot notifications, and move your manager’s mail to Important. Refine every rule with a prompt, and teach the spam filter as you go.",
      useCase2Title: "Every email, tagged for you",
      useCase2Body:
        "Jev labels conversations by meaning, not just keywords, so customer notes, receipts, and research land in the right place.",
      useCase3Title: "Automate the routine work",
      useCase3Body:
        "Set rules to label or archive new mail in the background, then review the run history whenever you want.",
      keyFeaturesEyebrow: "Key features",
      keyFeaturesHeading:
        "Everything you need to read, write, and organize email",
      feature1Title: "Priority sorting",
      feature1Body:
        "Rank incoming threads by urgency and context, so deadlines and people waiting for a reply rise to the top.",
      feature2Title: "Contextual AI labels",
      feature2Body:
        "Classify messages by what the conversation is about, then keep similar mail grouped as it arrives.",
      feature3Title: "Agent-driven inbox",
      feature3Body:
        "Ask the agent to search, summarize, label, archive, star, or prepare a reply from the inbox you are viewing.",
      feature4Title: "Background automations",
      feature4Body:
        "Apply plain-language rules to incoming messages and inspect the actions Mail has taken.",
      feature5Title: "Review before sending",
      feature5Body:
        "Have the agent draft or revise a reply, then review and edit it before it leaves your inbox.",
      feature6Title: "A spam filter that learns",
      feature6Body:
        "Mark a filtered message as wanted or flag unwanted mail. Jev learns from each correction and applies it to similar messages.",
      finalCtaHeading: "Start with your next email",
      finalCtaBody:
        "Open a conversation and ask your AI agent for a summary or a draft reply.",
      finalCtaButton: "Manage your inbox",
      s002: "Keyboard-first",
      s003: "Inbox triage",
      s004: "Views",
      s005: "Customizable",
      s006: "All Apps",
      s007Primary: "The open-source alternative",
      s007Secondary: "to Superhuman and Gmail",
      s008: "Try It",
      s009: "The hosted demo uses Agent-Native's shared Google app for Gmail access, so Google may ask you to confirm before continuing. Run locally to use your own Google OAuth client.",
      s010: "What you can do",
      s011: "Everything you need to replace your email client with an AI-powered inbox you fully own.",
      s012: "Keyboard Shortcuts",
      s013: "AI Triage",
      s014: "The agent reads your inbox, surfaces what matters, drafts replies, and handles routine emails automatically. Set up automations for auto-labeling and auto-archiving.",
      s015: "Smart Search",
      s016: 'Natural language search across your entire inbox. "Emails from last week about the budget" just works.',
      s017: "Self-Improving",
      s018: "The agent modifies the app itself. Need a custom folder, filter, or automation? Just ask.",
      s019: "AI-Powered Inbox Management",
      s020: "Let the agent do the heavy lifting — triage, label, archive, and draft responses from natural language instructions.",
      s021: "Automatic labeling, priority sorting, and auto-archive rules",
      s022: "AI-drafted replies for routine messages",
      s023: "Thread summarization and action items",
      s024: "Keyboard-First Compose",
      s025: "Write and send email at the speed of thought. Full keyboard navigation, Notion-style shortcuts, and AI-assisted drafting.",
      s026: "Multiple draft tabs for composing several emails at once",
      s027: "AI expands short drafts into full emails",
      s028: "Send later, snooze, and follow-up reminders",
      s029: "Agent-powered email workflows",
      s030: "The agent reads, drafts, and organizes your email through natural language. Every workflow is a script you can inspect and extend.",
      s031: '"Summarize my unread emails from this week"',
      s032: '"Draft a reply to the investor update thread"',
      s033: '"Archive all newsletters older than 7 days"',
      s034: '"Find all emails waiting on a reply from me"',
      s035: "How it compares",
      s036: "Keyboard shortcuts",
      s037: "Basic",
      s038: "Excellent",
      s039: "Fully customizable",
      s040: "AI assistance",
      s041: "Smart compose",
      s042: "AI replies",
      s043: "Full agent: triage, draft, automate",
      s044: "Customization",
      s045: "Settings only",
      s046: "Themes only",
      s047: "Full source code",
      s048: "Data ownership",
      s049: "Google's servers",
      s050: "Vendor-hosted",
      s051: "You own the code",
      s052: "Pricing",
      s053: "Free / Workspace",
      s054: "$30/mo per user",
      s055: "Free & open source",
      s056: "Get started in minutes",
      s057: "Start from the app, connect your email provider, and start managing your inbox with AI.",
      s058: "Read the docs",
      s059: "View all apps",
      s060: "Hosted demo note",
    },
    plan: {
      faq: {
        question1: "What is Agent-Native Plans?",
        answer1:
          "Agent-Native Plans is a free and open-source visual planning tool for AI coding agents. Review implementation plans with diagrams, wireframes, annotated code, and comments, or generate visual recaps of completed changes.",
        question2: "How do I use Plans with my coding agent?",
        answer2:
          "Install the planning skills and connector using `npx @agent-native/core@latest skills add visual-plan`, then complete the authentication step for your client. The installation guide covers clients including Claude Code and Codex. Use `/visual-plan` to ask your agent for a visual implementation plan.",
        question3: "Can my agent revise a plan based on my comments?",
        answer3:
          "Yes. Leave comments on the text or pin them to a visual, then ask your agent to read and address the feedback. It can update the plan and reply to review threads. This supports your review process; it does not automatically prevent the agent from changing code.",
        question4: "Can I use Plans to review code that is already written?",
        answer4:
          "Yes. Use `/visual-recap` with a pull request, commit, branch, or diff to get a visual explanation of the change. Use the recap to guide your review of the actual code and tests.",
        question5: "Where are plans saved, and can I share them?",
        answer5:
          "The default installation connects your agent to the hosted Plans app. New hosted plans are private until you share them. Teammates can review shared plans in the browser; commenting requires an account. Local workflows are also available through the setup guide.",
      },
      s001: "Plans app screenshot",
      heroEyebrow: "Plans",
      heroTitle: "See what your AI coding agent plans to build",
      heroDescription:
        "Plans is a free and open-source visual planning tool for reviewing your coding agent's approach, giving feedback, and understanding code changes through diagrams, wireframes, and annotated code.",
      heroCta: "Plan visually",
      useCasesHeading: "What can you do with Plans?",
      useCasesBody:
        "Review an implementation approach, work through an interface, or understand a completed change with your AI coding agent.",
      useCase1Title: "Review architecture before implementation",
      useCase1Body:
        "Ask your coding agent to diagram a proposed feature or refactor. Check data flow, dependencies, and failure paths before it starts changing code.",
      useCase2Title: "Work through interface changes",
      useCase2Body:
        "Review proposed screens and user flows with your coding agent. Point out missing states or interactions and ask it to revise the plan.",
      useCase3Title: "Understand completed code changes",
      useCase3Body:
        "Ask your coding agent for a visual recap of a pull request, commit, or branch. Review the behavior changes and affected files.",
      keyFeaturesEyebrow: "Key features",
      keyFeaturesHeading:
        "Everything you need to visualize, review, and discuss",
      feature1Title: "Architecture diagrams",
      feature1Body:
        "Show request flows, system relationships, and data models inside a plan. Ask your AI coding agent to update the diagrams as the approach changes.",
      feature2Title: "Wireframes and prototypes",
      feature2Body:
        "Review screen layouts and interactive prototype options alongside the implementation plan. Give feedback on the proposed interface before asking your agent to build it.",
      feature3Title: "Annotated code walkthroughs",
      feature3Body:
        "Read source files with line-level notes and change explanations. Use file trees to see where the proposed work fits in the codebase.",
      feature4Title: "Comments and annotations",
      feature4Body:
        "Comment on text or pin feedback to a specific spot in a visual. Direct questions to your agent or a teammate.",
      feature5Title: "Visual code recaps",
      feature5Body:
        "Use `/visual-recap` to turn an existing pull request, commit, branch, or diff into a walkthrough with diagrams and explanations of the changes.",
      feature6Title: "Sharing and exports",
      feature6Body:
        "Share a plan for teammates to review in the browser. Export it as HTML, Markdown, JSON, or MDX when you need a separate copy.",
      finalCtaHeading: "Review your next coding task visually",
      finalCtaBody:
        "Ask your agent for a plan, then work through the details together.",
      finalCtaButton: "Plan visually",
    },
    slides: {
      faq: {
        question1: "What is Agent-Native Slides?",
        answer1:
          "Agent-Native Slides is a free and open-source AI presentation maker. Create on-brand decks from your ideas and source material with an AI agent, then edit the slides yourself, present, or export to PowerPoint.",
        question2: "Can I edit slides after AI generates them?",
        answer2:
          "Yes. Edit text, layout, and styling directly in the visual editor, or ask the AI agent to revise a selected slide. You can keep refining the presentation after the first draft.",
        question3:
          "Can I create a presentation from an existing deck or document?",
        answer3:
          "Yes. Attach a deck or document as reference material for a new presentation. To work on the existing deck itself, explicitly import it. Review imported slides for layout changes or missing images.",
        question4: "Can I use my own brand colors, fonts, and logo?",
        answer4:
          "Yes. Apply a design system with your brand's colors, typography, and logos, then reuse it across decks. You can also provide a reference presentation to guide the AI agent's design choices.",
        question5: "Can I use my presentation in PowerPoint or Google Slides?",
        answer5:
          "Export a PPTX file to open in PowerPoint. To use the presentation in Google Slides, import that file there. Review fonts and layouts after export because they can render differently between editors.",
      },
      s001: "Slides app screenshot",
      heroEyebrow: "Slides",
      heroTitle: "Create presentations with your AI agent",
      heroDescription:
        "Slides is a free and open-source AI presentation maker for creating on-brand decks from your ideas and source material, with slides you can edit yourself.",
      heroCta: "Create a deck",
      useCasesHeading: "What can you do with Slides?",
      useCasesBody:
        "Prepare a pitch, present a plan, or share an update. Give your AI agent the material and the audience you have in mind.",
      useCase1Title: "Create sales and pitch decks",
      useCase1Body:
        "Turn your product brief into a deck for prospects or investors. Tailor the story to the audience you're presenting to.",
      useCase2Title: "Present plans and strategies",
      useCase2Body:
        "Give your AI agent a strategy brief or launch plan to shape into slides that explain the direction and proposed next steps.",
      useCase3Title: "Share business updates",
      useCase3Body:
        "Turn project notes or performance reports into a presentation that shows progress, explains results, and highlights what needs attention.",
      keyFeaturesEyebrow: "Key features",
      keyFeaturesHeading: "Everything you need to create, edit, and present",
      feature1Title: "AI presentation generation",
      feature1Body:
        "Start with a prompt, document, or reference deck. Give your AI agent the topic and audience to build the presentation around.",
      feature2Title: "AI and visual editing",
      feature2Body:
        "Select text for your AI agent to revise, or edit text, layout, and styling yourself directly on the slide.",
      feature3Title: "Reusable brand styles",
      feature3Body:
        "Save your colors, fonts, and logos in a design system. Apply it across decks to keep presentations consistent with your brand.",
      feature4Title: "Images and logos",
      feature4Body:
        "Ask your AI agent to generate images, find photos, or look up company logos to use in your slides.",
      feature5Title: "Team collaboration",
      feature5Body:
        "Work on decks with teammates, leave comments on specific slides, and restore an earlier version when you need to.",
      feature6Title: "Presentation and export",
      feature6Body:
        "Present full-screen with speaker notes, share a viewing link, or export your deck as a PowerPoint file.",
      finalCtaHeading: "Start your next presentation",
      finalCtaBody: "Bring an idea, a brief, or an existing deck.",
      finalCtaButton: "Create a deck",
      s002: "Prompt it.",
      s003: "Brand it.",
      s004: "Re-use it.",
      s005: "All Apps",
      s006Primary: "Decks from your AI agent.",
      s006Secondary: "On-brand & editable",
      s007: "Generate on-brand presentations with your AI agent, then edit slides yourself and export anywhere.",
      s008: "Try It",
      s009: "How it works",
      s010: "Everything you need",
      s011: "A full presentation studio with AI built in.",
      s012: "Pre-Built Slide Layouts",
      s013: "Use our starter slide templates. Build and re-use your slide templates for later.",
      s014: "Visual + Code Editing",
      s015: "Click to edit styles, double-click for text. Switch to raw HTML for full control.",
      s016: "Seamless Image Generation",
      s017: "Reference styles and brand guidelines. Choose from Gemini AI-generated options.",
      s018: "Logo & Image Search",
      s019: "Search company logos via Logo.dev or Brandfetch. Google Images for stock photos.",
      s020: "Drag & Drop Reordering",
      s021: "Reorder slides in the sidebar. Duplicate or delete with hover actions.",
      s022: "Presentation Mode",
      s023: "Full-screen with keyboard nav, auto-hiding controls, and speaker notes.",
      s024: "Sharing & Collaboration",
      s025: "Generate share links for read-only presentation access. Full undo/redo history with labeled entries.",
      s026: "Share links with read-only access",
      s027: "Cmd+Z undo/redo with full history",
      s028: "Navigate to any point in history",
      s029: "Conversational Refinement",
      s030: "The agent edits slides directly, and the UI refreshes through polling sync.",
      s031: '"Make the title bigger"',
      s032: '"Add a chart on slide 3"',
      s033: '"Change the color scheme to blue"',
      s034: '"Add speaker notes for slide 5"',
      s035: "How it compares",
      s036: "AI Slide Generators",
      s037: "Visual editor",
      s038: "Yes, app-bound",
      s039: "Limited / none",
      s040: "Visual + code + agent",
      s041: "AI generation",
      s042: "Basic / none",
      s043: "One-shot, rigid",
      s044: "Iterative, conversational",
      s045: "Image generation",
      s046: "Basic",
      s047: "Customization",
      s048: "Themes only",
      s049: "Prompt only",
      s050: "Full source code",
      s051: "Pricing",
      s052: "Free / per-seat",
      s053: "Subscription",
      s054: "Free & open source",
      s055: "Build a slide deck now",
      s056: "Choose your design preferences and prompt to start. Always free.",
      s057: "Read the docs",
      s058: "View all apps",
      howItWorksDescribe:
        "Describe your topic, audience, and tone. Attach a reference deck. Start in the UI or via your own AI workflow.",
      signInIntegration:
        "Sign in to access Slides via webhook, MCP, or A2A integration.",
      signIn: "Sign in",
      tryNow: {
        step: "Step {{current}} of {{total}}",
        q1: "What kind of slide deck do you need?",
        q1Pitch: "Investor pitch deck",
        q1Sales: "Customer sales presentation",
        q1Talk: "Live talk or lesson companion",
        q1Other: "Something else",
        q1OtherPlaceholder: "Describe the kind of deck",
        q2Pitch: "What's the company and the raise?",
        q2Sales: "What are you selling, and to whom?",
        q2Talk: "What's the talk about, and who's in the room?",
        q2Other: "What should the deck cover?",
        q2Detail: "Type notes or just give me a website URL",
        q2Placeholder: "Notes, or https://example.com",
        q3: "Give me a style to follow",
        q3Detail: "Paste a website to match, or pick a vibe instead",
        q3Placeholder: "https://example.com",
        q3VibeToggle: "No website? Pick a vibe",
        q3VibeMinimal: "Minimal and editorial",
        q3VibeBold: "Bold and high-contrast",
        q3VibeWarm: "Warm and human",
        q3VibeTechnical: "Technical and data-dense",
        answerAction: "Add to prompt",
        composerLabel: "Your prompt",
        composerPlaceholder:
          "Describe the deck you want, or answer the questions above.",
        promptTip: "Prompt tip",
        promptPlaceholder:
          "Be specific. Say who it is for, paste your notes, or reference a website design...",
        submit: "Generate my deck",
        readyHint: "Your prompt is ready — send it to the agent.",
        promptDeck: "Create {{deck}}.",
        promptSubject: "Here's what it should cover: {{subject}}",
        promptStyleSite: "Match the look and feel of {{style}}.",
        promptStyleVibe: "Style: {{style}}.",
        promptClose:
          "Draft the full deck with speaker notes, then walk me through the outline.",
        deckPitch: "an investor pitch deck",
        deckSales: "a customer sales presentation",
        deckTalk: "a companion deck for a live talk",
        designReference: "Design reference",
        websiteUrl: "Website URL",
        websiteUrlPlaceholder: "https://example.com",
        crawlWebsite: "Inspect website",
        crawlError:
          "We couldn't inspect this site. It may block automated access. Try another URL or upload a design reference instead.",
        or: "or",
        uploadDesignReference: "Upload Design Reference",
        importDesignSystem: "Import Design System",
        loginDesignSystems: "Login to manage design systems.",
        promptCreatePrefix: "Create a",
        deckTypeLabel: "Type of deck",
        deckCapitalRaise: "capital raise",
        deckOfferingMemorandum: "offering memorandum",
        deckB2bSales: "B2B sales pitch",
        deckTeamMeeting: "team meeting agenda",
        deckLiveTalk: "live talk companion",
        promptDeckFor: "deck for",
        promptTextShouldBe: "Text should be",
        textAmountLabel: "Text amount",
        textMinimal: "minimal",
        textBrief: "brief",
        textThorough: "thorough",
        findingTitle: "title",
        findingDescription: "description",
        findingColors: "colors",
        findingFonts: "fonts",
        findingPrimaryColor: "primary color",
        findingAccentColor: "accent color",
        findingHeadingFont: "heading font",
        findingBodyFont: "body font",
        styleGuidePrefix: "Style guide for",
      },
    },
  },
  skillsPage: {
    metaTitle:
      "Agent Skills - Visual Plan, Visual Recap, and Visual Edit for coding agents",
    metaDescription:
      "Install Agent-Native app-backed skills your coding agent can use for visual planning, PR recaps, and local visual editing.",
    metaOgDescription:
      "Give your coding agent slash commands powered by Agent-Native apps you can host, inspect, and customize.",
    metaKeywords:
      "agent skills, visual plan, visual recap, visual edit, coding agent, Claude Code, Codex, PR review, planning, agent-native",
    heroTitle: "Give your coding agent new superpowers",
    heroBody:
      "Install app-backed skills powered by Agent-Native apps you can fully customize: visual planning before implementation, visual PR recaps after changes land, and visual editing for local UI flows.",
    sectionTitle: "App-backed skills for coding agents",
    sectionBody:
      "Use hosted shareable app links, local files, or a self-hosted/custom app, and your agent gets instructions plus the matching MCP surface when one is required.",
    ctaBody:
      "Works with Claude Code, Codex, Cursor, Pi, OpenCode, GitHub Copilot / VS Code, and similar coding agents.",
    readVisualPlansDocs: "Read the Visual Plans docs",
    browseTemplates: "Browse apps",
    visualPlan: {
      name: "Visual Plan",
      tagline: "Review before code",
      description:
        "Turns a coding task into a shareable plan with diagrams, file notes, and optional UI sketches.",
      feature1: "See the implementation shape before changes land",
      feature2: "Comment, revise, approve, or hand off",
      videoAriaLabel: "Visual Plan skill demo video",
    },
    visualRecap: {
      name: "Visual Recap",
      tagline: "Review after changes",
      description:
        "Turns a PR or git diff into a shareable recap of what changed and why.",
      feature1: "Summarizes schema, API, and file changes",
      feature2: "Optionally posts one sticky PR comment",
      videoAriaLabel: "Visual Recap skill demo video",
    },
    visualEdit: {
      name: "Visual Edit",
      tagline: "Edit local UI flows",
      description:
        "Opens a running localhost app in Design as URL-backed screens for visual review and editing.",
      feature1: "Lay out multi-screen flows from ordered URLs",
      feature2: "Inspect, duplicate, and refine live route states",
      videoAriaLabel: "Visual Edit skill demo video",
    },
  },
  downloadPage: {
    metaTitle: "Download Agent-Native Desktop",
    metaDescription:
      "Get the desktop app to install open-source apps and customize them with mods. Check availability for Mac, Windows and Linux.",
    getApp: "Get {{app}}",
    alreadyInstalled: "Already have Agent-Native?",
    makeMod: "Make your own mod",
    pickModApp: "Open Mods and choose “Make a mod” for {{app}}.",
    pickMod: "Open Mods, choose “Make a mod” and select a supported app.",
    describeMod:
      "Describe the change to your agent. Try it before you keep it.",
    openMods: "Open Mods",
    setupApp: "{{app}}, your way",
    setupIntro: "**Add features** and tailor {{app}} to how you work.",
    recommended: "Recommended",
    getVia: "Get via Agent-Native",
    customizeApp:
      "Customize {{app}} and **add features** by describing what you want.",
    appOnly: "App only",
    standardWeb: "Open standard {{app}}",
    standardWebNote:
      "Use {{app}} in your browser without Agent-Native’s customization tools.",
    appOnlyNote: "Download {{app}} without Agent-Native’s customization tools.",
    viaTitle: "Get {{app}} via Agent-Native",
    viaSetup:
      "Install Agent-Native first. Then add {{app}} and ask AI to customize it.",
    finishSetup: "Finish setting up {{app}}",
    standard: "Prefer the standard version?",
    downloadFrom: "Download from {{host}}",
    openListing: "Open {{app}}’s listing",
    backHere: "Then come back here.",
    chooseInstaller: "Choose an installer",
    openInstaller: "Install Agent-Native",
    continueApp: "Continue with {{app}}",
    returnHere: "Choose Get on the {{app}} page to install it.",
    openApp: "Open {{app}} in Agent-Native",
    otherDownloads: "Other downloads",
    chooseMac:
      "On your Mac, open the Apple menu and choose About This Mac to check your chip.",
    downloading: "Downloading Agent-Native",
    mobileTitle: "Continue on your computer",
    shareDesktop: "Share download link",
    mailApp: "Email the link with your mail app",
    emailTitle: "Get Agent-Native for desktop",
    emailHint: "Enter your email to get a download link for your computer.",
    emailSend: "Email me the link",
    emailSent: "Check your inbox for the download link.",
    emailError: "We couldn’t send the link. Try again later.",
    emailBusy: "Sending…",
    emailLimit: "Too many requests. Please try again later.",
    emailAddress: "Email address",
    afterInstall: "After installation",
    findApp: "Find {{app}} in Apps & Mods",
    notAvailable: "Unavailable",
    cached: "Showing saved version {{version}}.",
    getNotified: "Get notified",
    title: "Download Agent-Native",
    body: "Available for Mac with Apple silicon. Join the Windows or Linux waitlist below to get an email when your version is ready.",
    bodyWithIntel:
      "Available for Mac with Apple silicon or Intel. Join the Windows or Linux waitlist below to get an email when your version is ready.",
    bodyWithLinux:
      "Available for {{mac}} and Linux. Join the Windows waitlist below to get an email when your version is ready.",
    bodyAvailable: "Available for {{platforms}}.",
    windowsEdgeWarning:
      "If Edge warns that this download is uncommon, right-click the file in Downloads, choose Keep, then open the menu next to Delete and choose Keep anyway.",
    installWindows:
      "Open the downloaded .exe file and follow the installer steps.",
    installLinux:
      "Make the downloaded .AppImage file executable with chmod +x, then run it.",
    joined: "You're on the waitlist. We'll email you when it's ready.",
    openDesktop: "Open Agent-Native",
    downloadInstaller: "Download installer",
    downloadStarted: "Download started",
    installMac:
      "Open the downloaded .dmg file, drag Agent-Native to Applications, then open it from there.",
    downloadAgain: "Didn't work? Try downloading again",
    loadError: "Could not load the latest desktop installer.",
    mountError:
      "The desktop download page could not find its workspace path. Ask your workspace admin to check the app mount configuration.",
    checkingRelease: "Checking the latest desktop release...",
    retry: "Retry",
    unavailable: "Installer unavailable for this platform",
    allPlatforms: "All platforms",
    stable: "Stable",
    nightly: "Nightly",
    runFromSource: "Build your own",
    runFromSourceBody:
      "Create an Agent-Native app from the command line and run it locally on macOS, Windows, or Linux.",
    comingSoon: "Coming soon",
    platforms: {
      mac: {
        primary: "Download for Apple Silicon",
        primaryIntel: "Download for Intel",
        gridPrimary: "Apple Silicon",
        gridAlternative: "Intel",
      },
      windows: {
        primary: "Download for Windows (x64)",
        primaryArm64: "Download for Windows (arm64)",
      },
      linux: {
        primary: "Download for Linux (x64)",
        primaryArm64: "Download for Linux (arm64)",
        gridPrimary: "x64",
        gridAlternative: "arm64",
      },
    },
  },
  brandPage: {
    eyebrow: "Brand assets",
    title: "Agent-Native logos",
    body: "Download official logos and marks for articles, presentations, and community projects. SVG files stay sharp at any size and support transparent backgrounds.",
    horizontal: {
      title: "Horizontal logo",
      body: "The preferred lockup for article headers, websites, presentations, and other wide placements.",
    },
    symbol: {
      title: "Symbol",
      body: "Use the standalone mark for avatars, app icons, and compact placements.",
    },
    lightBackground: "For light backgrounds",
    darkBackground: "For dark backgrounds",
    downloadSvg: "Download SVG",
    usage: {
      title: "Using the brand",
      clear: {
        title: "Keep it clear",
        body: "Preserve the logo's proportions and leave enough open space around it.",
      },
      contrast: {
        title: "Choose for contrast",
        body: "Use the dark artwork on light backgrounds and the light artwork on dark backgrounds.",
      },
      original: {
        title: "Use the original artwork",
        body: "Do not recolor, crop, rotate, stretch, or rearrange the logo or symbol.",
      },
    },
  },
  legal: {
    lastUpdated: "Last updated: {{date}}",
    resources: {
      eyebrow: "Legal resources",
      title: "Legal resources for Agent-Native",
      intro:
        "Standalone Agent-Native legal policies for hosted applications and services.",
      agentNative: {
        title: "Agent-Native policies",
        body: "These pages adapt the shared policy framework to Agent-Native's open-source project and hosted examples.",
        terms: "Agent-Native Terms of Service",
        privacy: "Agent-Native Privacy Policy",
      },
      builder: {
        title: "Additional hosted-service policies",
        body: "These local copies cover acceptable use, AI features, platform rules, suspension and takedown, copyright, and law-enforcement requests. The English version controls.",
      },
      links: {
        terms: "SaaS Services Agreement",
        privacy: "Privacy Policy",
        acceptableUse: "Acceptable Use Policy",
        aiTerms: "AI Terms",
        platformRules: "Platform Rules",
        takedown: "Suspension, Takedown & Data-Handling Policy",
        lawEnforcement: "Law Enforcement Request Policy",
      },
      notIncluded: {
        title: "Commercial terms not included",
        body: "Agent-Native has no paid plans or enterprise contract. Commercial materials such as enterprise SLAs, support terms, DPAs, security addenda, professional-services terms, and fees are not included.",
      },
    },
    privacy: {
      eyebrow: "Privacy Policy",
      title: "Agent-Native hosted applications",
      intro:
        "This policy explains how Builder.io collects, uses, shares, and retains data when it operates Agent-Native hosted applications, hosted apps, demos, and official browser extensions.",
      scopeCards: {
        hosted: {
          title: "Hosted apps",
          body: "Covered when Builder.io operates the Agent-Native service or hosted app for you.",
        },
        openSource: {
          title: "Open source",
          body: "Not covered for your use of the MIT-licensed source code itself.",
        },
        selfHosted: {
          title: "Self-hosted",
          body: "Not covered for forks, customizations, or deployments operated by someone else.",
        },
      },
      sections: {
        scope: "Scope",
        information: "Information we collect",
        cookies: "Cookies and analytics",
        clipsExtension: "Agent-Native Clips Chrome extension",
        use: "How we use information",
        sharing: "Sharing and third parties",
        chromeLimitedUse: "Chrome Web Store limited use",
        retention: "Retention and deletion",
        security: "Security",
        changes: "Changes and contact",
      },
      paragraphs: {
        scope1:
          "Agent-Native is open source, and the source code is available under the MIT license. This policy applies only to hosted applications and services operated by Builder.io for Agent-Native users. It does not apply to someone else's use of the code, including forks, customized apps, private deployments, or self-hosted versions. If you operate your own deployment, you are responsible for your own data practices and privacy policy.",
        scope2Prefix:
          "This policy is intended to supplement Builder.io's broader",
        scope2Suffix: "for Agent-Native hosted application behavior.",
        cookies:
          "The Agent-Native docs site and hosted applications may use necessary cookies for authentication and security, preference storage such as locale or theme, and configured analytics technologies. The docs site may load Google Analytics or Google Tag Manager when configured by the deployment, and the hosted service may use first-party analytics to measure reliability and feature usage. We do not use hosted application content for third-party advertising. You can control cookies through your browser settings, although disabling necessary cookies may prevent sign-in or other features.",
        clips1:
          "The Agent-Native Clips Chrome extension helps you start browser-based recordings and, when enabled, attach browser diagnostics to a clip. It may collect the selected capture source, camera and microphone media you choose to include, the active tab title and URL, and authentication state needed to connect the extension to hosted Clips.",
        clips2:
          "Developer logs are optional. When enabled, the extension may collect redacted console messages, JavaScript exceptions, and fetch/XHR metadata such as method, URL, status, timing, and failure details from the selected tab while a recording is active. The extension is not designed to collect request bodies, response bodies, cookies, or authorization headers.",
        clipsAnchor:
          "For Chrome Web Store disclosures, use this section as the extension privacy-policy anchor:",
        sharing1:
          "We do not sell Agent-Native hosted application data or use it for third-party advertising. We share data with service providers that help operate the hosted service, such as cloud infrastructure, storage, authentication, email, observability, AI, and transcription providers, when those services are needed for the feature you use.",
        sharing2:
          "When you connect an integration, the hosted app may send data to or receive data from that provider according to your configuration and the provider's own terms. We may also disclose information when required for security, abuse prevention, legal compliance, or to protect users and the service.",
        chromeLimitedUse:
          "For the Agent-Native Clips Chrome extension, our use of information received from Chrome extension APIs adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements. Browser activity collected by the extension is used to provide the user-facing recording and diagnostics workflow, not for advertising, resale, credit-worthiness, or unrelated profiling.",
        retention1:
          "We retain hosted application data for as long as needed to provide the service, maintain workspace history, comply with obligations, resolve disputes, or improve reliability and security. Users can delete clips, documents, resources, and other hosted app content through the relevant application controls where available.",
        retention2:
          "Deleted content may remain in backups, logs, or audit records for a limited period before it is removed according to operational retention schedules.",
        security:
          "We use reasonable administrative, technical, and organizational safeguards designed to protect hosted application data, including access controls, transport encryption, monitoring, and operational security practices. No online service can guarantee perfect security, so users should avoid including secrets or sensitive information in recordings or prompts unless they intend to share that information with the hosted application.",
        changes1:
          "We may update this policy as Agent-Native hosted applications change. The updated date at the top of the page shows when the policy was last revised.",
        changes2Prefix:
          "For privacy requests or questions, contact Builder.io through the support and privacy channels listed in the",
      },
      dataCategories: {
        account: {
          title: "Account and workspace information",
          body: "Name, email address, organization membership, authentication identifiers, and app settings used to sign you in and keep hosted workspaces separated.",
        },
        hostedContent: {
          title: "Hosted application content",
          body: "Content you create or upload in hosted Agent-Native apps, such as recordings, transcripts, documents, comments, tasks, prompts, agent responses, files, and configuration.",
        },
        integrations: {
          title: "Connected integration data",
          body: "Data from services you choose to connect, such as calendar, Slack, email, storage, or developer tools, limited to the scopes and workflows shown in the hosted app.",
        },
        usage: {
          title: "Usage and technical data",
          body: "Device, browser, IP address, diagnostic logs, page and feature usage, errors, and security events used to operate, secure, and improve hosted services.",
        },
      },
      uses: {
        provide:
          "Provide, sync, and operate hosted Agent-Native applications and their agent workflows.",
        transform:
          "Record, transcribe, summarize, search, share, or transform content when you ask the hosted app to do so.",
        auth: "Authenticate users, manage organizations, enforce access controls, and prevent abuse.",
        support:
          "Debug incidents, provide support, measure reliability, and improve the hosted product experience.",
        comply: "Comply with legal, security, and platform obligations.",
      },
      links: {
        builderPrivacy: "Privacy Policy",
        builderPrivacyFull: "Builder.io Privacy Policy",
      },
    },
    about: {
      eyebrow: "About Agent-Native",
      title: "Open-source apps for agents and people",
      intro:
        "Agent-Native is an open-source framework for building applications where AI agents and user interfaces share the same actions, data, and application state.",
      sections: {
        project: {
          title: "A shared operating model",
          body: "Agent-Native treats the agent and the interface as equal partners. A single action can power a UI control, an agent tool, an HTTP endpoint, an MCP or A2A capability, a CLI command, and an auditable workflow. Shared SQL state keeps the human view and the agent view aligned instead of creating a second hidden system.",
        },
        openSource: {
          title: "Open source by default",
          body: "The framework source is available under the MIT license in the BuilderIO/agent-native repository. Developers can inspect the implementation, run it locally, choose their own database and model providers, and adapt the framework to the needs of their product. Hosted Agent-Native services are operated separately from forks and self-hosted deployments.",
        },
        hosted: {
          title: "Hosted and self-hosted",
          body: "Builder.io operates the hosted Agent-Native applications and documentation at agent-native.com. The framework is also designed for teams that want to deploy and support their own applications. The same action-first contracts, access boundaries, agent instructions, and public protocols can be reviewed in the source and docs.",
        },
        community: {
          title: "Built in public",
          body: "The project is developed in the open through GitHub issues, pull requests, documentation, and the Agent-Native community. Read the docs to learn the architecture, browse the source to verify an implementation, or join the community when you want to discuss a use case or contribute a change.",
        },
      },
    },
    contact: {
      eyebrow: "Contact",
      title: "Contact Builder.io about Agent-Native",
      intro:
        "Use the support, source, and community channels below to ask questions, report problems, suggest improvements, or raise a security concern about Agent-Native.",
      emailLabel: "Email support@builder.io",
      sections: {
        support: {
          title: "Product and hosted-service support",
          body: "For questions about a hosted Agent-Native application, account access, a documentation problem, or a behavior you cannot resolve, email support@builder.io. Include the public URL, the smallest reproducible description, and any relevant request or run identifier. Do not include passwords, API keys, bearer tokens, or private customer data in a support message.",
        },
        source: {
          title: "Open-source project and community",
          body: "Use the GitHub repository for source-level bugs, feature proposals, pull requests, and implementation discussion. The Discord community is useful for questions that benefit from conversation with other developers. Search existing issues and docs first so reports contain the context maintainers need to act.",
        },
        security: {
          title: "Security reports",
          body: "Do not disclose an unpatched vulnerability in a public issue or chat. Contact Builder.io through the available security channel and provide only the details needed to reproduce and assess the report. Keep credentials, private data, and exploit material out of ordinary support requests.",
        },
        legal: {
          title: "Legal and privacy",
          body: "For privacy questions, review the Agent-Native privacy policy and Builder.io legal resources before contacting support. Builder.io, Inc. is located at 95 3rd Street, 2nd Floor, San Francisco, CA 94103, United States. Hosted-service terms and self-hosted responsibilities are described in the Terms of Service.",
        },
      },
    },
    terms: {
      eyebrow: "Terms of Service",
      title: "Agent-Native hosted applications",
      intro:
        "These terms apply when Builder.io operates Agent-Native hosted applications, hosted apps, demos, and official hosted services for you.",
      scopeCards: {
        hosted: {
          title: "Hosted apps",
          body: "Covered when you use an Agent-Native app or template operated by Builder.io.",
        },
        openSource: {
          title: "Open source",
          body: "The MIT-licensed source code remains available under its open-source license.",
        },
        selfHosted: {
          title: "Self-hosted",
          body: "Separate deployments operated by you or someone else are not Builder.io hosted services.",
        },
      },
      sections: {
        scope: "Scope and related terms",
        hostedService: "Hosted service",
        accounts: "Accounts and workspaces",
        content: "Your content and permissions",
        agents: "Agents, AI outputs, and integrations",
        acceptableUse: "Acceptable use",
        openSource: "Open source and self-hosting",
        suspension: "Suspension and termination",
        disclaimers: "Disclaimers and liability",
        changes: "Changes and contact",
      },
      paragraphs: {
        scope1:
          "Agent-Native is open source, and its source code is available under the MIT license. These terms apply only to hosted applications and services operated by Builder.io for Agent-Native users. They do not govern forks, custom apps, private deployments, or self-hosted versions operated outside Builder.io.",
        scope2Prefix: "These terms supplement Builder.io's broader",
        scope2Middle: "and the Agent-Native",
        scope2Suffix:
          "If you use a hosted Agent-Native app on behalf of a company or organization, you represent that you have authority to accept these terms for that organization.",
        scope3:
          "Agent-Native has no paid plans or paid hosted subscriptions. Builder.io commercial terms such as order forms, fees, enterprise support, service levels, and data-processing addenda are not part of this offering unless separately agreed in writing.",
        hostedService:
          "Builder.io may provide hosted Agent-Native applications, apps, demos, shared workspaces, browser extensions, and related agent workflows. The hosted service may be updated, limited, suspended, or discontinued as the product evolves.",
        accounts1:
          "You are responsible for the accuracy of account information, activity under your account, and keeping credentials secure. Hosted Agent-Native apps may include organization features, invitations, shared resources, connected integrations, and app-specific access controls. Only invite users and connect services you are authorized to use.",
        accounts2:
          "If you believe an account, workspace, integration, or shared resource has been compromised or misused, contact Builder.io support promptly.",
        content1:
          "You retain ownership of content you create, upload, record, import, or connect to hosted Agent-Native apps. You grant Builder.io the limited permission needed to host, process, transmit, display, transform, analyze, and store that content so the hosted app and its agent workflows can operate.",
        content2:
          "You are responsible for having the rights and permissions needed for content, recordings, prompts, files, credentials, and connected integration data you provide to the service.",
        agents1:
          "Hosted Agent-Native apps can run AI agents, tools, automations, and provider integrations at your request. AI-generated output may be incomplete, inaccurate, or unsuitable for a particular use. Review important outputs, actions, exports, and messages before relying on them.",
        agents2:
          "When you connect third-party services, your use of those services remains subject to their own terms, limits, permissions, and privacy practices.",
        openSource:
          "These terms do not change the open-source license for Agent-Native code. If you download, fork, modify, or self-host Agent-Native, the MIT license and the terms you set for your own deployment govern that use. You are responsible for security, privacy, compliance, operations, and user support for deployments you operate.",
        suspensionPrefix:
          "Builder.io may suspend or restrict access to hosted Agent-Native services when needed to protect users, comply with law, prevent abuse, address security risk, or operate the service. You may stop using the hosted service at any time. Some data may remain in backups, logs, or audit records for a limited period as described in the",
        disclaimers1:
          "Hosted Agent-Native services are provided on an as-is and as-available basis, subject to applicable law and any separate written agreement you have with Builder.io. Builder.io does not guarantee that hosted apps, integrations, automations, or AI outputs will be uninterrupted, error-free, or meet every requirement.",
        disclaimers2Prefix:
          "To the maximum extent permitted by law, Builder.io's liability for hosted Agent-Native services is limited as described in Builder.io's broader",
        disclaimers2Suffix:
          "or another written agreement that applies to your use.",
        changes1:
          "We may update these terms as Agent-Native hosted applications change. The updated date at the top of the page shows when the terms were last revised.",
        changes2Prefix:
          "For questions about these terms, contact Builder.io through the support channels listed in Builder.io's",
      },
      hostedServicePoints: {
        create: "Create and operate hosted Agent-Native workspaces and apps.",
        workflows:
          "Run agent workflows, actions, automations, and integrations you choose to use.",
        store:
          "Store hosted app content, settings, organization data, and connected-account state needed to provide the service.",
        improve:
          "Measure, secure, debug, and improve hosted Agent-Native services.",
      },
      acceptableUse: {
        laws: "Do not use hosted Agent-Native apps to violate laws, infringe rights, or harm people or systems.",
        bypass:
          "Do not attempt to bypass access controls, rate limits, security boundaries, or tenant isolation.",
        malware:
          "Do not upload malware, credential theft material, or content designed to disrupt the service.",
        spam: "Do not use the service to send spam, scrape without authorization, or abuse connected providers.",
        sensitive:
          "Do not put secrets or sensitive regulated data into hosted apps unless you are authorized and the app is appropriate for that use.",
      },
      links: {
        builderTerms: "Terms of Service",
        privacyPolicy: "Privacy Policy",
      },
    },
  },
  nav: {
    mods: "Mods",
    cli: "CLI",
    legacyApps: "Legacy apps",
    headlessApps: "Headless apps",
    modStart: "Quickstart",
    modManage: "Manage apps and mods",
    modPublish: "Create and publish mods",
    modReference: "CLI reference",
    overview: "Overview",
    coreArchitecture: "Core Architecture",
    dataAuthGovernance: "Data, Auth & Governance",
    usingYourAgent: "Using Your Agent",
    agentResources: "Agent Resources",
    integrations: "Integrations",
    advancedRuntime: "Advanced: Extend the Runtime",
    templatesSection: "Apps",
    gettingStarted: "Getting Started",
    createWithAgent: "Create with an Agent",
    gettingStartedActions: "Add an Action",
    gettingStartedPages: "Add a Page",
    whatIsAgentNative: "What is Agent-Native?",
    agentSurfaces: "Agent Surfaces",
    agentNativeConfig: "Agent-Native Config",
    keyConcepts: "Key Concepts",
    agentNativeToolkit: "Toolkit",
    toolkitOverview: "Overview",
    toolkitFoundations: "Foundations",
    toolkitUiPrimitives: "UI Primitives",
    customDesignSystem: "Custom Design Systems",
    toolkitEditorsCanvases: "Editors & Canvases",
    toolkitContextKnowledge: "Context & Knowledge",
    toolkitSharing: "Sharing",
    toolkitCollaboration: "Collaboration",
    toolkitSettings: "Settings",
    toolkitOrgTeam: "Org & Team",
    toolkitSetupConnections: "Setup & Connections",
    toolkitCommandNavigation: "Command & Navigation",
    toolkitResources: "Resources",
    toolkitAgentUx: "Agent UX",
    toolkitDashboard: "Dashboard",
    toolkitChatHistory: "Chat History",
    toolkitAgentPage: "Agent Page",
    toolkitNotifications: "Notifications",
    toolkitHistory: "History",
    toolkitCommentsReview: "Comments & Review",
    toolkitObservability: "Observability",
    featureKits: "Feature Kits",
    appChrome: "App Chrome",
    capabilityPackages: "Capability Packages",
    capabilityPackagesOverview: "Overview",
    packageLifecycle: "Package Lifecycle",
    versioningAndStability: "Versioning & Stability",
    templatesOverview: "Templates",
    pureAgentApps: "Automation-First Apps",
    faq: "FAQ",
    server: "Server",
    serverOverview: "Overview",
    serverMiddleware: "Middleware",
    serverPlugins: "Plugins",
    serverRoutes: "Routes",
    client: "Client",
    clientOverview: "Overview",
    clientDataSync: "Data & Sync",
    clientAgentChat: "Agent Chat",
    clientAdvanced: "Advanced",
    clientSyncInternals: "Sync Internals",
    clientEntryPoints: "Entry Points",
    routing: "Routing",
    actions: "Actions",
    actionsPackageSection: "Actions Package",
    actionsPackageOverview: "Overview",
    actionsPackageQuickstart: "Quickstart",
    actionsPackageWhy: "Why Actions?",
    actionsPackageIntegrations: "Integrations",
    actionsPackageNext: "Next.js",
    actionsPackageVite: "Vite",
    actionsPackageSolid: "SolidJS",
    actionsPackageVue: "Vue & Nuxt",
    actionsPackageSvelte: "Svelte & SvelteKit",
    actionsPackageServers: "Other Frameworks & Servers",
    actionsPackageSurfaces: "CLI, MCP & AI SDKs",
    actionsPackageAuthMigration: "Auth & Migration",
    actionsPackageBeyond: "Beyond Actions",
    actionsOverview: "Overview",
    actionsDefining: "Defining Actions",
    actionsAccessControl: "Access & Authorization",
    actionsRunContext: "Run Context",
    actionsOtherSurfaces: "Other Surfaces",
    actionsAdvanced: "Advanced & Legacy",
    actionsAgentTools: "Production Agent Access",
    publicAgentWeb: "Public Agent Web",
    database: "Database",
    databaseProviders: "Database providers",
    databaseNeon: "Neon Postgres",
    databaseSupabase: "Supabase Postgres",
    databasePrismaPostgres: "Prisma Postgres",
    databaseAwsRds: "Amazon RDS for PostgreSQL",
    databaseCloudSql: "Cloud SQL for PostgreSQL",
    databaseAzurePostgres: "Azure Database for PostgreSQL",
    databasePostgres: "Plain Postgres",
    internationalization: "Internationalization",
    localFileMode: "Local File Mode",
    fileUploads: "File Uploads",
    stagedUploads: "Staged Uploads",
    deployment: "Deployment",
    deploymentOverview: "Overview",
    deploymentProviders: "Hosting Providers",
    deploymentProduction: "Production & advanced",
    deployAnApp: "Deploy an app",
    workspaceDeployment: "Workspace Deployment",
    deploymentNodeDocker: "Node.js",
    deploymentDocker: "Docker",
    deploymentVercel: "Vercel",
    deploymentNetlify: "Netlify",
    deploymentCloudflare: "Cloudflare",
    deploymentRender: "Render",
    deploymentKoyeb: "Koyeb",
    deploymentDenoDeploy: "Deno Deploy",
    deploymentAzureStaticWebApps: "Azure Static Web Apps",
    deploymentAwsLambda: "AWS Lambda",
    deploymentAwsAmplify: "AWS Amplify",
    deploymentOtherPlatforms: "Other Platforms",
    ssrCaching: "SSR Caching",
    deploymentEnvironmentVariables: "Deployment: Environment Variables",
    updatingUiInProduction: "Updating UI in Production",
    environmentVariables: "Environment Variables",
    telemetry: "Telemetry",
    progress: "Progress",
    authentication: "Authentication",
    multiTenancy: "Multi-Tenancy",
    organizationsTeamsPermissions: "Organizations, Teams & Permissions",
    administeredDeployments: "Administered Deployments",
    securityDataScoping: "Security & Data Scoping",
    sharingPrivacy: "Sharing & Privacy",
    trackingAnalytics: "Tracking & Analytics",
    auditLog: "Audit Log",
    doctorCodeChecks: "Doctor (Code Checks)",
    observability: "Observability",
    recorder: "Recorder",
    observationalMemory: "Observational Memory",
    ciEvalGate: "CI Eval Gate",
    usingYourAgentOverview: "Overview",
    contextAwareness: "Context Awareness",
    agentMentions: "Agent Mentions",
    voiceInput: "Voice Input",
    dropInAgent: "Drop-in Agent",
    componentApi: "Component API",
    nativeChatUi: "Native Chat UI",
    agentkit: "AgentKit",
    generativeUi: "Generative UI",
    realTimeCollaboration: "Real-Time Collaboration",
    agentResourcesOverview: "Agent Resources Overview",
    skills: "Skills",
    customAgentsTeams: "Custom Agents & Teams",
    workspaceGovernance: "Workspace Governance",
    recurringJobs: "Recurring Jobs",
    automations: "Automations",
    compareFrameworks: "Compare frameworks",
    dataPrograms: "Data Programs",
    multiAppWorkspaces: "Multi-App Workspaces",
    onboardingApiKeys: "Onboarding & API Keys",
    messaging: "Messaging (Slack, Email...)",
    messagingRecipes: "Messaging Recipes",
    messagingInternals: "Messaging Internals",
    dispatch: "Dispatch",
    portal: "Portal",
    a2aProtocol: "A2A Protocol",
    mcpClients: "MCP Clients (Add Tools)",
    httpApi: "HTTP API (Call Actions)",
    mcpServer: "MCP Server (Expose Your App)",
    externalAgents: "External Agents (Connect a Host)",
    externalAgentsCatalog: "External Agents Catalog",
    mcpApps: "MCP Apps (Inline UIs)",
    webMcp: "WebMCP (Browser Tools)",
    crossAppSso: "Cross-App SSO",
    notifications: "Notifications",
    automationConnectors: "Workflow Connectors",
    workspaceConnections: "Workspace Connections",
    // i18n-copy-ignore: existing locale translations already name templates;
    // this fixes the English nav label to match the page.
    creatingTemplates: "Creating Templates",
    syncingTemplateChanges: "Syncing Template Changes",
    writingAgentInstructions: "Writing Agent Instructions",
    embeddingSdk: "Embedding SDK",
    docsComponents: "Docs Components",
    agentNativeCodeUi: "Agent-Native Code UI",
    harnessAgents: "Harness Agents",
    adapters: "Adapters",
    cliAdapters: "CLI Adapters",
    processors: "In-Loop Processors",
    durableResume: "Durable Resume",
    durableBackgroundRuns: "Durable Background Runs",
    blueprintInstaller: "Blueprint Installer",
    chat: "Chat",
    chatOverview: "Overview",
    chatFeatures: "Features",
    chatAgent: "Talk to the Agent",
    chatIntegrations: "Cross-App Use",
    chatDevelopers: "Developer Guide",
    calendar: "Calendar",
    calendarOverview: "Overview",
    calendarAgent: "Talk to the Agent",
    calendarFeatures: "Features",
    calendarIntegrations: "Cross-App Use",
    calendarDevelopers: "Developer Guide",
    content: "Content",
    contentOverview: "Overview",
    contentEditing: "Writing & Organizing",
    contentDatabases: "Collections & Forms",
    contentSync: "Local Files & Sync",
    contentDevelopers: "Developer Guide",
    plans: "Plans",
    visualPlans: "Visual Plans",
    planReviewWorkflow: "Review & Comments",
    planAutomations: "Events & Automations",
    planLocalAndDesktop: "Local Files & Desktop",
    planDevelopers: "Developer Guide",
    appSkills: "App skills",
    turnIntoApp: "Turn Into App",
    prVisualRecap: "PR Visual Recap",
    planPluginMarketplace: "Plan Plugin & Marketplace",
    slides: "Slides",
    slidesOverview: "Overview",
    slidesFeatures: "Features",
    slidesAgent: "Talk to the Agent",
    slidesIntegrations: "Cross-App Use",
    slidesDevelopers: "Developer Guide",
    analytics: "Analytics",
    analyticsOverview: "Overview",
    analyticsDashboards: "Dashboards & Analyses",
    analyticsConnectors: "Connecting Data Sources",
    analyticsMonitoringAndSessions: "Monitoring & Session Replay",
    analyticsDevelopers: "Developer Guide",
    mail: "Mail",
    mailOverview: "Overview",
    mailAgent: "Talking to the Agent",
    mailInbox: "Inbox & Automations",
    mailDraftsAndQueue: "Drafts & Scheduling",
    mailDevelopers: "Developer Guide",
    clips: "Clips",
    clipsOverview: "Overview",
    clipsFeatures: "Features",
    clipsAgent: "Talk to the Agent",
    clipsIntegrations: "Cross-App Use",
    clipsDevelopers: "Developer Guide",
    clipsEmbed: "Embed Clips",
    assets: "Assets",
    assetsOverview: "Overview",
    assetsGeneration: "Generating & Refining",
    assetsPresets: "Presets",
    assetsIntegrations: "Cross-App Use",
    assetsDevelopers: "Developer Guide",
    design: "Design",
    designOverview: "Overview",
    designFeatures: "Features",
    designAgent: "Talk to the Agent",
    designIntegrations: "Cross-App Use",
    designDevelopers: "Developer Guide",
    dispatchOverview: "Overview",
    dispatchFeatures: "Features",
    dispatchAgent: "Talk to the Agent",
    dispatchIntegrations: "Cross-App Use",
    dispatchDevelopers: "Developer Guide",
    dispatchReference: "Action & Data Reference",
    forms: "Forms",
    formsOverview: "Overview",
    formsFeatures: "Features",
    formsAgent: "Talk to the Agent",
    formsIntegrations: "Cross-App Use",
    formsDevelopers: "Developer Guide",
    onThisPage: "On this page",
    apps: "Apps",
    sections: "Sections",
    sourcesAndGrading: "Sources and grading",
    license: "License",
    credits: "Credits",
    relatedGuides: "Related guides",
    appReview: "{{app}} review",
    relatedLinks: "Related links",
  },
  desktopHome: {
    title: "Apps that {{word}} to every person.",
    word: "adapt",
    intro:
      "Install free, open-source apps and change them with your own AI agent, or with mods from the community.",
    explore: "Explore apps",
    heroVideo:
      "Agent-Native Desktop with Apps & Mods open beside an agent chat",
    frictionTitle: "Make it yours. Keep it up to date.",
    frictionBody:
      "AI agents can edit the code, but the setup, builds, and updates are still on you.",
    onYourOwn: "On your own",
    withAgentNative: "With Agent-Native",
    routeStart: "Open-source app",
    routeEnd: "Your custom app",
    clone: "Clone",
    setUp: "Set up",
    edit: "Edit",
    build: "Build",
    debug: "Debug",
    rebuild: "Rebuild",
    update: "Update",
    pick: "Pick",
    prompt: "Prompt",
    use: "Use",
    appsTitle: "Install free, infinitely customizable apps.",
    appsBody: "Sketch a design, edit photos, write code or browse the web.",
    benchmarksBody:
      "Not sure which to pick? Benchmark and compare open source apps here.",
    benchmarksLink: "See the benchmarks",
    subscriptionTitle: "Use your existing subscription",
    subscriptionBody:
      "Use your ChatGPT plan with Codex or your Claude plan with Claude Code. Agent-Native also works with Antigravity, Muse Code, Grok Build, OpenCode, and more.",
    changeTitle: "Ask your agent for a change",
    changeBody:
      "Describe what you want in plain language. Your agent makes the change right in the app.",
    changeVideo: "An agent changes {{app}} from a chat request",
    modsTitle: "Install mods from the community",
    modsBody:
      "A mod is a change someone made and shared. Get one in a click, or share your own.",
    browseMods: "Browse all mods",
    modVideo: "A community mod is installed in {{app}}",
    agentTitle: "One agent across all your apps",
    agentBody:
      "Your agent reads from one app and acts in another. No copying or pasting.",
    agentVideo: "One agent reads from one app and acts in another",
    pauseFilm: "Pause animation",
    playFilm: "Play animation",
    endTitle: "Make every app yours",
    endBody: "Because no two people use an app the same way.",
    source: "Agent-Native Desktop is {{link}}.",
    sourceLink: "free and open source",
  },
  speed: {
    timedApart:
      "{{app}} and {{original}} were timed in separate tests, so their speed grades can’t be compared directly.",
    stepsOnly:
      "These times cover only the steps shown. Small differences may reflect background activity.",
    linkedTests:
      "{{shared}} ran in two tests, and we used it to put {{extra}} on the same scale as the {{other}} test. This assumes {{extra}} and {{shared}} would differ by as much on those jobs.",
    separateTests:
      "{{shared}} appears in two comparisons. Its grade comes from the {{other}} test. {{extra}}’s grade comes from a separate test against {{shared}}.",
    timedVersion:
      "The {{app}} times are for {{timed}}. We haven’t timed {{checked}}, the version most of this page covers.",
    timedMacDocs:
      "We timed {{app}} {{timed}} on a Mac. Most other checks on this page come from its {{checked}} documentation.",
    lightroomClassicTimed:
      "We timed Lightroom Classic, the desktop app covered by the same Adobe plan. The newer Lightroom app wasn’t timed, because it opens the signed-in account’s own library. Lightroom Classic’s speed grade counts toward Lightroom’s overall score.",
    lightroomClassicGrade:
      "darktable earned a C, and Lightroom Classic, RawTherapee and LightCraft a D. darktable was quickest at brightening the photos, and Lightroom Classic at exporting them. Lightroom Classic took the longest to show a new folder, RawTherapee the longest to brighten the photos, and LightCraft by far the longest to export them.",
    designAppsTimed:
      "We timed FigCraft, OpenPencil and our own Agent-Native Design on simple made-up drawings. Your own files may behave differently. FigCraft and Design ran from the test Mac, so their times exclude loading the app.",
    taskAppsTimed:
      "We timed Super Productivity and Vikunja in Chrome on the same Mac with 3,000 tasks. Todoist limits each project to 300 open tasks.",
    whiteboardAppsTimed:
      "We tested local copies of tldraw and Excalidraw inside our own test pages, with 3,240 seats per chart. AFFiNE wasn’t in this test.",
    drawioTimed:
      "draw.io got a B, just short of an A. It scored 89.9, and an A starts at 90. Leaving out one round at a time gave scores from 89.79 to 90.15. That’s right on the line between B and A. We graded draw.io against Excalidraw on eight seating charts with 3,240 seats each. Both editors ran locally and offline. Lucidchart wasn’t in this test. Excalidraw’s A comes from the separate test with tldraw.",
    noteAudioCheck:
      "Audacity’s A is uncertain. These grades come from separate Macs of the same model. A December 31 check of all three apps on one Mac put Audacity at B (89.0, against 92.8 here). An unrelated text recognition job ran through all five rounds of that check, averaging about one processor core, with an unknown effect. The published grades are unchanged.",
    noteHalfSizeRecordings:
      "For Final Cut Pro, Kdenlive, FilmCraft and Shotcut, half-size recordings may have missed small changes at the end of opening and jumping, so their speed grades may change.",
    mailAppsTimed:
      "Our speed grades for MailCraft and Thunderbird compare those two apps only, on Linux, with 100,000 made-up messages. We timed MailCraft’s desktop app on Linux. Outlook wasn’t in that test.",
  },
  grades: {
    noScores: "These apps have no score in this comparison.",
    seeResults: "See the editing results",
    notGradedWeighted:
      "Not graded: {{columns}}. This score is a weighted average of its other grades.",
    app: "App",
    tableLabel: "Grades for each app",
    about: "About these grades",
    notGraded: "Not graded",
    howWeGrade: "How we grade",
    price: "Price",
    customization: "Customization",
    levelFullSource: "Full source",
    levelExtensions: "Extensions",
    levelSettings: "Settings",
    fileCount: "{{passed}} of {{total}} files",
    dueDateCount: "{{passed}} of {{total}} tasks kept the right due date",
    folderCopyCount: "{{passed}} of {{total}} folder copies matched Finder",
    folderZipCount:
      "{{passed}} of {{total}} folder copies and ZIP jobs matched Finder",
    saveProjectCount: "{{passed}} of {{total}} projects, save fidelity only",
    openFormatCount: "{{passed}} of {{total}} · opening {{format}} files only",
    otherFormatCount:
      "{{passed}} of {{total}} different {{format}} files, opening only",
    themeColorCount: "{{passed}} of {{total}} themes, saved colors only",
    chatJsonCount: "{{passed}} of {{total}} chats, JSON import only",
    blankLineCount:
      "{{passed}} of {{total}} projects, exact blank-line saves only",
    skillFileCount: "{{passed}} of {{total}} skill files, opening only",
    markdownTextCount: "{{passed}} of {{total}} Markdown files, text only",
    markdownIndexCount: "{{passed}} of {{total}} Markdown files, indexing only",
    separateFileTest:
      "This separate test doesn’t count toward Overall or the rankings.",
    quickTake: "Quick take",
    bookmarkCount: "{{passed}} of {{total}} bookmarks",
    importAfterEffectsHyperFrames:
      "HyperFrames can’t open After Effects projects (.aep).",
    importPremiereProFilmCraft:
      "FilmCraft’s web edition doesn’t support Premiere Pro projects (.prproj).",
    importPremiereProKdenlive:
      "Kdenlive on Mac doesn’t support opening Premiere Pro project files (.prproj) directly.",
    importPremiereProShotcut: "This app can’t open Premiere Pro projects.",
    importCapcutFilmCraft:
      "FilmCraft’s web edition can’t open CapCut projects.",
    importCapcutKdenlive:
      "Kdenlive can’t open CapCut projects as editable timelines.",
    importCapcutShotcut: "This app can’t open CapCut projects.",
    importFinalCutProKdenlive: "This app can’t open Final Cut Pro projects.",
    importTldrawExcalidraw: "This app can’t open tldraw files.",
    importPowerpointOpenSlide: "This app can’t open PowerPoint files.",
    importOmnigraffleExcalidraw: "This app can’t open OmniGraffle files.",
    importOmnigraffleGraphvizOnline:
      "This app can’t open OmniGraffle files because the editor expects DOT text. Both .graffle files we tried gave a syntax error.",
    importAbletonLiveopenDAW: "This app can’t open Ableton Live Sets.",
    importSubstance3dDesignerMaterialMaker:
      "This app can’t open Substance 3D Designer projects.",
    importAppleNotesMemos: "Memos can’t import Apple Notes Markdown files.",
    importGmailAgentNativeMail:
      "Agent-Native Mail has no way to open mail files (.eml or .mbox).",
    importTodoistSuperProductivity:
      "Super Productivity in Agent-Native can’t import Todoist CSV files or open the Todoist importer. The maker’s Mac app imported our tasks and kept their dates.",
    importAmplitudeUmami: "Umami has no way to import Amplitude events.",
    oneNoteImportUnavailable:
      "NoteCraft in Agent-Native couldn’t import OneNote files.",
    noImport: "Opening only · no import",
    overallBreakdown: "How {{app}}’s overall grade adds up",
    scoreBreakdown: "How {{app}}’s score adds up for now",
    gradeWeight: "{{n}}% of the grade",
    scoreWeight: "{{n}}% of the score",
    importChecks: "{{passed}} of {{total}} import checks",
    amplitudeImport:
      "PostHog imported all 10 events and 5 users and passed 248 property checks, but all 10 events showed the importer’s OS version instead of the visitor’s.",
    openingCount: "{{passed}} of {{total}} files, opening only",
    otherFilesCount: "{{passed}} of {{total}} different files, opening only",
    notYetGraded: "Not yet graded",
    noLongerAvailable: "No longer available",
    doesNotApply: "Doesn’t apply",
    native: "Native",
    nativeNote: "This is {{app}}’s own format, so there’s nothing to grade.",
    weightedOther:
      "{{app}}: Overall is a weighted average of the other grades.",
    borderline: "borderline",
    borderlineNote:
      "{{column}} ({{app}}): This grade is borderline. The score runs from {{low}} to {{high}} with one round left out.",
    roundOmitted: "with one round left out",
    rangeTo: "to",
  },
  reviewMods: {
    further: "Customize {{name}} further",
    across: "Customize these apps",
    agent:
      "With Agent-Native, you can customize {{name}} by prompting your agent or applying community mods.",
    prompt:
      "In Mods, choose **Make a mod** and tell your agent what you want to change and where it should appear.",
    more: "More mods",
    filter: "Filter mods by app",
    modsTitle: "Mods",
    seeAllMods: "See all mods",
    whatAreMods: "What are mods?",
    modIntroTarget:
      "Describe what you want to **add or change** in {{name}}, and Agent-Native will build a mod for you. You can also **install a community mod** below.",
    modIntroExisting: "**Add features** with community mods in Agent-Native.",
    modIntroPaused: "Mods run in Agent-Native.",
    modIntroUnavailable:
      "Describe a feature you want to **add to {{name}}** in Agent-Native. The mods below aren’t available to install yet.",
  },
  guideSections: {
    switchHeading: "What can I bring with me from {{from}} to {{apps}}?",
    chartScale:
      "Each chart has its own scale, so compare the numbers and not the height of the bars. “Usually” means the middle count among the weeks or months that had any.",
    downloadMeasurements: "Download {{count}} measurements (CSV)",
    publisherImage: "Image from the publisher",
    appWithMod: "{{app}} with the {{mod}} mod",
    moreHighlightsOne: "{{count}} more user report highlight",
    moreHighlightsOther: "{{count}} more user report highlights",
    whatPeopleLike: "What people like",
    whatPeopleDislike: "What people dislike",
    faqs: "FAQs",
    sourcePrefix: "Source: ",
    sourcesPrefix: "Sources: ",
    sourceLink: "source",
    performanceTitle: "Performance",
    shorterBarsFaster: "Shorter bars are faster",
    medianShorterBarsFaster: "Median time · Shorter bars are faster",
    howWeTimed: "How we timed it",
    showAllTimings: "Show all timings",
    hideTimings: "Hide timings",
    speedByTask: "Speed by task",
    roundOne: "{{count}} round",
    roundOther: "{{count}} rounds",
    activeDevelopment: "Active development",
    howWeGradeDevelopment: "How we grade development",
    dataAndMethod: "Data and method",
    moreTasks: "More tasks",
    performanceComparison: "Performance comparison",
    methodology: "Methodology",
    testSetup: "Test setup, code and results",
    testDetails: "Test details",
    updatedMonth: "Last updated {{month}}",
    excelSample:
      "Graded on 20 workbooks published by other people. Two of the 20 are sample files that a software library keeps for its own tests.",
    univerExcel:
      "The free edition can’t open or save Excel files. Its maker sells that as part of the paid version, and we found no way to do it in the app’s menus.",
    univerSheets:
      "The free edition can’t open or save Excel files, including ones you download from Google Sheets. Its maker sells that as part of the paid version, and we found no way to do it in the app’s menus.",
    sheetsSample:
      "The grade covers opening Excel workbooks with the right contents. It doesn’t cover charts, pictures, colors or saving changes back to Google Sheets.",
    developmentRule:
      "Open source apps: We look at the code merged in the last 26 weeks, or since the app started if it’s newer. 60% of the grade is how much real work landed: merged pull requests and direct changes, each counted once. 40% is how many weeks had some. Bots, generated files, translations and tiny edits don’t count. Closed source apps: We count the real improvements the maker announced from December 2025 to November 2026. 60% of the grade is how many there were, with full marks at 12. 40% is how many months had one, with full marks at six. A month with only documented fixes counts half.",
    developmentLimits:
      "For open source apps, a change to 100 or more lines of code counts as one, and a change to 10 to 99 lines as half. One week counts for at most 20. For closed source apps, one yearly update with nothing else can’t get above a C. An app that has ended or released nothing gets an F. An app we haven’t finished counting keeps its earlier grade.",
  },
  gradePreview: {
    takeaway: {
      weekAll: "The code changes every week.",
      weekNew: "The code has changed every week since it started.",
      weekAlmost: "The code changes almost every week.",
      weekMost: "The code changes most weeks.",
      weekHalf: "The code changes in about half the weeks.",
      weekRare: "The code changes only now and then.",
      weekFew: "The code changed in only {{busy}} of {{total}} weeks.",
      weekNone: "No counted changes landed in these {{total}} weeks.",
      monthAll:
        "Improvements came every month, usually about {{usual}} a month.",
      monthAllLeast:
        "Improvements came every month, usually {{usual}} or more a month.",
      monthEvery: "Improvements came every month.",
      monthSome:
        "Improvements came in {{busy}} of {{total}} months, usually about {{usual}} in each.",
      monthSomeLeast:
        "Improvements came in at least {{busy}} of {{total}} months, usually {{usual}} or more in each.",
      monthFew: "Improvements came in only {{busy}} of {{total}} months.",
      monthLeast: "Improvements came in at least {{busy}} of {{total}} months.",
      monthGaps:
        "We found {{found}} improvements in {{busy}} of {{total}} months. We couldn’t read {{unread}} of the months, so there may be more.",
      monthFixes: "Only fixes came out, no improvements.",
      monthNone: "No improvements were announced in these {{total}} months.",
      monthUnread: "We found no improvements in the months we could read.",
    },
    week: "Counted changes per week",
    month: "Improvements announced per month",
    weekScale: "Tallest bar: {{count}} a week",
    monthScale: "Tallest bar: {{count}} a month",
    changes: "Counted changes",
    improvements: "Improvements",
    notRead: "We couldn’t read this month",
    notReadKey: "Months we couldn’t read",
    unread: "{{date}}: we couldn’t read this month",
    activity: {
      fromChangeLog:
        "draw.io publishes each release as one code change, so we count the improvements in its change log.",
      shipsVsCode:
        "This app ships Microsoft’s open-source VS Code editor, so we count the work done there.",
      fromNotes:
        "ONLYOFFICE publishes its code in batches, so we count the improvements in its release notes.",
      pullRequests:
        "Pull requests merged in the same weeks: {{merged}}. Opened: {{opened}}.",
      newApp:
        "This app is newer than 26 weeks, so we count every full week since it started.",
      fixMonths: "Months with only fixes: {{months}}.",
      open: "Changes counted: {{changes}}. Weeks with at least one: {{busy}} out of {{weeks}}.",
      closed:
        "Improvements announced from December 2025 to November 2026: {{count}}. Months with one: {{months}}.",
      closedAtLeast:
        "Improvements announced from December 2025 to November 2026: at least {{count}}. Months with one: at least {{months}}.",
      fixOnly: "Only fixes came out from December 2025 to November 2026.",
      ended: "It shut down on {{date}}.",
      nothing: "Nothing came out from December 2025 to November 2026.",
      kept: "We haven’t finished counting its recent work, so it keeps its earlier grade.",
      uncounted: "We haven’t counted {{app}}’s recent work yet.",
    },
    weekOf: "Week of {{date}}. Counted changes: {{count}}",
    inMonth: "{{date}}. Improvements: {{count}}",
    similarScores:
      "Very different counts can earn similar scores. Past a certain amount, more changes or improvements add nothing, and steady work counts too.",
    weeklyChanges: "Counted changes per week, {{from}} to {{to}}.",
    can: "What {{app}} can do",
    half: "Partial support or a mod counts as half.",
    share:
      "A grade needs 3 firsthand reports. Fewer than 10 is a small sample. Mixed reports count half.",
    noFeatures:
      "We haven’t checked enough of {{app}}’s features to grade them.",
    noFiles: "{{app}} has no file grade.",
    untested:
      "We compare the others with {{app}}. We haven’t tested the copies it saves, so it has no grade of its own.",
    tested: "We tested it with {{format}} files.",
    noTimes: "{{app}} has no speed grade.",
    separateTimes: "{{app}}’s speed grade comes from a separate test.",
    separateWith: "{{app}} was timed in a separate test with {{others}}.",
    times: "How long each task took",
    faster: "Lower is faster.",
    fewReports: "A grade needs 3 reports.",
    reports: "What people say about {{app}}",
    gone: "{{app}} is no longer available, so it has no overall score.",
    goFeatures: "See the features table",
    goCompatibility: "See the file tests",
    goPerformance: "See the speed tests",
    goDevelopment: "See active development",
    goFeedback: "See what people say",
    fileTestPhotoshop:
      "{{passed}} of {{total}} published templates looked right in the app and again in Photoshop after saving.",
    fileTestVsCode:
      "{{passed}} of {{total}} extensions we looked for were available.",
    importChecksSentence: "{{passed}} of {{total}} import checks.",
    openingOnlySentence: "{{passed}} of {{total}} files, opening only.",
    fileSampleNote:
      "A grade needs 10 files with clear results. Small samples are less certain.",
    reportPositive: "positive",
    reportMixed: "mixed",
    reportNegative: "negative",
    feedbackShare: "{{total}} reports ({{pct}}% positive)",
    feedbackOneReport: "1 report",
    feedbackNoReports: "No public reports yet",
    borderlineRange:
      "This grade is borderline. The score runs from {{low}} to {{high}} with one round left out.",
    partlyTested: "{{done}}% tested.",
    theGood: "The good",
    theBad: "The bad",
  },
  col: {
    overall: "Overall",
    features: "Features",
    compatibility: "Compatibility",
    performance: "Performance",
    userFeedback: "User feedback",
    development: "Development",
    rawSupport: "RAW support",
  },
  status: {
    notTested: "Not tested",
    notGraded: "Not graded",
    notCompared: "Not compared",
    cantTestYet: "Can’t test yet",
    tooFewReports: "Too few reports",
    notEnoughReviews: "Not enough reviews yet",
    new: "New",
    noDatedReleases: "No dated releases",
    couldntCheck: "Couldn’t check",
    doesNotApply: "Doesn’t apply",
    noLongerAvailable: "No longer available",
  },
  section: {
    interface: "The apps",
    matrix: "Features",
    fileCompatibility: "Compatibility",
    performance: "Performance",
    workflows: "What’s it like to use?",
    prices: "Price",
    reports: "User feedback",
    development: "Development",
    customization: "Customization",
    editorMods: "Mods",
    mods: "Mods",
    recommendation: "Should you switch?",
    questions: "FAQs",
    scoring: "How we grade",
  },
  prices: {
    heading: "What does it cost?",
    free: "Free",
    freeTier: "Free tier",
    freeNonCommercial: "Free for non-commercial use",
    freeAppHosted: "Free app, 10 GB hosted free",
    freeAppAi: "Free app, AI may cost extra",
    freeServerExtra: "Free software, server extra",
    includedWithMac: "Included with Mac",
    unavailable: "Unavailable",
    perMonth: "{{price}}/mo",
    perYear: "{{price}}/yr",
    once: "{{price}} once",
  },
  features: {
    gradedCount:
      "Features counted toward the grade: {{core}}. Additional features shown for reference: {{extra}}.",
    showAllFeatures: "Show all {{count}} features",
    showAllTasks: "Show all {{count}} tasks",
    heading: "Feature comparison",
    feature: "Feature",
    supported: "Supported",
    partial: "Partial",
    unavailable: "Unavailable",
    unverified: "Unverified",
    withMod: "With a mod",
    showSummary: "Show summary",
    seeFullReport: "See all features",
    permalink: "Link to this feature",
    scroll: "Swipe across the table to see all the apps.",
    method: "How we check feature support",
    diagramTests: "Diagram library results",
    handsOn: "Hands-on",
    source: "Source",
    mod: "Mod",
    additionalHeading: "Additional features",
    showFirstFeatures: "Show first {{limit}} features",
    showFirstTasks: "Show first {{limit}} tasks",
  },
  psdFidelity: {
    seeAll: "See all {{summary}}",
    resultFiles: "{{count}} files and results",
    viewSourceFile: "View source file",
    sample: "Choose a sample file",
    psdHeading: "PSD compatibility",
    exampleScope:
      "Compare the color of the dust clouds in this separate example, a layered photo of the Omega Nebula.",
    omegaName: "Omega Nebula",
    omegaSourceLabel: "Download the Hubble project",
    omegaResultText:
      "Hiding the adjustment on the red exposure turned the warm dust clouds blue in both editors.",
    omegaOriginal: "Original",
    omegaPhotoCraftMac: "PhotoCraft for Mac",
    templateMethod:
      "The templates are free Photoshop files from two design sites. The apps were PhotoCraft’s web edition 0.24.6 and Compositor 1.9.5. We compared how each template looked in the app and in Photoshop. Then we made one edit in the app, saved a PSD and compared it in Photoshop with the same edit made there. A script checked that each edit was there. Two AI reviewers compared the pictures without knowing which app made them. When they disagreed, a third one decided. We’d planned 20 templates, but only 19 passed our checks. One download was larger than our usual 100 MB limit. After others had dropped out, we raised the limit to 250 MB to include it. Main problems in the templates that failed in PhotoCraft: texture, shine or shading that was missing or flatter when the file opened (3). In all three, the saved copy looked right in Photoshop. Main problems in the templates that failed in Compositor: texture, light or shading that was missing or flatter (7) and clearly different colors (2).",
    gradeLabel:
      "PhotoCraft passed 17 of the 22 files eligible for comparison. Compositor passed nine. Five of those nine came back less editable: a color adjustment was dropped, or Smart Objects, shapes or fill layers became plain pixels. These {{total}} small sample files don’t count toward a grade.",
    soloGrade:
      "These {{total}} small sample files don’t count toward a grade. Hue and saturation changes can still look different in Photoshop.",
    soloHandoff:
      "All 26 PhotoCraft PSDs reopened in Photoshop with their layers. The only edit was an empty layer, so these results don’t cover changes to masks, text or filters.",
    handoff: "How the two Mac apps compare",
    existing:
      "All 26 files saved in PhotoCraft reopened in Photoshop. The only edit was an empty layer. Patterns and Hue/Saturation adjustments could still shift colors.",
    breakdown: "Color differences across {{total}} PSDs",
    uncounted: "These results don’t cover 32-bit images or artboards.",
    identical: "Identical",
    accepted: "Small differences",
    outside: "Larger differences",
    psdGrade: "PhotoCraft · Max difference",
    compositorPsdGrade: "Compositor · Max difference",
    pass: "Pass",
    fail: "Fail",
    unscored: "Not compared",
    rejected: "Rejected",
    exact: "Exact",
    sizeDiffers: "Size differs",
    bitDepth: "{{depth}}-bit",
    gradeMethod: "How we checked these files",
    compareCode: "Pixel comparison code",
    comparison:
      "A PSD can look right and still be harder to edit. For a pass, the picture had to look right in both editors and keep an added layer when it returned to Photoshop.",
    compositor:
      "Compositor couldn’t open the three 32-bit files. It warned about most changes, skipped Brightness/Contrast, Exposure, Invert and Threshold layers and showed no visible effect for Curves.",
    posterScope:
      "In separate examples, Compositor 2.1.1 changed the nebula’s colors and clipped the city name, while 1.9.5 turned a poster headline into pixels on export. We used PhotoCraft’s Mac app for the city name, mask, cutout and brush comparisons.",
    sampleScope:
      "Each of the 26 open-source samples isolates one feature, so these results don’t tell us how large projects open. Our only edit in PhotoCraft 0.24.6 or Compositor 2.1.1 for Mac was an empty layer, so we didn’t test changes to masks, text or filters.",
    exclusions:
      "Three 32-bit files needed a different color comparison, and one artboard exported at different sizes. We excluded those four.",
    photoshopMisses:
      "In the original PhotoCraft test, about one pixel in ten exceeded the limit on patterns and Hue/Saturation. The other three misses involved masks, clipping and blending. When we retested the Hue/Saturation file in Agent-Native Desktop 0.2.2541, the share of pixels more than eight levels off Photoshop’s saved image fell from 10.25% to 2.33%. Colors on the left still differed.",
    omegaResult:
      "With the red exposure adjustment hidden, the Omega Nebula exports from Photoshop and PhotoCraft on Mac differed by at most six levels per color channel.",
    thresholdKey:
      "The number under Pass or Fail shows the larger color difference, either in the app or back in Photoshop after saving. These samples are separate from the artwork above.",
    psdMethod:
      "We compared the red, green and blue values of every pixel on a scale of 0 to 255. The percentages below show how much of PhotoCraft’s export differed by more than eight levels in any channel.",
    compositorCopies:
      "Compositor 2.1.1 opened 23 of the same 26 files, skipping Brightness/Contrast, Exposure, Invert and Threshold layers and showing no effect for Curves. We didn’t save copies that already looked wrong.",
    psdFile: "Source PSD",
    threshold: "PhotoCraft · Area outside tolerance",
    whatWeChecked: "What we checked",
    switchHeading: "What can I bring with me from Photoshop to {{apps}}?",
    switchOr: "{{a}} or {{b}}",
    switchBring: "What you bring",
    switchLead:
      "**Check shadows, texture and shine first.** Neither PhotoCraft nor Compositor matches every Photoshop effect.",
    switchRowTemplates: "Photoshop templates",
    switchLookedRight: "{{passed}} of {{total}} looked right",
    switchRowLayer: "Moving or hiding one layer in them",
    switchKeptEditable: "Kept, still editable",
    switchKeptLessEditable: "Kept, but less editable",
    switchRow32Bit: "32-bit PSDs",
    switchOpenedSmall: "Opened our small test file",
    switchDidntOpen: "Didn’t open",
    switchNoteWebSamples:
      "**Most colors match or come close.** A few of our small sample files looked clearly different, so check any color you can’t afford to get wrong. ",
    switchNoteResultsLink: "Results",
    switchNoteBackInPs:
      "**A file can look different in PhotoCraft and still look right back in Photoshop.** Check your own edits there before you send a file back. ",
    switchNoteBackInPsLink: "Files back in Photoshop",
    photoshopVerdict:
      "**Choose PhotoCraft for familiar layers and shortcuts.** You can send a layered PSD back for revisions, but check it in Photoshop first.\n\nChoose Compositor for quick edits on a Mac if you prefer a simpler workspace and usually deliver a finished image. Pick GIMP for filters and scripting.\n\nKeep Photoshop when a client needs every part of a PSD to stay editable or your team depends on plug-ins, actions or reusable Smart Object mockups.",
    furtherReading: "Further reading",
    viewSources: "View sources",
    hideSources: "Hide sources",
    voiceLabel: "A business card mockup in both editors",
    voiceBody:
      "In Polygonus’s test, Photoshop CC 2015 could still edit the type and Smart Objects after PhotoCraft saved the file. Editing the text inside PhotoCraft 0.23.1 reset its styling.",
    source0: "PhotoCraft’s PSD compatibility tests",
    source1: "PhotoCraft’s plug-in and format gaps",
    source2: "Photoshop reopen test with PhotoCraft 0.15.1",
    source3: "Adobe’s guide to Smart Objects",
    source4: "Photoshop batch processing",
    source5: "Adobe plans and pricing",
  },
};

type PluralKey =
  `${string}_${"zero" | "one" | "two" | "few" | "many" | "other"}`;

/** Locales supply only the plural categories their language uses. */
type LocalizedPlurals<T> = {
  [K in keyof T as K extends PluralKey ? never : K]: T[K];
} & Record<PluralKey, string>;

export type PluralLocaleMessages = Omit<
  typeof enUS,
  "siteContent" | "store"
> & {
  siteContent: LocalizedPlurals<typeof enUS.siteContent>;
  store: typeof enUS.store & Record<PluralKey, string>;
};

export default enUS;
