// English editorial edition. Other locales use the translated Store listing.
export const appDescriptions: Partial<Record<string, readonly string[]>> = {
  excalidraw: [
    "Excalidraw is a shared whiteboard for sketches, flowcharts and wireframes. Its hand-drawn lines give even a neatly organized diagram the feel of a work in progress.",
    "That roughness is useful in a design review. Teammates can draw over a screen, suggest a different path or move a whole section while everyone watches. You can keep an editable copy of the board after the session ends.",
  ],
  openpencil: [
    "OpenPencil is a design editor that opens Figma files on your computer. You can explore a new direction in a local copy while your team keeps working in the original.",
    "Try a longer label on a button and use auto layout to let the button grow with the text. You can give the same button several states and share colors and spacing across the design.",
    "Get installs the web edition. Check pictures and text in Figma before handing the file back, since they can look different or go missing. If your team relies on Figma’s cloud libraries, keep the shared file in Figma.",
  ],
  photocraft: [
    "PhotoCraft is a free, open-source photo editor for retouching portraits, combining photos and designing graphics. Its layers keep photos, text and artwork separate, so you can change one part of a composition without rebuilding the rest.",
    "Give a portrait a softer look, bring detail back into a landscape or create a series of posters with the same artwork and different headlines. PhotoCraft gives you control over everything from the color of the whole image to the edge of a single mask.",
    "PhotoCraft is in early alpha. Save often and keep your original PSDs, because some files look different in PhotoCraft than in Photoshop.",
  ],
  figcraft: [
    "FigCraft is a free, open-source design tool for websites and apps. Lay out a whole page on one canvas, and use auto layout to keep photos, headings and buttons evenly spaced as the content changes.",
    "Say you’re designing a travel page. Give each trip its own card, turn on wrapping, then narrow the page to see the cards fall into fewer columns. Make the Book button a component, and a new color on the main one reaches every copy.",
    "FigCraft works offline, and you can start without an account. Keep your original Figma files, because some designs look different in FigCraft than in Figma.",
  ],
  hyperframes: [
    "HyperFrames is a free, open-source tool that turns web pages into videos. You combine footage, sound and captions with graphics built in HTML, CSS and JavaScript, or ask an AI agent to make the changes.",
    "It’s at its best with a video you make again and again. Build a weekly sales chart once, put in the new figures and render it again. The numbers and bars change while the layout stays put.",
    "Plan to export from the command line, which needs FFmpeg and a browser. MP4 export can fail in the editor that Get installs. HyperFrames can’t open After Effects projects.",
  ],
  t3: [
    "T3 Code keeps your coding agent’s conversation beside the project files and Git changes. You can follow a change as the agent works and check how the result compares with your request.",
    "Try describing a bug and asking the agent to trace the behavior through the project. Read the relevant files alongside its explanation, then ask for a fix and review the changes before you commit. You can also answer an agent from your phone.",
    "T3 Code is still a beta. The desktop app is free, but agent subscriptions are separate. There’s no hosted version, so agents stop when your computer does. Two agents can edit the same files by default. To keep them apart, give a job its own copy of the project.",
  ],
  appflowy: [
    "AppFlowy brings documents and databases together on your Mac. You can work locally without setting up an account or a server.",
    "Keep meeting notes on a project page and track decisions, owners and deadlines in a database. You can save the notes as Markdown and the table as a CSV file.",
    "Check deadlines after importing a CSV file. Dates can appear a day early on a Mac set to US Pacific time. Keep separate copies of your databases and attachments when exporting notes. Forms and timelines require an account, and a timeline in AppFlowy’s cloud also requires Pro.",
  ],
  opencode: [
    "OpenCode is a coding agent that lets you bring your own AI provider. Point it at a folder, describe the change you want and follow the work in a session you can return to later. Different helpers can run different models, including a model on your own computer or free models to start.",
    "Before you give it a job, check your project instructions. If a folder has both CLAUDE.md and AGENTS.md, OpenCode gives AGENTS.md priority. When permission rules overlap, the last match wins. Set separate rules for file edits and shell commands if you want to approve both.",
    "Start with a small change, especially if you use a local model. Some developers say those can stall halfway through a job.",
  ],
  drawdb: [
    "drawDB is a free, open-source diagram editor for planning a database. Draw tables on a canvas or start with the SQL that creates them.",
    "For an online shop, link each order to a customer, then add a table for the items in each order. Inspect the SQL that drawDB generates to see how the tables fit together.",
    "You can work without an account. Your diagrams stay in this Agent-Native Desktop profile, so export a copy before switching computers. Editing together in real time requires a paid plan.",
  ],
  zen: [
    "Zen is a free browser built on Firefox that keeps each project’s tabs in its own workspace. Put a reference beside your draft in Split View, with up to four pages in one window, or open a link in Glance for a quick look without losing your place.",
    "Zen offers to install the full uBlock Origin during setup, preselected when available. Each workspace can have its own container, so work and personal sign-ins stay apart while the spaces share your history and extensions.",
    "Zen uses Firefox add-ons instead of Chrome extensions. There’s no Zen phone app, but Firefox on your phone can share bookmarks, passwords and history through the same Mozilla account. Streaming sites had trouble in the version we reviewed. Newer versions have a fix, which we haven’t tested.",
  ],
  dbeaver: [
    "DBeaver Community is a free, open-source SQL editor for working with several databases in one window. You can browse tables, run queries and move data between PostgreSQL, MySQL, SQLite and other databases.",
    "To find a customer’s orders in an unfamiliar database, open the diagram and follow the line between the two tables. It shows which columns to join. If you spot a mistake in a row, you can preview the SQL for your edit before you save it.",
    "Agent-Native opens DBeaver in a separate workspace, so your existing connections stay untouched. Charts of query results require a paid edition.",
  ],
  audacity: [
    "Audacity is a free, open-source audio editor for cleaning up and cutting speech. It suits podcasts, voice-overs and interviews with one or two voices.",
    "Say an interview has a fan humming behind it. Pick a few seconds of the fan on its own and noise reduction uses them to clean the rest. Then cut the rambling answers, dip the music under the introduction and export an MP3.",
    "This edition needs a Mac with Apple silicon, and outside plug-ins and cloud sharing are off. If you want to record with a microphone, use the download from Audacity’s site, because we haven’t confirmed recording here. Keep a backup of older projects, since Audacity 3 can’t open them once version 4 has converted them.",
  ],
  clips: [
    "Agent-Native Clips is a free, open-source screen recorder for walkthroughs, demos and feedback. Record your screen, stop and send a link. Teammates can watch when it suits them.",
    "Say a customer can’t find a setting. Record yourself opening it, trim the slow start and send the page. They can react or leave a comment at the exact moment they got lost.",
    "Clips is in beta, and you connect storage for your videos yourself. New recordings are public by default, so change that setting before you share anything private. On Linux, Clips can’t capture the computer’s own sound.",
  ],
  effectcraft: [
    "EffectCraft is a free, open-source app for motion graphics and visual effects. Stack video, artwork and type in layers, then use keyframes to decide when each one moves.",
    "Try an opening title for your channel. Slide the name in, let the logo follow half a second later and use the Graph Editor to ease both to a gentle stop.",
    "EffectCraft is an alpha, and its makers don’t recommend it for client work yet. Get installs the web edition, where H.264 export can fail, so choose ProRes if that happens. After Effects plug-ins and .ffx presets won’t run.",
  ],
  filmcraft: [
    "FilmCraft is a free, open-source video editor with your source clip, your cut and the timeline all in view. If you’ve used Premiere Pro, the layout and trim tools should look familiar.",
    "Start with an interview. Cut the pauses, cover the joins with supporting footage and lay music underneath. Then import an SRT file for the captions.",
    "FilmCraft is an alpha, so try a short video and keep copies before you take on paid work. Get installs the web edition, which can’t open Premiere projects directly. Its 4K exports can stop partway, so leave time to try again.",
  ],
  helio: [
    "Helio is a free, open-source app for writing melodies and chords. Every part shares one note grid, so you can see how the tune moves against the bass.",
    "Pick a scale and its rows light up, which makes a wrong note easy to spot. Sketch a verse, save that version, then try a bolder ending. You can always go back to the first one.",
    "Helio works with notes, so you’ll need another app to record a voice or guitar and mix the song. This edition needs a Mac with Apple silicon.",
  ],
  musescore: [
    "MuseScore Studio is free, open-source software for writing sheet music, from a song for one instrument to a full orchestral score. You can hear each note as you enter it, so a wrong pitch stands out early.",
    "Say you’re arranging a piece for a school orchestra. Write the full score and every player gets a linked part in its own tab, ready to check and print or save as a PDF.",
    "Look over page turns and expression marks before you print, especially in a score you’ve imported. MuseScore Studio can’t open Sibelius files directly, so export those as MusicXML first. This edition needs a Mac with Apple silicon.",
  ],
  opendaw: [
    "openDAW is a free, open-source music studio with its own drums, synths and effects. Build a beat, write a melody in the piano roll and arrange the parts into a song.",
    "Try two bass lines against the same drum pattern. Keep each idea as a clip, launch them in groups and decide which one belongs in the chorus.",
    "This first build is for developers who already have Node.js and a nightly Rust toolchain set up. It blocks microphones and MIDI keyboards, so use the openDAW website to record. VST plug-ins won’t load. Projects here are separate from the website, so save a project bundle to keep your own copy.",
  ],
  soundcraft: [
    "SoundCraft is a free, open-source mixing studio for podcasts, spoken shows and music. Each voice and instrument gets its own track and its own strip in the mixer.",
    "Bring in two clean voice recordings and a theme tune. Balance the voices, draw the music down whenever someone speaks and use the maximizer to make a quiet episode louder.",
    "SoundCraft’s makers still call it pre-alpha. Get installs the web edition, which can’t record from a microphone, so record in another app first. Match the session to your recording’s sample rate, or a long file can lose its ending. Clear your selection before you export the whole show.",
  ],
  pireel: [
    "Pireel is an open-source video editor for trimming clips and adding captions on your Mac. The transcript, preview and timeline sit together, so you can see where each caption lands.",
    "Say you’ve filmed a short product tip. Drop in the clips, cut the fumbled start, type the captions and export an MP4 to post.",
    "You type captions by hand, and only on the first video clip. This build has no hosted AI or automatic transcription.",
  ],
  comfyui: [
    "ComfyUI is a visual tool for generating and editing images. Each box on the canvas handles one step. Connect the boxes once and you can reuse the whole sequence.",
    "For a product catalog, start with the sample that resizes a photo. Set the width you need, run it on one picture, then save those steps for the next product.",
    "The sample runs without an AI model. To generate pictures from text, you’ll need your own model files. On a Mac, ComfyUI Desktop requires Apple silicon and at least 8 GB of memory.",
  ],
  compositor: [
    "Compositor is a free photo editor for making posters, covers and other layered graphics on a Mac.",
    "For a concert series, put the band photo, venue and date on separate layers. Save the Compositor project so you can swap in next week’s photo and change the date without rebuilding the poster.",
    "You’ll need a Mac with Apple silicon running macOS Tahoe or later. Recent files can appear in other copies of Compositor. Keep the original project if you export a Photoshop file, since text can turn into pixels.",
  ],
  designcraft: [
    "DesignCraft is a free page layout app for books, magazines and reports. Get installs the web edition.",
    "Lay out a magazine story in two columns and link the last column to a text frame on the next page. Add a paragraph near the top and the extra lines flow onto the next page.",
    "DesignCraft is still in pre-alpha. It can’t save InDesign’s .indd files. If someone needs to edit your layout in InDesign, send an IDML copy and a PDF so they can spot any changes.",
  ],
  immich: [
    "Immich gives you a private library for photos and videos. The Agent-Native edition keeps the library on one Linux computer and needs Docker on a 64-bit Intel or AMD machine.",
    "Scroll back to the week of a family trip, mark your favorite shots and collect them in an album. Back up both the original files and the database that keeps track of your albums.",
    "This edition doesn’t connect to other devices and leaves out the map. For automatic phone backups, face groups or searches like “sunset at the beach,” use the full version on a server you manage.",
  ],
  lightcraft: [
    "LightCraft is a free photo editor for sorting a shoot and adjusting light and color without changing the originals.",
    "On a Mac, zoom in on two shots together to see which one has the eyes in focus. Rate the sharper frame, then save your picks as a PDF contact sheet with filenames.",
    "Get is paused because the web edition repeatedly crashed during large RAW exports. For RAW files or a Lightroom Classic catalog, use the standalone app. It’s still in alpha, and imported Smart Collections become ordinary albums that no longer update automatically.",
  ],
  squoosh: [
    "Squoosh is a free image compressor for the web. It shows the original and the smaller copy side by side so you can see what you lose as the file shrinks.",
    "For a photo at the top of a page, set the width to match the page. Drag the divider across fine details like hair or leaves as you lower the quality. Stop while the edges still look sharp.",
    "The web app handles one picture at a time. Your pictures stay in the browser, though Squoosh reports file sizes to Google Analytics.",
  ],
  svgedit: [
    "SVG-Edit is a free browser editor for quick changes to icons, logos and diagrams saved as SVG files.",
    "To match an icon to your website, open the SVG and select the shape you want to recolor. You can also open the SVG code, paste in the exact brand color and see the result on the canvas.",
    "SVG-Edit can’t open Illustrator’s .ai files. Export an SVG copy first and check the colors and shading when you bring it back into Illustrator.",
  ],
  vectorcraft: [
    "VectorCraft is a free drawing app for logos, icons and lettering. You can reshape individual curves and scale the finished artwork from a business card to a storefront sign.",
    "For a bird logo, start with a photo and choose Image Trace, then Expand. Now you can smooth the outline of a wing or change the color of the beak independently.",
    "Get installs the web edition. VectorCraft is still in alpha, and layers or effects can disappear when you save an Illustrator file. Keep the original.",
  ],
  design: [
    "Agent-Native Design turns a description, a reference image or an HTML page into an interactive prototype. You can compare several ideas side by side on an infinite canvas.",
    "Try two ways to book an appointment. Put the calendar first in one version and the list of services first in the other. Click through both, refine the stronger one in chat, then export the HTML.",
  ],
  opendesign: [
    "OpenDesign lets you review a prototype and pin comments to individual parts of the screen. The Agent-Native edition runs locally on your computer.",
    "On a checkout page, pin a question about shipping costs to the order total. Mark the payment button with a suggestion for a clearer label. You can inspect the page code alongside the design.",
  ],
  jspaint: [
    "JS Paint brings the toolbox and color palette of classic Microsoft Paint to your browser. It’s handy for a quick sketch, a small image edit or a piece of pixel art.",
    "To draw a tiny game character, zoom in until you can place each pixel with the pencil. Fill the outline with a color from the palette, then zoom back out to see whether the face is still easy to read.",
  ],
  cadcraft: [
    "CADCraft is a free, open-source drafting app for 2D plans and technical drawings. You can place each line by its coordinates and add dimensions for the person building the part.",
    "For a panel with mounting holes, draw the outline and circles, then fill the panel with a hatch pattern. The holes stay clear, and you can adjust the pattern later in the DXF file.",
    "Agent-Native installs the web edition, which is still in pre-alpha. It can’t open DWGs or link other drawings, so ask for DXF files. There’s no autosave. Save your work before closing the tab.",
  ],
  graphviz: [
    "Graphviz Online turns a list of connections into a diagram. It’s useful for mapping which parts of a project depend on each other. You write the connections in a text language called DOT, and Graphviz arranges the boxes and arrows.",
    "To map a software release, connect the build step to the tests and the tests to the release. If two sets of tests can run in parallel, give each its own arrow from the build step.",
    "Keep a copy of your DOT text. Fix any error before reloading or you can lose your latest changes without warning.",
  ],
  materialcraft: [
    "MaterialCraft is a free, open-source tool for making repeating textures for 3D models. Connect blocks that generate patterns and adjust them with sliders.",
    "For a stone wall, try smaller stones and watch the pattern update across the model. Once the scale looks right, render the images or share the project so someone else can adjust it.",
    "Agent-Native installs the web edition. Anyone can open the project in a browser without an account, but MaterialCraft can’t export an SBSAR file for use in other apps.",
  ],
  mermaid: [
    "Mermaid Live Editor turns text into diagrams for documentation. Write the steps in a flowchart or the messages in a sequence diagram, and the editor lays them out as you type.",
    "To explain a password reset, start with the request and the email that follows. Add a step for an expired link and the diagram makes room for it. You can download a PNG or SVG without an account.",
    "Keep the text alongside the picture for future edits. If you make a typo, the last diagram can stay on screen, dimmed. Fix the marked line before sharing it.",
  ],
  solidcraft: [
    "SolidCraft is a free, open-source CAD app for designing mechanical parts to 3D print. Start with a measured sketch and give it thickness to make a solid.",
    "If the mounting holes in a bracket are too close together, change the spacing in the sketch. The model updates, so you can export a new STL or 3MF file and check the dimensions in your slicer.",
    "Keep a copy with Download design in the File menu. In Firefox and Safari, clearing browser data can erase saved designs.",
  ],
  texturecraft: [
    "TextureCraft is a free, open-source app for painting directly on 3D models. Layers and masks let you decide where each material shows through.",
    "For a well-used camera, add a metal layer, hide it with a black mask and apply the edge wear generator. Metal peeks through around the lens rim without you tracing every edge by hand.",
    "Agent-Native installs the web edition, which is still in alpha. Start with a project you can afford to redo. TextureCraft can’t open Substance 3D Painter’s SPP files.",
  ],
  jsoncrack: [
    "JSON Crack turns nested data into an interactive diagram. If you work with web services, you can follow the branches of a long JSON response to see which values belong together.",
    "Suppose a shop returns several orders, each with a list of items. Follow one branch to see whether the discount field sits on the order or inside an individual item.",
  ],
  storybook: [
    "Storybook lets developers and designers look at one interface component at a time. Each example, called a story, shows the component in a particular state, such as a button waiting for a payment to finish.",
    "Open a button story with a label control, try a longer translation and narrow the preview to phone width. You can see whether the text wraps without going through checkout.",
    "You’ll need a Storybook running locally. Enter its address in Agent-Native to open it in a separate tab beside your coding agent.",
  ],
  deckcraft: [
    "DeckCraft is a free slide editor for people who write their own talks. If you’ve used PowerPoint, you’ll recognize the tabs, slide thumbnails and space for speaker notes.",
    "For a lesson, put a question on one slide and the answer on the next. Drag the pair into place and keep your explanation in the notes.",
    "This web edition can’t use fonts installed on your computer. Check line breaks and symbols in imported slides, and rehearse any video or complex animations on the computer you’ll present from.",
  ],
  gridcraft: [
    "GridCraft is a free spreadsheet editor for people who work on Excel files on their own. This web edition downloads a new copy when you save.",
    "Enter a month of sales, add up the figures for each product and chart the totals. If a column shows # signs, try widening it first. A substitute font can take up more space.",
    "Clear filters before deleting rows or you could lose hidden rows too. GridCraft can’t run Excel macros, and saving as .xlsx strips them from the copy. Keep the original workbook.",
  ],
  memos: [
    "Memos is a private notebook for short notes and attachments on one Mac. Notes appear in a feed, so you can write without choosing a folder first.",
    "Snap a photo of a recipe, attach it to a note and tag it #dinner. Later, browse the tag or search for an ingredient you typed.",
    "The export button can say the download started even if no ZIP file arrives. Check Downloads before you rely on a backup. If you copy the text by hand, save attachments separately.",
  ],
  notecraft: [
    "NoteCraft is a free notebook for people who like to sketch beside their notes. You can put text, pictures and drawings wherever you want on a page.",
    "Sketch a room, type measurements beside the walls and add a checklist of furniture to move.",
    "This edition keeps notebooks inside the app on your computer. The File menu can freeze, notebook exports can fail and deleting a page or section can trigger a recycle bin error. Keep a second copy of anything important.",
  ],
  openslide: [
    "Open Slide is a free presentation editor for new widescreen talks. In Agent-Native you edit slides by hand on your computer.",
    "Arrange text boxes and shapes on a slide, then step through the talk in presentation mode. You can export a PowerPoint file with editable text, but you can’t import an existing PowerPoint deck.",
    "For help drafting slides with Claude Code or Codex, you’ll need the separate terminal edition, Node.js and a terminal that stays open while you work.",
  ],
  pdfcraft: [
    "PdfCraft is a free PDF editor for assembling documents to share. This web edition saves a new copy in Downloads.",
    "Combine a cover letter and scanned receipts, rotate a sideways receipt and delete blank pages. Keep signed originals because editing can invalidate a signature.",
    "Don’t rely on PdfCraft to redact sensitive information. The command-line tool can leave hidden text in picture descriptions, and the Mac app can erase a whole photo. Give the command-line tool a new filename or it will overwrite the original.",
  ],
  univer: [
    "Univer Sheets is a free spreadsheet for lists and calculations you keep on one Mac. It saves each edit as you finish it.",
    "Make a stock list, multiply quantities by unit prices and filter the rows to see what needs reordering. Add a comment to a cell to explain a price change.",
    "This edition can’t import or export Excel files. Charts, pivot tables, printing and live collaboration are paid add-ons.",
  ],
  wordcraft: [
    "WordCraft is a free word processor for letters, essays and reports you write on your own. Its ribbon puts familiar Word controls above the page.",
    "Open a Word draft, organize it with headings and add a table of figures. Check page references before sharing it. Text and tables can fall on different pages in Word.",
    "WordCraft is still in alpha and has no version history. Save a dated copy before a big edit. PDF export can fail in this web edition.",
  ],
  presenton: [
    "Presenton is a slide editor for people who want to start with an outline. You can write slides by hand or ask an AI model to draft them.",
    "For a project update, review the outline first, then change the slide layouts and rewrite the text to put the next decision up front.",
    "This local edition is in beta. To generate slides with AI, you’ll need to configure a model first.",
  ],
  brave: [
    "Brave is a free browser built on the same engine as Chrome. Its Shields block third-party ads and trackers from the first page, and it installs extensions from the Chrome Web Store, including the full uBlock Origin in its own settings.",
    "If your Chrome extensions and bookmarks matter most, import your bookmarks, keep Chrome installed for now, and check that your passwords and everyday sites work in Brave before you make it your default.",
    "Brave does not sync through your Google Account. To keep bookmarks, passwords and open tabs matching on your phone, install Brave there too and link the devices with a private code. Brave also sells optional extras such as a VPN and Brave Origin.",
  ],
  "code-server": [
    "code-server is the open-source core of VS Code, run in a browser on a computer you host. You can change the editor itself, adapt it and share one setup across devices.",
    "Host it on a machine that stays on, then open your project from another laptop or an iPad with a keyboard and keep editing the same folders and Git repositories.",
    "If you host it yourself, you look after the server: keep the password on and use SSH or an encrypted web address from outside your home. Its extensions come from Open VSX instead of Microsoft’s Marketplace, and some popular ones are missing there, including Pylance and Live Share, so check yours first.",
  ],
  ghostty: [
    "Ghostty is a free terminal for Mac and Linux. It opens straight into your shell with tabs, panes and shortcuts that follow your system’s habits, and it works without an account.",
    "When an error is buried in a long log, search highlights every visible match and picks out the current one in a different color. Give Ghostty a shortcut and it can drop down over your other apps for a quick command, then hide again.",
    "There is no Windows version. You change settings by editing a text file, and on Linux your tabs and panes do not reopen where you left them.",
  ],
  posthog: [
    "PostHog brings product analytics together in one place: dashboards and funnels built from your events, session recordings, and errors grouped into issues your team can assign. Most of PostHog is MIT licensed, so you can also self-host it when data must stay on your servers.",
    "When signups dip, follow the funnel into a session recording to see where people struggle, then turn an error into an issue and assign it to an engineer. You can start on the free allowance without a card.",
    "It is a lot to learn if you only need a visitor count. Hosting your own copy makes you the administrator, with some enterprise features missing and no paid support for your own copy. Moving from Amplitude takes more than a free account: importing history needs a paid plan, and saved charts and dashboards need rebuilding.",
  ],
  rustyfiles: [
    "RustyFiles is a free, open-source file manager for Mac with two panes side by side. Keep your photo folder beside the project folder, sort with both in view, and browse inside a ZIP without unpacking the whole archive first.",
    "It is fast at zipping big folders of ordinary files, and everyday jobs like renaming many files show every new name before anything changes. Finder color tags show in its sidebar.",
    "The Mac version is still in beta. Use another tool when a ZIP has to keep linked files or programs working, because ZIPs RustyFiles creates can leave those behind. This edition needs a Mac with Apple silicon and macOS 26 or later. Nearby sharing and automatic organization are off.",
  ],
  syncthing: [
    "Syncthing is a free, open-source way to keep folders in step across your own computers. Your files travel directly between your devices, with no account, no central server and no storage plan.",
    "Share a folder between your laptop and desktop, then edit on either machine. When both are online together, each copy catches up with the other’s changes.",
    "Syncthing does not give you a link to send to other people. If you need to share files with clients or colleagues, you still need a service built for that.",
  ],
  zed: [
    "Zed is a free, open-source code editor built for speed. It brings its own debuggers for languages including Python and TypeScript, so you can start debugging without an extension, and you choose the AI agent or none at all.",
    "If you often fix several files at once, that is where Zed feels strongest. Expect to rebuild part of a VS Code or Cursor setup, and try your project’s language tools first.",
    "Zed uses its own extension catalog, and documented options do not include custom panels such as a database browser. There is no full notebook editor: you run code cells in an ordinary file, and merge-conflict tools are basic.",
  ],
  codeedit: [
    "CodeEdit is a free, open-source code editor written for macOS. It brings syntax highlighting, code completion, project-wide find and replace, snippets, a terminal, task running, debugging and Git tools together in a native Mac app. You can also extend it with extensions.",
    "Open a project and work through a change with completion and find and replace across the folder, run tasks and debug from the same window, and review your Git changes beside the code.",
    "CodeEdit is still in development, and its makers say it is not yet recommended for production use. It runs only on a Mac. This edition needs Apple silicon, and other copies of CodeEdit can share its recent projects and some macOS preferences.",
  ],
  lapce: [
    "Lapce is a free, open-source code editor written in Rust, for Windows, Linux and macOS. It has built-in language server support for completion, diagnostics and code actions, a terminal inside the workspace, and optional Vim-style modal editing.",
    "Open a project, let the language server complete and check your code as you type, and run commands in the built-in terminal without leaving the editor. Plugins can be written in languages that compile to WebAssembly.",
    "Remote development runs through servers you set up and manage, so budget time for that side before you rely on it away from your own machine. This edition needs a Mac with Apple silicon.",
  ],
  calendar: [
    "Agent-Native Calendar works with the Google Calendar you already have, so you can plan your week without moving to a new calendar. See how meetings fit together, add Focus Blocks around them, and let guests pick a slot from your bookable hours.",
    "It is a free alpha, and it is early. Keep Google Calendar handy for repeating events: files with them are rejected and you are directed to Google Calendar instead. If other people depend on your bookings, Google Calendar’s booking page is the safer start.",
  ],
  mail: [
    "Agent-Native Mail works with the Gmail account you already have, so you keep your address while you read in a quieter list. Conversations that need attention come to the front, and you can work through them from the keyboard with replies beside their history.",
    "You connect one Gmail account, which means giving this app access to that mail.",
  ],
  mailcraft: [
    "MailCraft brings the classic Outlook layout to Apps and Mods: mail, appointments, contacts and tasks in one window with sample messages already loaded. Browse the folder list and reading pane, open your calendar, and see how a busy inbox looks before you commit to anything.",
    "You can import mail you saved as .eml or .mbox files and read it on your computer. This version can’t connect to a live Gmail or Outlook account, so it won’t send or receive mail. For that, get MailCraft’s separate free desktop app for Windows, Mac or Linux from its maker.",
  ],
  "open-webui": [
    "Open WebUI is a chat workspace where you choose the model behind your answers. Run a model on your own computer, or connect a provider you already use, and switch models mid-chat without starting a new thread.",
    "The app is free, but you supply the models and look after the setup. If you use a remote model, your messages go to that provider. Groups of more than 50 people in any 30 days must keep Open WebUI’s name and logo unless they get written permission or a license.",
  ],
  openclaw: [
    "OpenClaw is a free, open-source assistant that runs on your computer in a private folder. Chat with agents from the Control UI, watch tool runs as they work, and manage local sessions without sending your setup to a hosted service.",
    "The edition here turns messaging channels and scheduled jobs off, so recurring work waits for OpenClaw’s own download. You also choose the model and pay any usage charges yourself.",
  ],
  stackedit: [
    "StackEdit is a free, open-source Markdown editor that runs in your browser, with nothing to install. Write a post, README or set of notes on the left while the finished page builds beside it and scrolls along as you type.",
    "Keep the original of anything long. Files past about 250,000 characters can lose their ending in the browser, and a saved copy will not bring the missing text back. Long manuscripts and files with pictures beside them are harder to keep there.",
  ],
  "super-productivity": [
    "Super Productivity combines a to-do list, a timer and a daily planner that adds up your time estimates. Give each task an estimate, block out your day, and compare the time you planned with the time you spent, which helps if you bill by the hour.",
    "Tasks stay in your browser storage with no account, and this edition keeps them on one computer. There is no sync to your phone here; use the full version from its maker if you add tasks from several devices.",
  ],
  plannotator: [
    "Plannotator helps you review a plan before the work begins. Open a proposal, revise the wording in a Markdown editor, and attach questions to the passages that need a decision, so reviewers argue about the exact lines instead of talking past each other.",
    "It works on one local plan at a time. Mark the passages that need a decision as you read, then revise the wording with every question still attached to its place in the text.",
  ],
  "chrome-devtools": [
    "Chrome DevTools in Agent-Native opens Chromium’s inspection tools in their own session, beside your everyday browsing. Inspect elements and their computed styles, read console messages and network requests, and check how a page lays out at preset widths.",
    "Your personal browser profile stays separate, so inspecting a local page never touches your signed-in browsing.",
  ],
  "actual-budget": [
    "Actual Budget is a monthly budget that stays on your computer. Plan the month with envelopes, import an existing YNAB budget or start fresh, schedule bills and regular payments, and see where the money went in reports.",
    "This edition works without an account and blocks bank connections and sync.",
  ],
  marimo: [
    "marimo is a free, open-source alternative to Hex for writing Python in a browser notebook.",
    "Run a cell after changing it and marimo reruns the cells that depend on it. If automatic updates are off, it marks those results as out of date instead.",
  ],
  sculta: [
    "Sculta is an open-source 3D modeling tool for designing parts in your browser. Describe a part or write a script, then check the dimensions of the solid from different angles before exporting it.",
    "Local modeling is free. Sculta Studio limits daily exports and code views or copies on the free plan. After the free trial runs, generating models from descriptions costs credits.",
  ],
  stencilcraft: [
    "StencilCraft is a free, open-source alternative to Cricut Design Space for turning lettering, logos and illustrations into stencils that hold together when cut. Prepare each design for a laser, vinyl or blade cutter.",
    "StencilCraft is still in early development. You can preview cut paths, but don’t count on sending a job directly to your cutter.",
  ],
};

