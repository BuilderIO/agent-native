// English editorial edition. Other locales use the translated Store listing.
export const appDescriptions: Partial<Record<string, readonly string[]>> = {
  excalidraw: [
    "You can **rework a plan without redrawing the flowchart**. If your team adds a review between Build and Ship, move the boxes apart to make room for it.",
    "In Excalidraw’s web editor, guests can join a drawing session by link without an account. Save a separate .excalidraw file for each project so you can pick up where you left off.",
  ],
  openpencil: [
    "**Explore a new direction in your own copy** while your team keeps working in the original. Your layers are on the left and the settings for whatever you select are on the right, as in Figma.",
    "Try a longer label on a button and use auto layout to let the button grow with the text. You can give the same button several states and share colors and spacing across the design.",
    "You can’t link screens into a clickable prototype or connect to Figma’s shared libraries, so keep that work in Figma. Check your copy there too, because pictures can go missing and text can shift.",
  ],
  photocraft: [
    "Retouch portraits, combine photos and design layered graphics offline. Its layers keep photos, text and artwork separate, so you can **change one part of a composition without rebuilding the rest**.",
    "If you make posters, reuse the artwork and change just the headline. For portraits and landscapes, adjust color across the whole image or paint a mask to soften skin or bring out shadow detail.",
    "PhotoCraft is in early alpha. Save often and keep your original PSDs, because some files look different in PhotoCraft than in Photoshop.",
  ],
  figcraft: [
    "Design websites and apps offline when you work alone. Link screens together to **try a clickable prototype before writing code**.",
    "On a travel page, auto layout can keep cards evenly spaced and wrap them into fewer columns as the page narrows. Make the Book button a component, and a new color on the main one reaches every copy.",
    "You can start without an account. Keep your original Figma files, because some designs look different in FigCraft than in Figma.",
  ],
  hyperframes: [
    "Turn web pages into finished video. Combine footage, sound and captions with graphics built in HTML, CSS and JavaScript, or ask an AI agent to update them.",
    "It’s at its best with **a video you make again and again**. Build a weekly sales chart once, swap in new figures and render again while the layout stays put.",
    "Plan to export from the command line (which needs FFmpeg and a browser), because the editor here can fail to export MP4 files. HyperFrames can’t open After Effects projects.",
  ],
  t3: [
    "T3 Code keeps your coding agents’ conversations in one inbox. When an agent fixes a bug, you can **review the changed lines beside your request** before you commit.",
    "Two agents can edit the same files by default. Choose New worktree to give a second job its own copy of the project.",
    "You can answer an agent from your phone, but the computer running the job has to stay on. T3 Code has no hosted version.",
    "The desktop app is free and still in beta. Agent subscriptions cost extra.",
  ],
  appflowy: [
    "AppFlowy gives you **project pages, boards and calendars on your own computer**. You can start offline without an account or a server.",
    "Track decisions, owners and deadlines beside meeting notes. Save notes as Markdown and tables as CSV, and back up databases and attachments separately.",
    "Check dates after a CSV import because they can shift a day early on a Mac set to US Pacific time. Forms and timelines need an account, and timelines in AppFlowy’s cloud also need Pro.",
  ],
  opencode: [
    "OpenCode lets you **assign different models to different jobs**. For example, one agent can add a dark mode switch and another can review the change.",
    "Open the project folder and check which instructions apply. If it contains both CLAUDE.md and AGENTS.md, OpenCode uses AGENTS.md.",
    "Set separate permission rules if you want to approve both file edits and shell commands. When rules overlap, the last match wins.",
    "Try a small change first with a local model. One developer reported that theirs stalled halfway through a job.",
  ],
  drawdb: [
    "You can **turn an existing SQL schema into a diagram** or start with an empty canvas. A line between two tables shows how their records relate.",
    "In a botanical garden database, you can trace a plant to its bed and then to its glasshouse. Check imported diagrams carefully because our PostgreSQL tables came through without their view.",
    "You can work without an account, but editing together in real time requires a paid plan. Your diagrams stay in this Agent-Native Desktop profile, so export a copy before switching computers.",
  ],
  zen: [
    "You can **keep work and personal sign-ins separate** by giving each Zen workspace its own container. Your history and extensions are still shared.",
    "Split View fits up to four pages in one window. For comparing two drafts on a laptop, start with just those two.",
    "Zen uses Firefox add-ons instead of Chrome extensions. Setup offers the full uBlock Origin, preselected when available.",
    "There’s no Zen phone app. Firefox on your phone can sync bookmarks, passwords and history through the same Mozilla account.",
    "Zen says the release we reviewed couldn’t play protected video. We haven’t tried the fix in newer versions.",
  ],
  dbeaver: [
    "You can **work with PostgreSQL, MySQL and SQLite in one window**. DBeaver shows the results below your SQL, so you can change a filter and see which rows still match.",
    "For example, a ferry operator could list only departures with at least three bike spaces left. If a row needs correcting, you can preview the SQL for your edit before saving it.",
    "Agent-Native opens DBeaver in a separate workspace, so your existing connections stay untouched. Charts of query results require a paid edition.",
  ],
  audacity: [
    "Audacity is **at its best with one or two voices**. Each track has its own volume and effects, but there’s no mixer window for a show with twenty tracks.",
    "Say an interview has a fan humming behind it: sample a few seconds of the fan for noise reduction, then cut the rambling answers and dip the music under the introduction. When it sounds right, export an MP3.",
    "This edition requires an Apple silicon Mac and keeps outside plug-ins and cloud sharing off. We haven’t confirmed that it can record from a microphone, so use the download from Audacity’s site if you record live.",
    "Keep a backup of older projects, since Audacity 3 can’t open them once converted.",
  ],
  clips: [
    "Record walkthroughs, demos and feedback without booking a meeting. Capture your screen, send a link, and **teammates can watch when it suits them**.",
    "If a customer can’t find a setting, record yourself opening it, trim the slow start and send the page. They can react or comment at the exact moment they got lost.",
    "Clips is in beta, and you connect your own video storage. New recordings are public by default, so change that setting before sharing anything private.",
    "On Linux, Clips can’t capture the computer’s own sound.",
  ],
  effectcraft: [
    "Stack video, artwork and type, then **use keyframes to decide when each one moves**. If you know After Effects, you’ll find the layers and the Graph Editor in the same place, below the picture.",
    "Try an opening title for your channel. Slide the name in, let the logo follow half a second later and use the Graph Editor to ease both to a gentle stop.",
    "EffectCraft is in alpha and isn’t recommended for client work yet. After Effects plug-ins and .ffx presets won’t run.",
    "Export your video as ProRes. H.264 MP4 export failed all three times we tried it in this edition.",
  ],
  filmcraft: [
    "Keep your source clip, your cut and a multitrack timeline in view at once. **Trim footage with ripple, roll, slip and slide tools** alongside audio and captions.",
    "Start with an interview, cut the pauses and cover the joins with supporting footage and music. Then import an SRT file for the captions.",
    "FilmCraft is an alpha, so try a short video and keep copies before you take on paid work. It can’t open Premiere Pro projects, and a 4K export can stop partway, so leave time to try again.",
  ],
  helio: [
    "Write melodies and chords on a single shared note grid, so **you can see how the tune moves against the bass**.",
    "Pick a scale and its rows light up, making a wrong note easy to spot. Sketch a verse, save that version, then try a bolder ending knowing you can always return to the first.",
    "Helio works with notes, so you’ll need another app to record a voice or guitar and mix the song. The version here requires a Mac with Apple silicon.",
  ],
  musescore: [
    "Write sheet music from a solo lead sheet to a full orchestral score. You can hear each note as you enter it, so a wrong pitch stands out early.",
    "Say you’re arranging a piece for a school orchestra. Write the full score and **every player gets a linked part in its own tab**, ready to check and print or save as a PDF.",
    "Look over page turns and expression marks before printing an imported score, and export Sibelius files as MusicXML first because MuseScore Studio can’t open them directly. This edition requires a Mac with Apple silicon.",
  ],
  opendaw: [
    "**Build a beat, write a melody in the piano roll and arrange the parts into a song** using built-in drums, synths and effects.",
    "Try two bass lines against the same drum pattern. Keep each idea as a clip, launch them in groups and decide which one belongs in the chorus.",
    "This first build is for developers who already have Node.js and a nightly Rust toolchain set up. It blocks microphones and MIDI keyboards, so use the openDAW website to record.",
    "VST plug-ins won’t load. Projects here are separate from the website, so save a project bundle to keep your own copy.",
  ],
  soundcraft: [
    "Every voice and instrument gets its own track and its own strip in the mixer. If you’ve used Pro Tools, the layout will feel familiar.",
    "Bring in two clean voice recordings and a theme tune. **Balance the voices, draw the music down whenever someone speaks** and use the maximizer to make a quiet episode louder.",
    "SoundCraft is still in pre-alpha. It can’t record from a microphone here, so record in another app first.",
    "Match the session to your recording’s sample rate, or a long file can lose its ending. Clear your selection before exporting the whole show.",
  ],
  pireel: [
    "Edit short Mac videos with **the transcript, preview and timeline side by side**, so you can see exactly where each caption lands.",
    "Say you’ve filmed a short product tip. Drop in the clips, cut the fumbled start, type the captions and export an MP4 to post.",
    "You type captions by hand, and only on the first video clip. This build has no hosted AI or automatic transcription.",
  ],
  comfyui: [
    "ComfyUI lets you build a series of steps for generating or editing pictures. Connect the boxes once and **reuse them for each new image**.",
    "For a product catalog, start with the sample that resizes a photo. Set the width you need, run it on one picture, then save those steps for the next product.",
    "The sample runs without an AI model, but generating pictures from text requires your own model files. ComfyUI Desktop on a Mac requires Apple silicon and at least 8 GB of memory.",
  ],
  compositor: [
    "Compositor **keeps the canvas uncluttered**, with a toolbar and layers that Photoshop users will find easily. Select a headline and its size and alignment appear above the picture.",
    "For a concert series, put the band photo, venue and date on separate layers. Save the Compositor project so you can swap in next week’s photo and change the date without rebuilding the poster.",
    "You’ll need a Mac with Apple silicon running macOS Tahoe or later. Recent files can appear in other copies of Compositor.",
    "Keep the original project if you export a Photoshop file, because its text turns into pixels there.",
  ],
  designcraft: [
    "Change a heading style once and **every heading that uses it follows**. Move a picture and the text wraps around it in its new place.",
    "Lay out a magazine story in two columns and link the last column to a text frame on the next page. Add a paragraph near the top and the extra lines flow onto the next page.",
    "DesignCraft is still in pre-alpha and can’t save InDesign’s .indd files. If someone needs to edit your layout in InDesign, send an IDML copy and a PDF so they can spot any changes.",
  ],
  immich: [
    "Immich suits people who want to **browse a private photo and video collection** on one computer. You’ll need Linux and Docker on a 64-bit Intel or AMD computer.",
    "Scroll back to the week of a family trip, mark your favorite shots and collect them in an album. Back up both the original files and the database that keeps track of your albums.",
    "The version here doesn’t connect to other devices or show a map. For automatic phone backups, face groups or searches like “sunset at the beach,” use the full version on a server you manage.",
  ],
  lightcraft: [
    "Sort a photo shoot on your own computer and **adjust light and color without changing the originals**.",
    "On a Mac, zoom in on two shots together to see which one has the eyes in focus. Rate the sharper frame, then save your picks as a PDF contact sheet with filenames.",
    "We’ve paused Get because the version we offer repeatedly crashed while exporting large RAW photos. For RAW files or a Lightroom Classic catalog, use the standalone app.",
    "The standalone app is still in alpha. Imported Smart Collections become ordinary albums that no longer update automatically.",
  ],
  squoosh: [
    "Shrink photos for the web while comparing the original and compressed copy side by side. Drag the divider to **see what you lose as the file shrinks**.",
    "Resize a photo to fit your page, then drag the divider across hair or leaves as you lower the quality. Stop before edges break up.",
    "Squoosh handles one picture at a time. Your pictures stay in the browser, though Squoosh reports file sizes to Google Analytics.",
  ],
  svgedit: [
    "Make **quick changes to SVG icons, logos and diagrams** right in your browser.",
    "To match an icon to your website, select a single shape and change its color without touching the others. You can also open the SVG code, paste in the exact brand color and see the result on the canvas.",
    "SVG-Edit can’t open Illustrator’s .ai files. Export an SVG copy first and check the colors and shading when you bring it back into Illustrator.",
  ],
  vectorcraft: [
    "Draw logos, icons and lettering with editable curves. Reshape any path and **scale the finished artwork from a business card to a storefront sign**.",
    "For a bird logo, start with a photo and choose Image Trace, then Expand. Now you can smooth the outline of a wing or change the color of the beak independently.",
    "VectorCraft is still in alpha. Keep the original Illustrator file because layers or effects can disappear when you save a copy.",
  ],
  design: [
    "Agent-Native Design turns a description, a reference image or an HTML page into an interactive prototype. It suits teams that want to **compare working pages side by side** before committing to a design.",
    "For an appointment page, compare a calendar-first design with one that starts with a list of services. Click through both, refine the stronger one in chat and export the HTML.",
  ],
  opendesign: [
    "OpenDesign lets you review a prototype and **pin comments to individual parts of the screen**. It runs on your computer.",
    "On a checkout page, pin a question about shipping costs to the order total or mark the payment button with a clearer label. You can inspect the page code alongside the design.",
  ],
  jspaint: [
    "JS Paint brings **the toolbox and color palette of classic Microsoft Paint** to your browser. It’s handy for a quick sketch, a small image edit or a piece of pixel art.",
    "To draw a tiny game character, zoom in until you can place each pixel with the pencil. Fill the outline with a color from the palette, then zoom back out to see whether the face is still easy to read.",
  ],
  cadcraft: [
    "Draw a floor plan or a part at full size, then **print a scaled view without resizing the drawing**. Add dimensions so a builder can check the measurements.",
    "On a panel with mounting holes, a hatch can mark the material and leave the holes clear. You can adjust the pattern after reopening the DXF.",
    "Ask for a DXF with any background drawings included. The pre-alpha version here can’t open DWGs or link other drawings, though the separate desktop app can.",
    "Save before you close the tab. There’s no autosave.",
  ],
  graphviz: [
    "With Graphviz Online, you can **compare layouts without retyping a single connection**. A circle makes it easy to follow routes from one city, while a network brings connected cities closer together.",
    "To show which tests can run in parallel, give each one its own arrow from the build step. Graphviz places the boxes and arrows for you, but you can’t drag a label out of the way.",
    "Keep a copy of your DOT text. Fix any error before reloading or you can lose your latest changes without warning.",
  ],
  materialcraft: [
    "You can **change every tile at once** without repainting the whole wall. In a glazed tile pattern, one block sets the color and another softens the edges.",
    "Send the MaterialCraft project if a teammate needs to adjust the pattern. They can open it in a browser without an account.",
    "For Substance 3D Painter, send the finished texture images. MaterialCraft can’t export an SBSAR file with editable sliders.",
  ],
  mermaid: [
    "With Mermaid Live Editor, you can **revise a flowchart without moving boxes by hand**. Add a path for urgent tickets to a support workflow and the editor makes room for it.",
    "You can download a PNG or SVG without an account. A shared link shows a snapshot, so send a fresh link after each change.",
    "Keep the text alongside the picture for future edits. A typo can leave the previous diagram on screen, dimmed, so fix the marked line before sharing it.",
  ],
  solidcraft: [
    "If a bracket’s mounting holes are too close together, **change the spacing without redrawing the part**. Edit the dimensions in the sketch and the model updates.",
    "SolidCraft lists STL and 3MF as export options. Check that you’ve selected every piece you want to print, then check the dimensions in your slicer.",
    "Keep a copy with Download design in the File menu. In Firefox and Safari, clearing browser data can erase saved designs.",
  ],
  texturecraft: [
    "A camera can have a leather strap, a glass lens and a painted metal body. Use layers and masks to **control where each material shows through**.",
    "For a worn finish, bake the model’s maps, hide a metal layer with a black mask and apply the edge wear generator. In our command-line example, metal showed through around the lens rims.",
    "The alpha version available here can’t open Substance 3D Painter’s SPP files. Start with a project you can afford to redo.",
  ],
  jsoncrack: [
    "JSON Crack **turns nested data into an interactive diagram**. If you work with web services, you can follow the branches of a long JSON response to see which values belong together.",
    "Suppose a shop returns several orders, each with a list of items. Follow one branch to see whether the discount field sits on the order or inside an individual item.",
  ],
  storybook: [
    "Storybook lets developers and designers **look at one interface component at a time**. Each example, called a story, shows the component in a particular state, such as a button waiting for a payment to finish.",
    "Open a button story with a label control, try a longer translation and narrow the preview to phone width. You can see whether the text wraps without going through checkout.",
    "You’ll need a Storybook running locally. Enter its address in Agent-Native to open it in a separate tab beside your coding agent.",
  ],
  deckcraft: [
    "Write and present slide decks with tabs, thumbnails and speaker notes laid out for solo talks.",
    "**Arrange a lesson in the slide sorter**, add charts and pictures, and keep longer explanations in your notes.",
    "This version can’t use fonts installed on your computer. Check line breaks and symbols, and rehearse video and animations on the computer you’ll use.",
  ],
  gridcraft: [
    "Open and edit Excel spreadsheets on your own without converting the file. Saving downloads a new copy.",
    "**Use formulas and charts to compare monthly sales or plan a budget**. If a substitute font leaves a column full of # signs, try widening it.",
    "Clear filters before deleting rows or you could lose hidden rows too. Keep the original workbook because GridCraft can’t run Excel macros and saving as .xlsx strips them from the copy.",
  ],
  memos: [
    "Memos keeps short notes and attachments on one Mac. Write in a single stream and **organize notes with tags instead of folders**.",
    "Attach a recipe photo, tag the note #dinner and search later for an ingredient you typed.",
    "Check Downloads after an export because the ZIP file can be missing even when Memos says the download started. If you copy text by hand, save attachments separately.",
  ],
  notecraft: [
    "Sketch right beside your typed notes. **Move text, pictures and drawings anywhere on a page**.",
    "Sketch a room, add measurements beside the walls and keep a furniture checklist next to the plan.",
    "Keep a second copy because this version stores notebooks inside the app and exports can fail. The File menu can freeze, and deleting a page or section can trigger a recycle bin error.",
  ],
  openslide: [
    "Build new widescreen presentations on the canvas. You can edit by hand here, though you can’t import existing PowerPoint decks.",
    "Arrange text and shapes, add speaker notes and present from your computer. You can **send a PowerPoint copy with editable text**.",
    "To draft slides with Claude Code or Codex, use the separate terminal edition. It needs Node.js and a terminal that stays open while you work.",
  ],
  pdfcraft: [
    "**Combine PDFs, rotate sideways pages and delete blanks** without leaving your workspace. Save puts a new copy in Downloads.",
    "Keep signed originals because editing can invalidate a signature. Give the command-line tool a new filename or it will overwrite the original.",
    "Don’t rely on PdfCraft to redact sensitive information. Its Mac app can erase an entire photo and its command-line tool can leave hidden text in picture descriptions.",
  ],
  univer: [
    "Track lists and run calculations on one Mac, with each edit saved automatically to your computer.",
    "Multiply quantities by unit prices, **filter a stock list to find low inventory** and add comments to explain price changes.",
    "This version can’t import or export Excel files. Charts, PivotTables, printing and live editing cost extra.",
  ],
  wordcraft: [
    "Draft letters, essays and reports you write on your own, with styles, footnotes and tracked changes on a top ribbon.",
    "**Organize a draft with headings and add a table of figures**. Check page references before sharing because text and tables can move in Word.",
    "WordCraft is still in alpha and has no version history, so save a dated copy before a big edit. PDF export can fail in the version you get here.",
  ],
  presenton: [
    "Presenton is a slide editor for people who want to start with an outline. You can **write slides by hand or ask an AI model to draft them**.",
    "For a project update, put the decision you need at the top of the outline. Then choose a layout for each slide and edit the text.",
    "The version you install here is in beta. To generate slides with AI, you’ll need to configure a model first.",
  ],
  brave: [
    "Brave uses the same browser engine as Chrome and blocks third-party ads and trackers by default. If a page stops working, **adjust Shields for just that site**.",
    "Check that your passwords and everyday sites work before you switch. You can install extensions from the Chrome Web Store or get the original uBlock Origin from Brave’s extension settings.",
    "To sync tabs and passwords with your phone, use Brave’s private sync code instead of your Google Account.",
    "The VPN costs extra. Brave Origin is free on Linux and costs extra on Mac and Windows.",
  ],
  "code-server": [
    "Agent-Native runs code-server on your computer. You can **open an existing project without setting up a server** or moving your Git repository.",
    "Check your extensions before you switch. This editor uses Open VSX instead of Microsoft’s Marketplace, and we couldn’t find Pylance or Live Share there.",
    "To use the same setup from another laptop or an iPad, you can host code-server yourself on a computer that stays on. Keep password protection enabled and use SSH or HTTPS for remote access.",
  ],
  ghostty: [
    "Ghostty opens straight to your shell without an account. You can **watch a server log beside the commands you run** and see which request triggered an error.",
    "On a Mac, search highlights every visible match and marks the current one in a different color.",
    "You can assign a shortcut to drop a terminal over your other apps and hide it again. This works on a Mac and some Linux desktops, but not on GNOME or X11.",
    "On a Mac, you can set Ghostty to reopen your tabs and panes after you quit. Linux users need to arrange them again, and there’s no Windows version.",
  ],
  posthog: [
    "Connect your PostHog Cloud account to see which features people use and where they leave. When signups dip, **open a session recording from the funnel** to see what happened at that step.",
    "PostHog groups errors into issues you can assign to an engineer. You can start without a card, but once you reach the free limit, PostHog drops new events until the allowance renews.",
    "Most of PostHog is MIT licensed. You can host it separately on your own servers, but you’ll manage it yourself without paid support or some enterprise features.",
    "Moving from Amplitude? You need a paid plan to import past events, and you’ll have to rebuild saved charts and dashboards.",
  ],
  rustyfiles: [
    "Keep two folders side by side on your Mac so you can sort files with both in view. You can also **browse inside a ZIP without unpacking the whole archive first**.",
    "It is fast at zipping big folders of ordinary files, and everyday jobs like renaming many files show every new name before anything changes. Finder color tags show in its sidebar.",
    "RustyFiles is still in beta. Use another tool when a ZIP must keep linked files or programs working, because ZIPs it creates can leave those behind.",
    "This edition requires an Apple silicon Mac running macOS 26 or later. Nearby sharing and automatic organization are off.",
  ],
  syncthing: [
    "Keep folders in step across your own computers directly. Your files travel straight between your devices, **with no account, no central server and no storage plan**.",
    "Share a folder between your laptop and desktop, then edit on either machine. When both are online together, each copy catches up with the other’s changes.",
    "Syncthing does not give you a link to send to other people. If you need to share files with clients or colleagues, you still need a service built for that.",
  ],
  zed: [
    "Zed lets you **edit several files right in the search results**. When a function changes, you can check the surrounding code and update each call without opening a row of tabs.",
    "You can edit without an account and hide the AI tools or connect an agent of your choice. Zed includes debuggers for Python and TypeScript.",
    "Check your language tools before switching from VS Code or Cursor. Zed has its own extension catalog, and its documented options don’t include custom panels such as a database browser.",
    "You can run code cells in a regular file, but there’s no full notebook editor. The tools for resolving merge conflicts are basic.",
  ],
  codeedit: [
    "Edit projects in a native macOS app with completion, project-wide find and replace, a terminal, debugging, Git tools and extensions in one window.",
    "Open a project and work through a change with completion and find and replace across the folder, **run tasks and debug from the same window**, and review your Git changes beside the code.",
    "CodeEdit is still in development and is not yet recommended for production use. It runs only on an Apple silicon Mac, and other copies of CodeEdit can share its recent projects and some macOS preferences.",
  ],
  lapce: [
    "Write code in a Rust editor with built-in language server completion, diagnostics and code actions. It includes a workspace terminal and optional Vim-style modal editing.",
    "Open a project, let the language server complete and check your code as you type, and **run commands in the built-in terminal without leaving the editor**. Plugins can be written in languages that compile to WebAssembly.",
    "Remote development runs through servers you set up and manage, so budget time for that side before you rely on it away from your own machine. The version here requires a Mac with Apple silicon.",
  ],
  calendar: [
    "Agent-Native Calendar works with the Google Calendar you already have, so you can plan your week without moving to a new calendar. Let guests pick a slot from your bookable hours, and **see how your meetings fit together**.",
    "It is a free alpha. Calendar files with repeating events are rejected on import, so keep Google Calendar handy for recurring meetings and for bookings other people depend on.",
  ],
  mail: [
    "Agent-Native Mail works with the Gmail account you already have, so you keep your address while you read in a quieter list. **Conversations that need attention come to the front**, and you can work through them from the keyboard with replies beside their history.",
    "Agent-Native Mail is still in alpha, so keep Gmail on your phone and check there first if a message seems missing. You connect one Gmail account, which gives this app access to that mail.",
  ],
  mailcraft: [
    "MailCraft brings the classic Outlook layout to Apps and Mods: mail, appointments, contacts and tasks in one window. Browse the folder list and reading pane, open your calendar, and **see how a busy inbox looks before you commit to anything**.",
    "On a Mac, Get builds the Mac edition on your computer. Allow about 2 GB of downloads, 11 GB of free disk space and up to 40 minutes for the first build.",
    "The makers describe account connections for Microsoft 365, Outlook.com and IMAP, and we haven’t tested a real account in the Mac edition. On other systems, Get opens the browser edition, which reads sample mail and saved .eml or .mbox files but can’t connect to a live inbox.",
  ],
  "open-webui": [
    "Choose the model behind every answer, and **switch models mid-chat without starting a new thread**. You supply the local models or provider keys, and any remote model receives the messages you send it.",
    "The version here starts offline with update checks off and leaves out document search. Groups of more than 50 people in any 30 days must keep Open WebUI’s name and logo unless they get written permission or a license.",
  ],
  openclaw: [
    "Keep a separate conversation for each project. For a trail guide, you could ask OpenClaw what’s left to do, then use the same chat to choose a cover photo.",
    "You can **run the model on your computer or use a hosted provider**. A hosted provider receives your messages, and you pay any usage charges.",
    "The version you get here turns off scheduled jobs and chat apps. For a daily update in WhatsApp, use OpenClaw’s own download and leave the computer running.",
  ],
  stackedit: [
    "Write a post, README or set of notes in Markdown on the left **while the finished page builds beside it and scrolls along as you type**. Nothing needs to be installed.",
    "Keep the original of anything long: files past about 250,000 characters can lose their ending in the browser, and a saved copy won’t bring the missing text back. Long manuscripts and files with pictures beside them are hard to keep there.",
  ],
  "super-productivity": [
    "Super Productivity combines a to-do list, a timer and a daily planner that adds up your time estimates. Give each task an estimate, block out your day, and **compare the time you planned with the time you spent**, which helps if you bill by the hour.",
    "Your tasks stay in this browser on one computer, with no account or phone sync. Use the full version from the maker if you add tasks from several devices.",
  ],
  plannotator: [
    "Plannotator helps you **review a plan before the work begins**. Open a proposal, revise the wording in a Markdown editor and attach questions to the exact passages that need a decision.",
    "It works on one local plan at a time.",
  ],
  "chrome-devtools": [
    "Chrome DevTools opens **Chromium’s inspection tools in their own session**, separate from your everyday browser. Inspect elements and computed styles, read console messages and watch network requests.",
    "Open a local page at phone width to check a layout issue without touching your signed-in browser profile.",
  ],
  "actual-budget": [
    "**Plan each month with envelope budgeting**, import an existing YNAB budget or start fresh, and see where your money went in reports.",
    "Set up envelopes for rent, groceries and scheduled bills, then check your spending at the end of the month. You can use it here without an account, with bank connections and sync turned off.",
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
  t3: [
    "Send comments on changed lines back to the agent",
    "Run checks in the built-in terminal",
    "Switch agents in the middle of a task",
  ],
  openclaw: [
    "Review the tools your assistant uses",
    "Save reusable instructions as skills",
    "Read and edit the notes your assistant remembers",
  ],
  opencode: [
    "Choose a free model or connect your own provider",
    "Resume an earlier coding session",
    "Review changed files beside test results",
  ],
  ghostty: [
    "Give each project its own tab",
    "Drag panes into a new arrangement",
    "Change settings in a text file",
  ],
  zed: [
    "Review Git changes alongside your code",
    "Run commands in the built-in terminal",
    "Keep your personal Zed settings separate",
  ],
  zen: [
    "Group pinned tabs into sidebar folders",
    "Preview a link in Glance without leaving the page",
    "Send a site to a workspace you choose",
  ],
  materialcraft: [
    "Start with a pattern from the library",
    "Rotate the 3D model beside the flat texture",
    "Label groups of blocks with frames and comments",
  ],
  dbeaver: [
    "Follow links between tables to see which columns to join",
    "Get table and column suggestions as you type",
    "Sort and filter rows without writing SQL",
  ],
  drawdb: [
    "Group related tables by color",
    "Arrange linked tables in layers",
    "Hide link labels before exporting a PNG",
  ],
  graphviz: [
    "Group related steps into labeled clusters",
    "Show direction with arrows or use plain lines",
    "Download a PNG or SVG",
  ],
  mermaid: [
    "Number the messages in a sequence diagram",
    "Show relationships between database tables",
    "Group steps into lanes for each team",
  ],
  excalidraw: [
    "Freehand drawing, shapes and text on an infinite canvas",
    "Arrows that stay attached when you move a shape",
    "Reusable shapes and symbols from libraries",
    "PNG and SVG exports, plus editable .excalidraw files",
  ],
  openpencil: [
    "Edit a main button and every copy follows",
    "Pin a comment to the spot you mean",
    "Draw custom shapes",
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
    "Share measurements and code with developers.",
  ],
  audacity: [
    "Trim and move several clips together.",
    "Spot a stray beep in the spectrogram and select it.",
    "Export a WAV you can open in Audition.",
  ],
  clips: [
    "Trim and split recordings on a timeline.",
    "Show your webcam picture over the screen.",
    "Collect comments and reactions on each recording’s page.",
    "Search the transcript to find a moment.",
  ],
  effectcraft: [
    "Use one layer’s shape to reveal another.",
    "Track movement in a shot.",
    "Remove a green-screen background.",
    "Set how each layer blends with the ones below.",
  ],
  filmcraft: [
    "Combine footage, music and titles on a multitrack timeline.",
    "Save your captions as a separate SRT file.",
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
    "Add effects such as compression, reverb and a de-esser.",
    "Arrange recordings alongside software instruments.",
    "Export the finished mix as WAV, AIFF or FLAC, but not MP3.",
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
    "Repeat page numbers and artwork with parent pages",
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