export const appHighlights: Partial<Record<string, readonly string[]>> = {
  excalidraw: [
    "Freehand drawing, shapes and text on an infinite canvas",
    "Arrows that stay attached when you move a shape",
    "Reusable shapes and symbols from libraries",
    "PNG and SVG exports, plus editable .excalidraw files",
  ],
  openpencil: [
    "Local editing of Figma files",
    "Auto layout for frames that resize with their contents",
    "Component variants for states like hover and disabled",
    "Design tokens for shared colors and spacing",
  ],
  photocraft: [
    "Adjust contrast and bring out shadow detail with curves.",
    "Blend photos with masks that hide parts of a layer without erasing them.",
    "Retouch small distractions with the Clone Stamp.",
    "Paint light and shade with soft brushes.",
  ],
  figcraft: [
    "Keep buttons, menus and cards consistent with reusable components.",
    "Draw custom icons and illustrations with vector tools.",
    "Link screens into a clickable prototype to try out a flow.",
    "Share measurements and code with developers.",
  ],
  audacity: [
    "Reduce steady background noise such as a fan or tape hiss.",
    "Trim and move several clips together.",
    "Dip music under a voice by drawing its volume on the clip.",
    "Export a finished MP3 or WAV.",
  ],
  clips: [
    "Trim and split recordings on a timeline.",
    "Show your webcam picture over the screen.",
    "Collect comments and reactions on each recording’s page.",
    "Search the transcript to find a moment.",
  ],
  effectcraft: [
    "Time each layer separately with keyframes.",
    "Shape the speed of a move in the Graph Editor.",
    "Combine video, artwork and type in one composition.",
    "Set how each layer blends with the ones below.",
  ],
  filmcraft: [
    "Compare the source clip with your edit side by side.",
    "Combine footage, music and titles on a multitrack timeline.",
    "Import SRT captions and save them as a separate file.",
    "Check the scopes beside the shot while you adjust color.",
  ],
  helio: [
    "See the notes of your scale lit up as you write.",
    "Give each part its own color on the same grid.",
    "Return to earlier versions saved inside the project.",
    "Export your tune as MIDI to finish it in another app.",
  ],
  hyperframes: [
    "Reuse one template with new words or numbers.",
    "Click a title in the preview to change its text and font.",
    "Combine footage, sound and captions in one video.",
    "Build graphics with HTML, CSS and JavaScript.",
  ],
  musescore: [
    "Make linked parts for each player from one score.",
    "Hear the music play back while you edit.",
    "Write lead sheets and guitar tablature.",
    "Export PDF, audio and MusicXML.",
  ],
  opendaw: [
    "Play built-in drums, synths and samplers.",
    "Launch groups of clips to try out an arrangement.",
    "Edit melodies in the piano roll.",
    "Change the tempo partway through a song.",
  ],
  soundcraft: [
    "Draw volume changes to fade music under a voice.",
    "Add effects such as compression, reverb and a de-esser.",
    "Arrange recordings alongside software instruments.",
    "Export the finished mix as WAV, AIFF or FLAC.",
  ],
  pireel: [
    "Arrange clips on a timeline.",
    "Type and correct captions.",
    "Add a title and edit its text in the preview.",
    "Export a finished MP4.",
  ],
  comfyui: [
    "Resize a photo without an AI model",
    "Connect steps on a visual canvas",
    "Generate images with your own model files",
    "Save a workflow for the next picture",
  ],
  designcraft: [
    "Place text and pictures on a page",
    "Link text frames across columns and pages",
    "Export a PDF for proofing",
  ],
  squoosh: [
    "Compare the original and compressed image side by side",
    "Resize a picture to fit a page",
    "Keep a transparent background with WebP or OxiPNG",
  ],
  vectorcraft: [
    "Edit individual curves and shapes",
    "Trace a photo into vector artwork",
    "Hide layers or groups while you draw",
    "Export a finished design as SVG or PDF",
  ],
  design: [
    "Start with a prompt, a reference or an HTML page",
    "Compare layouts side by side",
    "Adjust text, colors and spacing on the canvas",
    "Export HTML, a ZIP file or a PDF",
  ],
  jsoncrack: [
    "Explore JSON, YAML, CSV and XML as diagrams",
    "Switch between a graph and a tree",
    "Check JSON for errors",
    "Save diagrams as PNG, JPEG or SVG",
  ],
};
