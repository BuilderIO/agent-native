import type { GuideSlide, StudyClip } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.

/** A gallery picture that plays. */
export const clipSlide = (clip: StudyClip): GuideSlide => ({
  ...clip,
  src: clip.poster,
  clip,
});

export const hexDictation: StudyClip = {
  src: "/store-preview/guides/wispr-flow/hex-dictation-clip.mp4?v=3d05269104",
  poster:
    "/store-preview/guides/wispr-flow/hex-dictation-clip.webp?v=cde852495f",
  width: 1280,
  height: 800,
  alt: "Hex dictating the test passage into a blank document on Linux.",
};

export const openWhisprDictation: StudyClip = {
  src: "/store-preview/guides/wispr-flow/openwhispr-dictation-clip.mp4?v=633209d8c5",
  poster:
    "/store-preview/guides/wispr-flow/openwhispr-dictation-clip.webp?v=5db42d3536",
  width: 1280,
  height: 800,
  alt: "OpenWhispr dictating the test passage into a blank document on Linux.",
};

export const excalidrawPlan: StudyClip = {
  src: "/store-preview/apps/excalidraw-clip.mp4?v=be68080967",
  poster: "/store-preview/apps/excalidraw-clip.webp?v=e8ba8a33cb",
  width: 1280,
  height: 800,
  alt: "A shared-link access flowchart in Excalidraw. The Has access? diamond is dragged down with all three bound arrows following, then undone back to start.",
};

export const squooshColors: StudyClip = {
  src: "/store-preview/apps/squoosh-clip.mp4?v=5c92f30186",
  poster: "/store-preview/apps/squoosh-clip.webp?v=51c7c9d930",
  width: 1280,
  height: 800,
  alt: "A butterfly on green and pink leaves in Squoosh. The comparison line moves left to show the photo in eight colors, then right to show the original, and back to the middle.",
  caption: "The right side is set to eight colors on purpose.",
};

export const wordcraftReport: StudyClip = {
  src: "/store-preview/guides/word/wordcraft-report-clip.mp4?v=113d96b67e",
  poster: "/store-preview/guides/word/wordcraft-report-clip.webp?v=cfd2a9f896",
  width: 1280,
  height: 800,
  alt: "A travel report about Yosemite in WordCraft. The page scrolls from the title photo down to a chart of monthly visits with a comment beside it, then back to the top.",
};

export const lightcraftNightfall: StudyClip = {
  src: "/store-preview/guides/lightroom/lightcraft-nightfall-clip.mp4?v=6d74153c40",
  poster:
    "/store-preview/guides/lightroom/lightcraft-nightfall-clip.webp?v=4b7a0e7a96",
  width: 1280,
  height: 800,
  alt: "A white lighthouse, a wooden house and a windswept tree by the sea in LightCraft. A gradient moves down the photo and darkens it from the sky to the fence, then moves back up.",
};

export const effectcraftIntro: StudyClip = {
  src: "/store-preview/apps/effectcraft-clip.mp4?v=da61dd9737",
  poster: "/store-preview/apps/effectcraft-clip.webp?v=08a1c73cd4",
  width: 1280,
  height: 800,
  alt: "EffectCraft with its own intro title. Dragging the playhead forward brings in the letters, rings and tagline, then dragging it back shows them still coming in.",
};

export const openWebuiSwitchModel: StudyClip = {
  src: "/store-preview/guides/open-webui/open-webui-switch-model.mp4?v=97edfbe1bc",
  poster:
    "/store-preview/guides/open-webui/open-webui-switch-model.webp?v=ba40a5dbed",
  width: 1280,
  height: 800,
  alt: "Open WebUI 0.14.3 chat home showing the llama3.2:3b model selector where typing /model opens the model list, selecting qwen2.5:7b updates the selector in the same chat, then selecting llama3.2:3b again restores the original model",
};

export const univerFormulas: StudyClip = {
  src: "/store-preview/guides/univer/univer-formulas.mp4?v=57fcf11849",
  poster: "/store-preview/guides/univer/univer-formulas.webp?v=d5a2336568",
  width: 1280,
  height: 800,
  alt: "Univer Sheets bird-count table where typing =SUM(B2:E2) into the empty Annual cell for Pine Ridge calculates 190 on Enter, clicking the cell shows the formula while 190 stays displayed, then deleting it restores the empty cell",
};

export const univerFilterRegion: StudyClip = {
  src: "/store-preview/guides/univer/univer-filter-region.mp4?v=7b9e99d91f",
  poster: "/store-preview/guides/univer/univer-filter-region.webp?v=1c5c5824e6",
  width: 1280,
  height: 800,
  alt: "Univer Sheets fictional Regional sales table where the Region filter dropdown clears the selection and checks West only so Confirm leaves just the three West orders, then Select All and Confirm restore all nine orders",
};

export const univerOwnPage: StudyClip = {
  src: "/store-preview/guides/univer/univer-in-your-own-page.mp4?v=de1cc0ba84",
  poster:
    "/store-preview/guides/univer/univer-in-your-own-page.webp?v=fc677f8a64",
  width: 1280,
  height: 800,
  alt: "Univer Sheets 0.6.6 on loopback in a fictional Northwind Furniture quote page where changing Oak side chair quantity from 4 to 5 updates the live total to $3,360 and deposit to $1,008 beside the sheet, then undoing restores $3,140",
};

export const univerWhatCostsExtra: StudyClip = {
  src: "/store-preview/guides/univer/univer-what-costs-extra.mp4?v=6f4511bf36",
  poster:
    "/store-preview/guides/univer/univer-what-costs-extra.webp?v=51eae4fd8d",
  width: 1280,
  height: 800,
  alt: "Univer Sheets 1.6.3 on loopback with a fictional Regional sales table selected where the right-click Quick pivot item opens the free add-on sidebar with inferred Region, Month and Sales fields, Update pivot writes the totals sheet with Grand Total 3,767, then Undo returns to the original sheet",
};

export const openWebuiBringChats: StudyClip = {
  src: "/store-preview/guides/open-webui/open-webui-bring-chats.mp4?v=ba0eb9a919",
  poster:
    "/store-preview/guides/open-webui/open-webui-bring-chats.webp?v=f83a01c98b",
  width: 1280,
  height: 800,
  alt: "Open WebUI home where the Settings Data Controls Import Chats path imports three synthetic ChatGPT conversations, opening Garden watering schedule, then deleting the imported chats returns to the clean home",
};

export const openWebuiDocuments: StudyClip = {
  src: "/store-preview/guides/open-webui/open-webui-documents.mp4?v=86c23bc8b2",
  poster:
    "/store-preview/guides/open-webui/open-webui-documents.webp?v=82f8e97b8a",
  width: 1280,
  height: 800,
  alt: "Open WebUI home where attaching the synthetic garden-handbook.md file and typing When should I water the tomatoes? opens the rendered document preview pane beside the composer, then removing the file and clearing the input restores the clean home",
};

export const helioScales: StudyClip = {
  src: "/store-preview/guides/helio/helio-scales.mp4?v=57cc896193",
  poster: "/store-preview/guides/helio/helio-scales.webp?v=1e54528ce6",
  width: 1280,
  height: 800,
  alt: "Helio 3.18 for Mac with its built-in demo tune showing A Dorian and A Ionian sections where cycling the A Dorian key signature to A Phrygian changes the highlighted rows with notes unmoved, then cycling back restores A Dorian",
};

export const openWebuiAnotherTry: StudyClip = {
  src: "/store-preview/guides/open-webui/open-webui-another-try.mp4?v=b8be288b9c",
  poster:
    "/store-preview/guides/open-webui/open-webui-another-try.webp?v=50ee1d2c64",
  width: 1280,
  height: 800,
  alt: "Open WebUI 0.14.3 home with the synthetic Garden Guide model where asking When should I water the tomatoes? gets a first reply, Regenerate opens Suggest a change and Try Again produces a second reply at 2/2 with Previous and Next arrows, switching back shows 1/2, then deleting the chat returns to the clean home",
};

export const hyperframesFilm: StudyClip = {
  src: "/store-preview/apps/hyperframes-clip.mp4?v=82292a3368",
  poster: "/store-preview/apps/hyperframes-clip.webp?v=e45d350d90",
  width: 1280,
  height: 800,
  alt: "A film about Arctic Norway in HyperFrames. Dragging the playhead moves it from the title over a snowy river to a chart of daylight hours in Tromsø, then back to the title.",
};

export const hyperframesWithoutCode: StudyClip = {
  src: "/store-preview/guides/hyperframes-review/hyperframes-without-code.mp4?v=55e721fd38",
  poster:
    "/store-preview/guides/hyperframes-review/hyperframes-without-code.webp?v=0f1ee5dc82",
  width: 1280,
  height: 800,
  alt: "HyperFrames Studio preview of an Autumn show title card where clicking the title opens its Inspector settings, editing the words to Winter show and the size from 58px to 76px updates the preview live, then restoring Autumn show at 58px deselects the title",
};

export const solidcraftPlate: StudyClip = {
  src: "/store-preview/apps/solidcraft-clip.mp4?v=4cb7f431c6",
  poster: "/store-preview/apps/solidcraft-clip.webp?v=a9c3225a85",
  width: 1280,
  height: 800,
  alt: "A gray plate with a raised cylinder and two holes in SolidCraft. Dragging turns the view about a third of the way around the part, then back to where it started.",
};

export const solidcraftRevisePart: StudyClip = {
  src: "/store-preview/guides/solidcraft-review/solidcraft-revise-a-part.mp4?v=8a9c25c9d2",
  poster:
    "/store-preview/guides/solidcraft-review/solidcraft-revise-a-part.webp?v=ac91e7005e",
  width: 1280,
  height: 800,
  alt: "SolidCraft web app editing the Holes sketch on the Sample Plate, changing one bolt hole diameter from 10.10 mm to 16.00 mm so the 3D plate rebuilds, then undoing back to the original size",
};

export const solidcraftInspectSection: StudyClip = {
  src: "/store-preview/guides/solidcraft-review/solidcraft-inspect-a-section.mp4?v=46b0c85ccb",
  poster:
    "/store-preview/guides/solidcraft-review/solidcraft-inspect-a-section.webp?v=eb6a7f208c",
  width: 1280,
  height: 800,
  alt: "SolidCraft showing its built-in Sample Plate part where opening Section Analysis at 25 mm slices a hatched cutaway through the central boss bore and both side holes so every hole is visibly open all the way through, then closing the section restores the solid plate",
};

export const figcraftCards: StudyClip = {
  src: "/store-preview/guides/figcraft/figcraft-cards-clip.mp4?v=9b7ab6f096",
  poster:
    "/store-preview/guides/figcraft/figcraft-cards-clip.webp?v=8fd019d005",
  width: 1280,
  height: 800,
  alt: "A travel page in FigCraft with a title card and six trip cards. The page narrows, the cards wrap into fewer columns, then the page widens again.",
};

export const graphvizEdit: StudyClip = {
  src: "/store-preview/apps/graphviz-clip.mp4?v=b6c3777a07",
  poster: "/store-preview/apps/graphviz-clip.webp?v=77e5ddb6a1",
  width: 1280,
  height: 800,
  alt: "Graphviz Online with its sample diagram of two linked processes. The diagram slides down and to the right, then back. Then the first group’s label changes from process #1 to process #1 revised, in the text and the drawing, and changes back.",
};

export const graphvizLayout: StudyClip = {
  src: "/store-preview/guides/graphviz-review/graphviz-layout-clip.mp4?v=2f7482ae94",
  poster:
    "/store-preview/guides/graphviz-review/graphviz-layout-clip.webp?v=6bb8566d52",
  width: 1280,
  height: 800,
  alt: "A made-up list of ferry routes in Graphviz Online. Choosing circo in the Engine menu redraws the map with Harbor in the middle and the other stops around it. The map is moved and put back, then dot brings back the first layout.",
};

export const graphvizNetwork: StudyClip = {
  src: "/store-preview/guides/graphviz-review/network-graphviz-clip.mp4?v=cacbb42aca",
  poster:
    "/store-preview/guides/graphviz-review/network-graphviz-clip.webp?v=4b48790314",
  width: 1280,
  height: 800,
  alt: "Airline routes laid out as a network with the fdp engine in Graphviz Online, with the DOT text on the left and the graph on the right. Dragging pans the whole network inside the frame, then back to where it started.",
};

export const graphvizFormat: StudyClip = {
  src: "/store-preview/guides/graphviz-review/picture-graphviz-clip.mp4?v=cc5efe1645",
  poster:
    "/store-preview/guides/graphviz-review/picture-graphviz-clip.webp?v=7e80bf83e3",
  width: 1280,
  height: 800,
  alt: "Graphviz Online with its text hidden, showing a circle of cities and their airline routes. The format changes from SVG to PNG, which shows the picture much larger, then changes back.",
};

export const graphvizFlowchart: StudyClip = {
  src: "/store-preview/guides/graphviz-review/graphviz-flowchart.mp4?v=6df7eeae3f",
  poster:
    "/store-preview/guides/graphviz-review/graphviz-flowchart.webp?v=4716628466",
  width: 1280,
  height: 800,
  alt: "Graphviz Online with a fictional flight-delay flowchart where typing C -> D; connects Announce to Board live in the preview, then restoring the original text disconnects Board again",
};

export const graphvizShare: StudyClip = {
  src: "/store-preview/guides/graphviz-review/graphviz-share.mp4?v=45c1aa4af9",
  poster:
    "/store-preview/guides/graphviz-review/graphviz-share.webp?v=be4148f382",
  width: 1280,
  height: 800,
  alt: "Graphviz Online with a fictional circular routes map beside its DOT editor where panning the map and hiding the editor gives the map the whole window, then showing the editor again restores the split view",
};

export const graphvizExact: StudyClip = {
  src: "/store-preview/guides/graphviz-review/graphviz-exact.mp4?v=ada2388b97",
  poster:
    "/store-preview/guides/graphviz-review/graphviz-exact.webp?v=a496524c18",
  width: 1280,
  height: 800,
  alt: 'Graphviz Online with a fictional circular routes graph in dot layout where switching Engine to neato and typing HillStation [pos="1,5!"] pins HillStation at top-center while the other places settle around it, then undoing and switching back to dot restores the layout',
};

export const graphvizArrange: StudyClip = {
  src: "/store-preview/guides/graphviz-review/graphviz-arrange.mp4?v=cc48b78807",
  poster:
    "/store-preview/guides/graphviz-review/graphviz-arrange.webp?v=cd4b718345",
  width: 1280,
  height: 800,
  alt: "Graphviz Online with a fictional three-cluster routes diagram in horizontal LR layout where double-clicking LR and typing TB redraws the clusters vertically, then undoing typing restores the exact horizontal layout",
};

export const kdenlivePlay: StudyClip = {
  src: "/store-preview/guides/kdenlive/kdenlive-play-clip.mp4?v=98182d4c76",
  poster: "/store-preview/guides/kdenlive/kdenlive-play-clip.webp?v=03c86ae1c9",
  width: 1280,
  height: 800,
  alt: "Kdenlive on a Mac with a sunset clip and a lighthouse clip on two video tracks. The playhead runs along the timeline while the lighthouse beam turns in the preview, stops, then goes back to where it started.",
};

export const filmcraftDesktop: StudyClip = {
  src: "/store-preview/guides/filmcraft/filmcraft-desktop-clip.mp4?v=d0e43255b4",
  poster:
    "/store-preview/guides/filmcraft/filmcraft-desktop-clip.webp?v=114703a6be",
  width: 1280,
  height: 800,
  alt: "FilmCraft 0.21.1 for Mac with its built-in Demo Project. Dragging the playhead moves the preview from an ocean sunset to an aurora, then back to the sunset.",
};

export const filmcraftTrim: StudyClip = {
  src: "/store-preview/guides/filmcraft/filmcraft-trim-clip.mp4?v=c3874f683e",
  poster:
    "/store-preview/guides/filmcraft/filmcraft-trim-clip.webp?v=1040c3e32e",
  width: 1280,
  height: 800,
  alt: "FilmCraft with its built-in Demo Project open on a timeline. A smooth wipe shows the Neon_Loop shot selected with its properties open on the right and trimmed shorter from the right edge across video track V1 and audio track A1.",
};

export const stackeditNotes: StudyClip = {
  src: "/store-preview/apps/stackedit-clip.mp4?v=6e43c3dc7a",
  poster: "/store-preview/apps/stackedit-clip.webp?v=e5ca5be137",
  width: 1280,
  height: 800,
  alt: "StackEdit with Markdown notes on the left and the formatted page on the right. Both sides scroll to a checklist, where an item gets more text and a check mark. Then the edits are undone and the page scrolls back to the top.",
};

export const stackeditLivePreview: StudyClip = {
  src: "/store-preview/guides/stackedit/stackedit-live-preview-clip.mp4?v=ba02ed9215",
  poster:
    "/store-preview/guides/stackedit/stackedit-live-preview-clip.webp?v=e587c1a026",
  width: 1280,
  height: 800,
  alt: "A made-up Trail workshop brief open in StackEdit. Typing a Checklist heading and a bold checked task in Markdown on the left renders the formatted heading and checked box live on the right, then restores the start.",
};

export const stackeditMath: StudyClip = {
  src: "/store-preview/guides/stackedit/stackedit-math-in-stackedit.mp4?v=1acbf83e72",
  poster:
    "/store-preview/guides/stackedit/stackedit-math-in-stackedit.webp?v=93602c2c7b",
  width: 1280,
  height: 800,
  alt: "StackEdit split editor where typing a display-math block with v = lambda f in the Markdown pane renders the KaTeX equation in the live preview, then deleting the block restores the seed note",
};

export const stackeditMermaidPreview: StudyClip = {
  src: "/store-preview/guides/stackedit/stackedit-mermaid-preview.mp4?v=405079bcec",
  poster:
    "/store-preview/guides/stackedit/stackedit-mermaid-preview.webp?v=6841a378f1",
  width: 1280,
  height: 800,
  alt: "StackEdit split view with a fictional Seedling care Markdown note on the left and its preview on the right where typing a Mermaid flowchart block renders a Seed, Sprout, Repot diagram live in the preview, then removing the block restores the original note",
};

export const stackeditKeepingNotesSafe: StudyClip = {
  src: "/store-preview/guides/stackedit/stackedit-keeping-notes-safe.mp4?v=2b582416a6",
  poster:
    "/store-preview/guides/stackedit/stackedit-keeping-notes-safe.webp?v=c2c6e96c07",
  width: 1280,
  height: 800,
  alt: "StackEdit split editor with a fictional Autumn trip notes Markdown note where opening Import and Export shows Export as Markdown highlighted in the panel, then closing the panel returns to the split editor",
};

export const stackeditSync: StudyClip = {
  src: "/store-preview/guides/stackedit/stackedit-sync-in-stackedit.mp4?v=23bf641052",
  poster:
    "/store-preview/guides/stackedit/stackedit-sync-in-stackedit.webp?v=93a8430d4b",
  width: 1280,
  height: 800,
  alt: "StackEdit web editor signed out with a fictional Autumn trip notes Markdown note where opening Synchronize from the side menu lists Dropbox, GitHub, GitLab and Google Drive account links with no account connected, then closing returns to the note",
};

export const readestReader: StudyClip = {
  src: "/store-preview/apps/readest-clip.mp4?v=7e7fcf9dc9",
  poster: "/store-preview/apps/readest-clip.webp?v=bec602d617",
  width: 1280,
  height: 800,
  alt: "Readest Web showing Chapter 1 of The Scarlet Letter in two columns. The table of contents sidebar on the left scrolls down through the chapters and back to Chapter 1.",
};

export const drawdbSchema: StudyClip = {
  src: "/store-preview/guides/drawdb/drawdb-schema-clip.mp4?v=845c7dc5ff",
  poster: "/store-preview/guides/drawdb/drawdb-schema-clip.webp?v=093ce5cdc5",
  width: 1280,
  height: 800,
  alt: "drawDB with its built-in twelve-table database schema. The hosts table card is dragged down and left while its relationship lines redraw live, then dragged back to its starting spot.",
};

export const superProductivityTasks: StudyClip = {
  src: "/store-preview/apps/super-productivity-clip.mp4?v=333589501d",
  poster: "/store-preview/apps/super-productivity-clip.webp?v=8efe7e8306",
  width: 1280,
  height: 800,
  alt: "Today’s list in Super Productivity with three made-up tasks. The pointer checks off the first task so it moves into Completed Tasks, then unchecks it so it returns to Today.",
};

export const comfyuiReopenWorkflow: StudyClip = {
  src: "/store-preview/guides/comfyui/comfyui-reopen-workflow.mp4?v=4f026785eb",
  poster:
    "/store-preview/guides/comfyui/comfyui-reopen-workflow.webp?v=1f4c374027",
  width: 1280,
  height: 800,
  alt: "ComfyUI blank canvas where dropping a saved workflow PNG restores four connected nodes (Load Image, Upscale Image, Sharpen Image and Preview Image) with their settings and an empty preview, then clearing the workflow returns to the blank canvas",
};

export const comfyuiBoxes: StudyClip = {
  src: "/store-preview/guides/comfyui/comfyui-boxes.mp4?v=3b943b1e35",
  poster: "/store-preview/guides/comfyui/comfyui-boxes.webp?v=5464979842",
  width: 1280,
  height: 800,
  alt: "ComfyUI 0.50.0 frontend 1.62.4 on CPU loopback with a synthetic garden image workflow where scrubbing the middle Upscale Image box from 512 to 1024 and dragging it right and back keeps links wired, then typing 512 back restores the starting workflow",
};

export const codeServerEdit: StudyClip = {
  src: "/store-preview/apps/code-server-clip.mp4?v=44297f24a9",
  poster: "/store-preview/apps/code-server-clip.webp?v=fdba94f67b",
  width: 1280,
  height: 800,
  alt: "A TypeScript file open in VS Code (OSS). Searching for the word morning highlights it on lines 1 and 4. A comment is typed at the bottom, then deleted, and the file is back to how it started.",
};

export const codeServerFold: StudyClip = {
  src: "/store-preview/apps/code-server-fold-clip.mp4?v=fb6bf9f810",
  poster: "/store-preview/apps/code-server-fold-clip.webp?v=22b7e57942",
  width: 1280,
  height: 800,
  alt: "A TypeScript file open in VS Code (OSS). Moving to the plan function on line 6 and folding it collapses the function body on line 7. Unfolding restores line 7, then the cursor returns to line 1.",
};

export const codeServerQuickOpen: StudyClip = {
  src: "/store-preview/guides/code-server/code-server-quick-open.mp4?v=f5d2f43b59",
  poster:
    "/store-preview/guides/code-server/code-server-quick-open.webp?v=8204cc1134",
  width: 1280,
  height: 800,
  alt: "VS Code editor on slots.ts where Cmd+P Quick Open filters to SlotPicker.tsx, clicking it switches the editor to that file and scrolls inside it, then closing the tab returns to slots.ts",
};

export const codeServerOpenFiles: StudyClip = {
  src: "/store-preview/guides/code-server/code-server-open-files.mp4?v=09783d6da7",
  poster:
    "/store-preview/guides/code-server/code-server-open-files.webp?v=ea81b25635",
  width: 1280,
  height: 800,
  alt: "code-server 4.151.0 loopback with six open shop-app tabs where Command-P Quick Open lists every open file and typing .test narrows it to cart.test.ts and tax.test.ts, then Escape and clicking cart.ts restores the starting tabs",
};

export const codeServerExtensions: StudyClip = {
  src: "/store-preview/guides/code-server/code-server-extensions.mp4?v=32544e1dd4",
  poster:
    "/store-preview/guides/code-server/code-server-extensions.webp?v=e240e672a8",
  width: 1280,
  height: 800,
  alt: "code-server 4.151.0 on loopback with a synthetic pricing.ts workspace open where the Extensions sidebar search for @id:python.vscode-pylance shows No extensions found, then clearing the search restores the Explorer and pricing.ts",
};

export const wordcraftLongDocuments: StudyClip = {
  src: "/store-preview/guides/wordcraft/wordcraft-long-documents.mp4?v=0ebc57c9ec",
  poster:
    "/store-preview/guides/wordcraft/wordcraft-long-documents.webp?v=2be8dab791",
  width: 1280,
  height: 800,
  alt: "WordCraft web 0.21.0 with a fictional Winter Light Archive Report where References and Table of Contents builds an Automatic Table 1 contents list from the headings at the top of the document, then undoing removes it back to the starting view",
};

export const wordcraftItalic: StudyClip = {
  src: "/store-preview/guides/word/wordcraft-italic-clip.mp4?v=e7ce7f8907",
  poster: "/store-preview/guides/word/wordcraft-italic-clip.webp?v=293d13e80b",
  width: 1280,
  height: 800,
  alt: "The Open Studio Handbook template in WordCraft. Dragging across “share a studio?” in the heading and clicking Italic slants the selection, then clicking Italic again returns it to upright text.",
};

export const wordcraftAlign: StudyClip = {
  src: "/store-preview/guides/word/wordcraft-align-clip.mp4?v=aaf855fce3",
  poster: "/store-preview/guides/word/wordcraft-align-clip.webp?v=ab1ec96ab7",
  width: 1280,
  height: 800,
  alt: "The Open Studio Handbook template in WordCraft 0.21.0. Clicking the Why share a studio? heading and choosing Center align centers the heading on the page, then clicking Left align returns it to the left margin. A last click puts the cursor back in the title.",
};

export const wordcraftList: StudyClip = {
  src: "/store-preview/guides/word/wordcraft-list-clip.mp4?v=42fb9b54cb",
  poster: "/store-preview/guides/word/wordcraft-list-clip.webp?v=8476627a3d",
  width: 1280,
  height: 800,
  alt: "A made-up four-line Harbor checklist memo in WordCraft 0.21.0. Selecting the three checklist lines and clicking Bullets turns them into an indented bulleted list, then clicking Bullets again restores plain lines.",
};

export const squooshQuality: StudyClip = {
  src: "/store-preview/guides/squoosh/squoosh-quality.mp4?v=cbaddbbbdf",
  poster: "/store-preview/guides/squoosh/squoosh-quality.webp?v=a5358f61e1",
  width: 1280,
  height: 800,
  alt: "Squoosh on loopback with the Heceta Head Lighthouse photograph by Carol M. Highsmith where stepping the MozJPEG Quality slider down from 75 to 11 cuts the file from 374 kB to 48.8 kB with blocky sky and broken edges, dragging the compare handle reveals the compressed side, then restoring Quality 75 returns to the start",
};

export const openslideDeck: StudyClip = {
  src: "/store-preview/apps/openslide-clip.mp4?v=79d9a6eda7",
  poster: "/store-preview/apps/openslide-clip.webp?v=a19f1692a3",
  width: 1280,
  height: 800,
  alt: "Open Slide with a made-up Product Launch Brief deck. Clicking slide two opens the traction slide, then clicking slide one returns to the cover.",
};

export const memosExplore: StudyClip = {
  src: "/store-preview/apps/memos-clip.mp4?v=161b520157",
  poster: "/store-preview/apps/memos-clip.webp?v=50d1c5e2eb",
  width: 1280,
  height: 800,
  alt: "Memos’ public demo timeline with tags and a calendar on the left. The feed scrolls down to a Point Reyes sunset sketch note and a quote note, then scrolls back to the top.",
};

export const memosShareList: StudyClip = {
  src: "/store-preview/guides/memos/memos-share-a-list.mp4?v=6e05c2377f",
  poster: "/store-preview/guides/memos/memos-share-a-list.webp?v=ab569f81ea",
  width: 1280,
  height: 800,
  alt: "Memos showing a fictional Weekend camping pack list checklist, opening Share and Manage share links, then selecting 7 days in the link expiry menu without creating a link",
};

export const memosLookAfter: StudyClip = {
  src: "/store-preview/guides/memos/memos-look-after-memos.mp4?v=bc509da342",
  poster:
    "/store-preview/guides/memos/memos-look-after-memos.webp?v=e0ee33b9da",
  width: 1280,
  height: 800,
  alt: "Memos 26.11.3 on loopback with a fictional Weekend camping pack list memo where opening the memo detail from its timestamp shows Edit, Write a comment and Share actions on this own server, then Home returns to the timeline",
};

export const memosCapturePlatforms: StudyClip = {
  src: "/store-preview/guides/memos/memos-capture-and-platforms.mp4?v=eb8e4b57ab",
  poster:
    "/store-preview/guides/memos/memos-capture-and-platforms.webp?v=04df9101a4",
  width: 1280,
  height: 800,
  alt: "Memos 26.11.3 on loopback with a fictional Weekend camping pack list memo where opening its detail from the timestamp and expanding Share shows Copy Link, Share as image and Manage share links with no link created, then Home returns to the timeline",
};

export const memosOrganizeByTag: StudyClip = {
  src: "/store-preview/guides/memos/memos-organize-by-tag.mp4?v=b618cec163",
  poster: "/store-preview/guides/memos/memos-organize-by-tag.webp?v=ee371c7a30",
  width: 1280,
  height: 800,
  alt: "Memos full timeline feed with a Tags sidebar where clicking #garden filters the feed to the single Balcony garden checklist note, then clicking #garden again restores all notes",
};

export const memosFindNote: StudyClip = {
  src: "/store-preview/guides/memos/memos-find-a-note.mp4?v=b91fb23d7d",
  poster: "/store-preview/guides/memos/memos-find-a-note.webp?v=bea27afb96",
  width: 1280,
  height: 800,
  alt: "Memos feed showing three fictional notes where typing notebook in Search filters to the two matching notes with notebook highlighted, then removing the filter restores all three notes",
};

export const openpencilCard: StudyClip = {
  src: "/store-preview/apps/openpencil-clip.mp4?v=29d776d982",
  poster: "/store-preview/apps/openpencil-clip.webp?v=e4c50bba71",
  width: 1280,
  height: 800,
  alt: "The Summit Pass card in OpenPencil. The coral EARLY ACCESS badge is dragged to the right, then back to its starting place.",
};

export const markmapTree: StudyClip = {
  src: "/store-preview/apps/markmap-clip.mp4?v=38b8ba0299",
  poster: "/store-preview/apps/markmap-clip.webp?v=43a14205b9",
  width: 1280,
  height: 800,
  alt: "Markmap with a made-up weekend plan in Markdown on the left and a branching mind map on the right. Pack layers becomes Pack layers and gloves, a new Sunset swim branch takes over the three items from Beach picnic, and Trail snacks becomes Trail snacks and maps. The count goes from 18 to 19 nodes. Deleting the edits brings back the first map.",
};

export const excalidrawStroke: StudyClip = {
  src: "/store-preview/guides/excalidraw/excalidraw-stroke-clip.mp4?v=b45fabb357",
  poster:
    "/store-preview/guides/excalidraw/excalidraw-stroke-clip.webp?v=595a4e7eb1",
  width: 1280,
  height: 800,
  alt: "Two labeled component boxes (Share dialog and Access check) joined by an arrow in Excalidraw. Selecting both and entering a muted blue hex color updates both outlines and labels to blue, then undo restores charcoal.",
};

export const excalidrawMermaid: StudyClip = {
  src: "/store-preview/guides/excalidraw/excalidraw-mermaid-clip.mp4?v=7ee8cb3358",
  poster:
    "/store-preview/guides/excalidraw/excalidraw-mermaid-clip.webp?v=a89a2a664b",
  width: 1280,
  height: 800,
  alt: "In a flowchart created from Mermaid, the Request access box moves down and its No arrow follows. Undo returns the box to its original position.",
};

export const excalidrawJoinLive: StudyClip = {
  src: "/store-preview/guides/excalidraw/excalidraw-join-without-signing-up.mp4?v=1626aa5b62",
  poster:
    "/store-preview/guides/excalidraw/excalidraw-join-without-signing-up.webp?v=12f9a3be2a",
  width: 1280,
  height: 800,
  alt: "Two signed-out Excalidraw windows side by side in one live room where a guest draws a Guest idea box that appears live on the host canvas, then Undo removes it on both screens",
};

export const excalidrawArrowsAttached: StudyClip = {
  src: "/store-preview/guides/excalidraw/excalidraw-arrows-stay-attached.mp4?v=ec8edb6def",
  poster:
    "/store-preview/guides/excalidraw/excalidraw-arrows-stay-attached.webp?v=253d6a36a5",
  width: 1280,
  height: 800,
  alt: "Excalidraw canvas with Draft, Review and Publish boxes where dragging the Review box down stretches both bound arrows so they stay attached to it, then Undo returns Review and both arrows to their starting places",
};

export const excalidrawTypedFlowchart: StudyClip = {
  src: "/store-preview/guides/excalidraw/excalidraw-typed-flowchart.mp4?v=2e46c62ed3",
  poster:
    "/store-preview/guides/excalidraw/excalidraw-typed-flowchart.webp?v=d136ecda62",
  width: 1280,
  height: 800,
  alt: "Blank Excalidraw canvas where opening Mermaid to Excalidraw previews a four-step Brief, Draft, Review, Ship flowchart and inserts it as editable shapes on the canvas, then undoing clears the canvas back to the start",
};

export const excalidrawManyDrawings: StudyClip = {
  src: "/store-preview/guides/excalidraw/excalidraw-many-drawings.mp4?v=2d4e3f87cf",
  poster:
    "/store-preview/guides/excalidraw/excalidraw-many-drawings.webp?v=5f2b2f7d35",
  width: 1280,
  height: 800,
  alt: "Excalidraw web app with a Draft, Review and Publish diagram where the Save to dialog opens showing Save to disk, Shareable link and Excalidraw+ options, then Escape closes the dialog back to the diagram",
};

export const excalidrawCustomerReady: StudyClip = {
  src: "/store-preview/guides/excalidraw/excalidraw-customer-ready.mp4?v=c9ca1f625e",
  poster:
    "/store-preview/guides/excalidraw/excalidraw-customer-ready.webp?v=35a6c34f78",
  width: 1280,
  height: 800,
  alt: "Excalidraw web app where drawing two labeled boxes for On-call engineer and Support queue, selecting both and clicking the red Stroke swatch tints both outlines and label text red at once, then restoring black and deleting returns to the blank canvas",
};

export const pdfcraftRotate: StudyClip = {
  src: "/store-preview/guides/pdfcraft/pdfcraft-rotate-clip.mp4?v=89a5fcfb3b",
  poster:
    "/store-preview/guides/pdfcraft/pdfcraft-rotate-clip.webp?v=c2134c6301",
  width: 1280,
  height: 800,
  alt: "PdfCraft’s Organize pages view with a made-up three-page PDF. Clicking the rotate button under page two turns it clockwise through four quarter turns back to upright.",
};

export const pdfcraftPageJump: StudyClip = {
  src: "/store-preview/guides/pdfcraft/pdfcraft-page-jump-clip.mp4?v=3a8fe60593",
  poster:
    "/store-preview/guides/pdfcraft/pdfcraft-page-jump-clip.webp?v=f6d72cef5e",
  width: 1280,
  height: 800,
  alt: "PdfCraft’s Organize pages view with a made-up two-page PDF. Clicking the page 2 thumbnail selects it and changes Pages selected from 1 to 2, then clicking page 1 selects that page again.",
};

export const gridcraftEdit: StudyClip = {
  src: "/store-preview/apps/gridcraft-clip.mp4?v=e5a4745116",
  poster: "/store-preview/apps/gridcraft-clip.webp?v=0a645fc169",
  width: 1280,
  height: 800,
  alt: "GridCraft web edition with a made-up monthly visits and sales table. Cell B2 changes from 120 to 165, then changes back to 120.",
};

export const gridcraftFill: StudyClip = {
  src: "/store-preview/guides/gridcraft/gridcraft-fill-clip.mp4?v=f39ccd5d51",
  poster:
    "/store-preview/guides/gridcraft/gridcraft-fill-clip.webp?v=1105f3b6f8",
  width: 1280,
  height: 800,
  alt: "GridCraft’s web edition with a made-up Month and Trips table. Cells A1 and B1 are selected, and choosing yellow under Fill Color highlights the header row. Choosing No Fill then clears it.",
};

export const gridcraftPivot: StudyClip = {
  src: "/store-preview/guides/gridcraft/pivot-gridcraft-clip.mp4?v=c76c73ea4d",
  poster:
    "/store-preview/guides/gridcraft/pivot-gridcraft-clip.webp?v=abe1487cd2",
  width: 1280,
  height: 800,
  alt: "A PivotTable in GridCraft’s web edition with made-up sales for four regions. Moving Month from Rows to Columns turns the long list into a small table with one column per month, then Month moves back.",
};

export const gridcraftFormula: StudyClip = {
  src: "/store-preview/guides/gridcraft/formula-gridcraft-clip.mp4?v=8a8afd5d53",
  poster:
    "/store-preview/guides/gridcraft/formula-gridcraft-clip.webp?v=53a1cef33a",
  width: 1280,
  height: 800,
  alt: "A made-up equipment list in GridCraft’s web edition. Changing the Item ID from EQ-101 to EQ-102 updates the XLOOKUP price from 129 to 179, the price cell opens to show the formula, then EQ-101 returns.",
};

export const gridcraftCharts: StudyClip = {
  src: "/store-preview/guides/gridcraft/gridcraft-charts.mp4?v=3abf36590d",
  poster: "/store-preview/guides/gridcraft/gridcraft-charts.webp?v=5a76f3e976",
  width: 1280,
  height: 800,
  alt: "GridCraft sheet with a fictional Month and Sales table selected where Insert and Clustered Column creates a Sales column chart beside the data, then undoing and reselecting the table restores the exact starting selection",
};

export const gridcraftCompareReshape: StudyClip = {
  src: "/store-preview/guides/gridcraft/gridcraft-compare-and-reshape.mp4?v=21b7e2f6ea",
  poster:
    "/store-preview/guides/gridcraft/gridcraft-compare-and-reshape.webp?v=0b2457f06c",
  width: 1280,
  height: 800,
  alt: "GridCraft web edition with a wide Region, Jan, Feb and Mar table selected where Data and Unpivot Columns reshapes it into six tidy Region, Month and Sales rows on a new Sheet1 (Unpivoted) sheet, then undoing restores the wide table",
};

export const gridcraftFormulas: StudyClip = {
  src: "/store-preview/guides/gridcraft/gridcraft-formulas.mp4?v=019aadc85f",
  poster:
    "/store-preview/guides/gridcraft/gridcraft-formulas.webp?v=6db0e5bc74",
  width: 1280,
  height: 800,
  alt: "GridCraft web edition on loopback with a fictional parts list where typing =XLOOKUP(D2,A2:A6,B2:B6) under Lookup Monitor arm calculates 129 live, reselecting the result shows the formula beside 129, then undoing removes it back to the empty cell",
};

export const gridcraftMacros: StudyClip = {
  src: "/store-preview/guides/gridcraft/gridcraft-macros.mp4?v=ffcc9003a5",
  poster: "/store-preview/guides/gridcraft/gridcraft-macros.webp?v=eb964bce5e",
  width: 1280,
  height: 800,
  alt: "GridCraft web edition on loopback with a blank sheet where recording a macro named Answer42 types 42 at B2, stopping and running it at B5 replays 42 with a Ran macro Answer42 toast, then three undos restore the blank sheet",
};

export const gridcraftPivottables: StudyClip = {
  src: "/store-preview/guides/gridcraft/gridcraft-pivottables.mp4?v=9338651b33",
  poster:
    "/store-preview/guides/gridcraft/gridcraft-pivottables.webp?v=2341e6ae65",
  width: 1280,
  height: 800,
  alt: "GridCraft web edition on loopback with a fictional Region, Month and Sales table selected where Insert PivotTable, checking Region, Month and Sales and moving Month to Column Labels shows regions by Feb, Jan and Mar totaling 1803, then moving Month back and undoing restores the selected table",
};

export const superProductivityPriority: StudyClip = {
  src: "/store-preview/guides/super-productivity/super-productivity-priority-clip.mp4?v=970af3d388",
  poster:
    "/store-preview/guides/super-productivity/super-productivity-priority-clip.webp?v=71b4727202",
  width: 1280,
  height: 800,
  alt: "Three made-up tasks in Super Productivity’s Today view. Opening the detail panel for Draft field report sets its priority to High, then sets it back to None and closes the panel.",
};

export const superProductivityPlanDay: StudyClip = {
  src: "/store-preview/guides/super-productivity/super-productivity-plan-a-day.mp4?v=ca9f4db18f",
  poster:
    "/store-preview/guides/super-productivity/super-productivity-plan-a-day.webp?v=99e11de807",
  width: 1280,
  height: 800,
  alt: "Super Productivity web app Today view with three fictional tasks totaling about nine hours estimated where planning Order supplies for tomorrow removes it leaving two tasks at about seven hours, then planning it for today from Inbox restores three tasks at about nine hours",
};

export const superProductivityTrackTime: StudyClip = {
  src: "/store-preview/guides/super-productivity/super-productivity-track-time.mp4?v=02626f827e",
  poster:
    "/store-preview/guides/super-productivity/super-productivity-track-time.webp?v=885cfb8fcc",
  width: 1280,
  height: 800,
  alt: "Super Productivity Today list where starting the live timer on Sketch garden layout runs until Working today ticks to 1m against its 30m estimate, then pausing and resetting Time Spent to 0m restores the starting view",
};

export const superProductivityIntegrationsFocus: StudyClip = {
  src: "/store-preview/guides/super-productivity/super-productivity-integrations-and-focus.mp4?v=c5490d981a",
  poster:
    "/store-preview/guides/super-productivity/super-productivity-integrations-and-focus.webp?v=c136f5157e",
  width: 1280,
  height: 800,
  alt: "Super Productivity web app 20.4.0WB with two fictional Today tasks where Settings, Plugins and Integrations lists issue provider plugins including GitHub Issues with none connected, then Today returns to the starting list",
};

export const syncthingFolder: StudyClip = {
  src: "/store-preview/apps/syncthing-clip.mp4?v=9f847013c3",
  poster: "/store-preview/apps/syncthing-clip.webp?v=747cf7f4b2",
  width: 1280,
  height: 800,
  alt: "Syncthing 2.2.0 on Studio Mac. The Studio Archive folder card expands to show its details, then collapses back.",
};

export const syncthingFileVersioning: StudyClip = {
  src: "/store-preview/guides/dropbox/syncthing-file-versioning.mp4?v=d8f3c0a6b4",
  poster:
    "/store-preview/guides/dropbox/syncthing-file-versioning.webp?v=0ad70bc2a1",
  width: 1280,
  height: 800,
  alt: "Syncthing main page listing a fictional Studio drafts folder where opening Edit and the File Versioning tab, then choosing Simple File Versioning, shows its Keep Versions options, then closing restores the main page",
};

export const drawdbEdit: StudyClip = {
  src: "/store-preview/guides/drawdb/drawdb-edit-clip.mp4?v=1cf077bccc",
  poster: "/store-preview/guides/drawdb/drawdb-edit-clip.webp?v=dcf2868a61",
  width: 1280,
  height: 800,
  alt: "The made-up Botanic garden schema in drawDB. Expanding the gardens table in the sidebar and clicking Add column adds a fifth row to the table card and raises Problems from 0 to 2, then undoing and collapsing returns the schema to the start.",
};

export const drawdbSql: StudyClip = {
  src: "/store-preview/guides/drawdb-review/drawdb-sql.mp4?v=86b50d1f57",
  poster: "/store-preview/guides/drawdb-review/drawdb-sql.webp?v=a6f09dc080",
  width: 1280,
  height: 800,
  alt: "drawDB web editor importing a fictional PostgreSQL file with three tables and one view, showing Tables (3), Views (0) and Problems 0 with no warning, then clearing back to the blank canvas",
};

export const openslideNotes: StudyClip = {
  src: "/store-preview/apps/openslide-notes-clip.mp4?v=55460922e7",
  poster: "/store-preview/apps/openslide-notes-clip.webp?v=bcb5874b44",
  width: 1280,
  height: 800,
  alt: "Open Slide with the built-in Product Launch Brief sample deck. Opening the Notes bar shows speaker notes for slide 1, appends Ship Feb 18. to the end, removes that addition, and closes the Notes panel.",
};

export const soundcraftZoom: StudyClip = {
  src: "/store-preview/guides/audition/soundcraft-zoom-clip.mp4?v=bec1cda3ac",
  poster:
    "/store-preview/guides/audition/soundcraft-zoom-clip.webp?v=3f62a2b33e",
  width: 1280,
  height: 800,
  alt: "SoundCraft with the Midnight Groove session and a made-up harbor arpeggio track. Zooming in on the timeline shows the new track’s sound as a smooth wave, then zooming back out returns to the wider view.",
};

export const soundcraftMixer: StudyClip = {
  src: "/store-preview/guides/audition/soundcraft-mixer-clip.mp4?v=bbe45c7db9",
  poster:
    "/store-preview/guides/audition/soundcraft-mixer-clip.webp?v=201c73252b",
  width: 1280,
  height: 800,
  alt: "The mixer in SoundCraft’s web edition with ten channels. In the Maximizer on the master channel, the threshold is dragged from 0 down to −17 dB, then back to 0.",
};

export const figcraftRadius: StudyClip = {
  src: "/store-preview/guides/figcraft/figcraft-radius-clip.mp4?v=0b0b309b7a",
  poster:
    "/store-preview/guides/figcraft/figcraft-radius-clip.webp?v=7f0cc8e578",
  width: 1280,
  height: 800,
  alt: "A rectangle in FigCraft changes from sharp corners to rounded corners and back again as the corner radius changes.",
};

export const lightcraftExposure: StudyClip = {
  src: "/store-preview/guides/lightroom/lightcraft-exposure-clip.mp4?v=0bb62e1bcc",
  poster:
    "/store-preview/guides/lightroom/lightcraft-exposure-clip.webp?v=6eec1c414e",
  width: 1280,
  height: 800,
  alt: "LightCraft with its built-in LC01347 sample landscape open. Dragging the Exposure slider from 0.00 to +2.34 brightens the image and shifts the histogram right, then double-clicking the slider resets Exposure to 0.00.",
};

export const openpencilBadge: StudyClip = {
  src: "/store-preview/apps/openpencil-badge-clip.mp4?v=8ee280ba9a",
  poster: "/store-preview/apps/openpencil-badge-clip.webp?v=931de016b5",
  width: 1280,
  height: 800,
  alt: "The Summit Pass card in OpenPencil. The coral EARLY ACCESS badge fill is dragged in the color picker to royal blue #4AB7FF, then undone back to coral.",
};

export const openpencilEditText: StudyClip = {
  src: "/store-preview/guides/openpencil/openpencil-edit-text.mp4?v=2749f014ad",
  poster:
    "/store-preview/guides/openpencil/openpencil-edit-text.webp?v=e828550f64",
  width: 1280,
  height: 800,
  alt: "Full-screen OpenPencil demo canvas with the fictional Hello. title selected where double-clicking edits the title to Spring launch notes are ready for everyone today, then undoing restores Hello.",
};

export const actualBudgetRegister: StudyClip = {
  src: "/store-preview/apps/actual-budget-clip.mp4?v=fbd67bb0bd",
  poster: "/store-preview/apps/actual-budget-clip.webp?v=593a7d7aad",
  width: 1280,
  height: 800,
  alt: "An empty Everyday register in Actual Budget with a 0.00 balance. Clicking Add New enters a 42.50 payment that updates the balance to -42.50, then deleting the row returns the register to 0.00.",
};

export const photocraftBrightness: StudyClip = {
  src: "/store-preview/guides/photocraft/photocraft-brightness-clip.mp4?v=7ecf2a92cd",
  poster:
    "/store-preview/guides/photocraft/photocraft-brightness-clip.webp?v=394993bf52",
  width: 1280,
  height: 800,
  alt: "The Heceta Head lighthouse photo in PhotoCraft. The Color & Tone Brightness slider is dragged from 0% to +69%, then back to 0%.",
};

export const squooshResize: StudyClip = {
  src: "/store-preview/guides/squoosh/squoosh-resize-clip.mp4?v=03efaffb23",
  poster: "/store-preview/guides/squoosh/squoosh-resize-clip.webp?v=6b94d9cc15",
  width: 1280,
  height: 800,
  alt: "A made-up harbor-photo.png image open in Squoosh. Turning Resize on and changing Width from 640 to 320 updates Height to 240 and drops the output from 3.83 kB to 1.91 kB, then turning Resize off restores the start.",
};

export const squooshTransparent: StudyClip = {
  src: "/store-preview/guides/squoosh/squoosh-transparent.mp4?v=cc9598f94f",
  poster: "/store-preview/guides/squoosh/squoosh-transparent.webp?v=219e9a2470",
  width: 1280,
  height: 800,
  alt: "Squoosh with a transparent hexagon logo where the original sits on the left and MozJPEG flattening the transparent background to black on the right, then switching to lossless WebP restores the transparent background and cuts the file size, then switching back to MozJPEG returns to the start",
};

export const squooshFormatsLimits: StudyClip = {
  src: "/store-preview/guides/squoosh/squoosh-formats-and-limits.mp4?v=3906c8a511",
  poster:
    "/store-preview/guides/squoosh/squoosh-formats-and-limits.webp?v=1f8352730d",
  width: 1280,
  height: 800,
  alt: "Squoosh on loopback with a Matterhorn photo at Quality 75 and 100 kB where setting Limit size 200 kB and Fit raises Quality to 86 at 191 kB and dragging the compare handle reveals the compressed side, then restoring Quality 75 returns to the start",
};

export const squooshManyImages: StudyClip = {
  src: "/store-preview/guides/squoosh/squoosh-many-images.mp4?v=08592d1dfb",
  poster: "/store-preview/guides/squoosh/squoosh-many-images.webp?v=51bfd2e468",
  width: 1280,
  height: 800,
  alt: "Squoosh Batch workspace on loopback with its two built-in demo JPEGs panda-photo.jpg and artwork-scan.jpg where the batch list goes from 5.71 MB to 1.25 MB, opening Compare and returning keeps the results, then clicking Save all JPEGs downloads them before the workspace restores",
};

export const ghosttySplit: StudyClip = {
  src: "/store-preview/apps/ghostty-clip.mp4?v=1ce8b9fc19",
  poster: "/store-preview/apps/ghostty-clip.webp?v=de564eb0fb",
  width: 1280,
  height: 800,
  alt: "Ghostty with a list of project files and three passing checks. The window splits in two, git status runs on the right, the divider widens and returns, and then the right pane closes.",
};

export const musescorePlay: StudyClip = {
  src: "/store-preview/apps/musescore-clip.mp4?v=b92029c369",
  poster: "/store-preview/apps/musescore-clip.webp?v=c02619e9d6",
  width: 1280,
  height: 800,
  alt: "The four-staff String Quartet in G score in MuseScore Studio. The blue playhead sweeps across the bars, then returns to the start.",
};

export const musescoreNotationParts: StudyClip = {
  src: "/store-preview/guides/musescore/musescore-notation-parts.mp4?v=07276bb66e",
  poster:
    "/store-preview/guides/musescore/musescore-notation-parts.webp?v=384c328c05",
  width: 1280,
  height: 800,
  alt: "MuseScore Studio showing a fictional four-part string score where opening File and Export displays the Export dialog with Main score and part checkboxes, then Cancel returns to the settled score",
};

export const zedEdit: StudyClip = {
  src: "/store-preview/apps/zed-clip.mp4?v=2caab4d485",
  poster: "/store-preview/apps/zed-clip.webp?v=c1fd0f97ce",
  width: 1280,
  height: 800,
  alt: "A TypeScript file about a harbor open in Zed, with the project files on the right. A short phrase is typed at the end of line two, then undone.",
};

export const audacityPlay: StudyClip = {
  src: "/store-preview/apps/audacity-clip.mp4?v=4f5295cda0",
  poster: "/store-preview/apps/audacity-clip.webp?v=d3126ebffd",
  width: 1280,
  height: 800,
  alt: "A spoken sentence in Audacity 4 with one word highlighted from 1.18 to 1.74 seconds. A smooth wipe replaces the selected word with a solid 1,000 Hz sine tone block, then restores the spoken waveform. Cropped.",
};

export const calendarWeekPlanning: StudyClip = {
  src: "/store-preview/guides/calendar/calendar-week-planning.mp4?v=9a11e35975",
  poster:
    "/store-preview/guides/calendar/calendar-week-planning.webp?v=223b48e80b",
  width: 1280,
  height: 800,
  alt: "Agent-Native Calendar web Week view with a synthetic Orchid and Seed events week where D opens Day view for December 28 and W returns to Week, then Command-K searching Orchid 30 shows the event search over the week grid before Escape restores the week",
};

export const compositorDailyEditing: StudyClip = {
  src: "/store-preview/guides/compositor/compositor-daily-editing.mp4?v=be74e67518",
  poster:
    "/store-preview/guides/compositor/compositor-daily-editing.webp?v=ad276e6301",
  width: 1280,
  height: 800,
  alt: "Compositor 1.9.5 for Mac with a synthetic layered poster of sea and sand gradient, sun disc and WORKSHOP headline text layers where double-clicking the headline and typing ATELIER edits the canvas word while the layer name stays WORKSHOP, then undoing restores WORKSHOP",
};

export const braveScroll: StudyClip = {
  src: "/store-preview/apps/brave-clip.mp4?v=290bcb2bd2",
  poster: "/store-preview/apps/brave-clip.webp?v=9f7cddf280",
  width: 1280,
  height: 800,
  alt: "A made-up Harbor picnic notes page in Brave. The page scrolls down past colored cards, pauses, then scrolls back to the top.",
};

export const braveVerticalTabs: StudyClip = {
  src: "/store-preview/guides/brave/brave-vertical-tabs.mp4?v=238f6b2502",
  poster: "/store-preview/guides/brave/brave-vertical-tabs.webp?v=e0f7e4b75b",
  width: 1280,
  height: 800,
  alt: "Brave 1.101.68 with horizontal tabs on a local Harbor picnic notes page where switching on Vertical Tabs shows the Studio schedule and Reading list tabs in the sidebar, then switching back restores the horizontal tabs",
};

export const zedChanges: StudyClip = {
  src: "/store-preview/guides/zed/zed-changes.mp4?v=b31fef10ed",
  poster: "/store-preview/guides/zed/zed-changes.webp?v=229a079c31",
  width: 1280,
  height: 800,
  alt: "Zed editor with a fictional schedule.ts file where editing rounds from 6 to 8 and saving lights the git gutter, opening git diff shows Uncommitted Changes side by side, then undoing and saving restores rounds 6",
};

export const zenScroll: StudyClip = {
  src: "/store-preview/apps/zen-clip.mp4?v=24b2cffec2",
  poster: "/store-preview/apps/zen-clip.webp?v=1539a176db",
  width: 1280,
  height: 800,
  alt: "Zen scrolls down an article about street trees to a temperature chart, then back toward the top.",
};

export const zenSplitView: StudyClip = {
  src: "/store-preview/guides/zen/zen-split-view.mp4?v=1672236030",
  poster: "/store-preview/guides/zen/zen-split-view.webp?v=8c8c46d9ac",
  width: 1280,
  height: 800,
  alt: "Zen Browser 1.27.1b for Mac with fictional local Studio schedule and Session notes sample pages served on loopback where right-clicking the notes tab and choosing Add Split View shows Session notes left and Studio schedule right in native Zen split view, then closing the notes pane and reopening the notes tab restores the single page",
};

export const notecraftDrag: StudyClip = {
  src: "/store-preview/apps/notecraft-clip.mp4?v=fd191ffacb",
  poster: "/store-preview/apps/notecraft-clip.webp?v=537cd0c037",
  width: 1280,
  height: 800,
  alt: "A Heceta Head note in NoteCraft, with a lighthouse photo below one line of text. The photo is dragged down and to the right, then back to where it started.",
};

export const designcraftMagazine: StudyClip = {
  src: "/store-preview/apps/designcraft-clip.mp4?v=9ee16ce366",
  poster: "/store-preview/apps/designcraft-clip.webp?v=f7205bd8d8",
  width: 1280,
  height: 800,
  alt: "The cover of a sample magazine in DesignCraft. Opening the Pages panel switches to a two-page article spread, then returns to the cover.",
};

export const opendawPlay: StudyClip = {
  src: "/store-preview/apps/opendaw-clip.mp4?v=6a4acf5a53",
  poster: "/store-preview/apps/opendaw-clip.webp?v=9e5319b8c5",
  width: 1280,
  height: 800,
  alt: "A made-up eight-note hi-hat pattern in openDAW Studio. Pressing play moves the playhead across the timeline and piano roll while the level meter rises, then playback stops and rewinds to bar one.",
};

export const opendawEditMelody: StudyClip = {
  src: "/store-preview/guides/opendaw/opendaw-edit-a-melody.mp4?v=10828d6324",
  poster:
    "/store-preview/guides/opendaw/opendaw-edit-a-melody.webp?v=da28787cba",
  width: 1280,
  height: 800,
  alt: "openDAW Studio note editor showing a five-note melody where the middle E3 note is dragged down to C3 while the other notes stay in place, then dragged back to E3",
};

export const opendawSaving: StudyClip = {
  src: "/store-preview/guides/opendaw/opendaw-saving.mp4?v=09cb4d26be",
  poster: "/store-preview/guides/opendaw/opendaw-saving.webp?v=beedb64bcc",
  width: 1280,
  height: 800,
  alt: "openDAW Studio web app with a seeded drum and bass project where the app menu highlights Save Bundle File to Disk for the portable .odb bundle, then Escape closes the menu back to the project",
};

export const plannotatorComment: StudyClip = {
  src: "/store-preview/apps/plannotator-clip.mp4?v=088f437c1a",
  poster: "/store-preview/apps/plannotator-clip.webp?v=316c9232ba",
  width: 1280,
  height: 800,
  alt: 'The Regional CDN Failover Plan in Plannotator. Selecting "three consecutive failed checks" adds a comment card in the Annotations panel, then the comment is deleted.',
};

export const opencutTimeline: StudyClip = {
  src: "/store-preview/apps/opencut-clip.mp4?v=1fa6761e07",
  poster: "/store-preview/apps/opencut-clip.webp?v=6c02f26474",
  width: 1280,
  height: 800,
  alt: "OpenCut Classic with three color-card clips in Assets. Dragging an amber clip and a text overlay onto the timeline plays them together, then deleting the clips restores the empty timeline.",
};

export const affineBoard: StudyClip = {
  src: "/store-preview/apps/affine-clip.mp4?v=8c837ec2de",
  poster: "/store-preview/apps/affine-clip.webp?v=9481108c09",
  width: 1280,
  height: 800,
  alt: "A local Harbor Ferry Ops page in AFFiNE with a three-card Kanban board. Dragging a card from No Status to Todo updates both column counts and adds a Todo badge, then Undo moves it back.",
};

export const materialcraftAtomic: StudyClip = {
  src: "/store-preview/apps/materialcraft-clip.mp4?v=da151ce04f",
  poster: "/store-preview/apps/materialcraft-clip.webp?v=00d4b8c29b",
  width: 1280,
  height: 800,
  alt: "The built-in Atomic node graph in MaterialCraft with the 3D Rounded cube and 2D preview open. Dragging in the 3D view rotates the shaded cube, then dragging back restores the starting angle.",
};

export const materialcraftFinish: StudyClip = {
  src: "/store-preview/guides/materialcraft/materialcraft-textured-3d.mp4?v=b63f3acc77",
  poster:
    "/store-preview/guides/materialcraft/materialcraft-textured-3d.webp?v=692526f1a9",
  width: 1280,
  height: 800,
  alt: "The Atomic sample graph and Rounded cube 3D preview in MaterialCraft. Setting Base Color to copper and raising Metalness to 1 turns the white cube into glossy metallic copper with dotted relief, the 3D view tilts to catch highlights along the corners, and then the settings return to the white finish.",
};

export const mermaidTickets: StudyClip = {
  src: "/store-preview/apps/mermaid-clip.mp4?v=f4e1a1daea",
  poster: "/store-preview/apps/mermaid-clip.webp?v=c97f747913",
  width: 1280,
  height: 800,
  alt: "A made-up support-ticket flowchart in Mermaid Live Editor. Typing three lines adds a yellow Ship fix box and Post reply box at the bottom, then Undo removes them back to the start.",
};

export const mermaidFlowchartEdit: StudyClip = {
  src: "/store-preview/guides/mermaid-review/mermaid-flowchart-edit.mp4?v=e1d881f641",
  poster:
    "/store-preview/guides/mermaid-review/mermaid-flowchart-edit.webp?v=67ad23ea95",
  width: 1280,
  height: 800,
  alt: "Mermaid Live Editor with a fictional three-lane flight delay flowchart where typing D --> E adds a cross-lane arrow from Notify gate agent to Post boarding time and rearranges the layout, then deleting the line restores the original diagram",
};

export const mermaidSequence: StudyClip = {
  src: "/store-preview/guides/mermaid-review/mermaid-sequence.mp4?v=8e8c1de3d6",
  poster:
    "/store-preview/guides/mermaid-review/mermaid-sequence.webp?v=c199b0d741",
  width: 1280,
  height: 800,
  alt: "Mermaid Live Editor with a fictional flight-delay sequence diagram where typing Gate->>Passengers: Boarding time adds a new handoff arrow and shifts the later Gate change message down, then deleting the line restores the original diagram",
};

export const mermaidDatabase: StudyClip = {
  src: "/store-preview/guides/mermaid-review/mermaid-database.mp4?v=7bd4953a20",
  poster:
    "/store-preview/guides/mermaid-review/mermaid-database.webp?v=a3d8c4a7b1",
  width: 1280,
  height: 800,
  alt: 'Mermaid Live Editor with a fictional airport database erDiagram where typing BOOKING ||--|{ TICKET : "issues" adds a TICKET table linked below BOOKING, then deleting the line restores the three-table diagram',
};

export const mermaidPictureExport: StudyClip = {
  src: "/store-preview/guides/mermaid-review/mermaid-picture.mp4?v=bb2ab58c50",
  poster:
    "/store-preview/guides/mermaid-review/mermaid-picture.webp?v=eb9ba6ee08",
  width: 1280,
  height: 800,
  alt: "Mermaid Live Editor with a fictional five-node flight-plan flowchart where opening the Export menu highlights Download PNG beside SVG, then pressing Escape closes the menu and restores the editor",
};

export const storybookThemes: StudyClip = {
  src: "/store-preview/apps/storybook-clip.mp4?v=3539f714c1",
  poster: "/store-preview/apps/storybook-clip.webp?v=a8395b99ac",
  width: 1280,
  height: 800,
  alt: "A made-up PromoCard component in Storybook. Switching the theme control from Sunset to Ocean shifts the card from orange to blue, then clicking Sunset returns it to the start.",
};

export const marimoGarden: StudyClip = {
  src: "/store-preview/apps/marimo-clip.mp4?v=6fd3fc54e3",
  poster: "/store-preview/apps/marimo-clip.webp?v=6e0e15c347",
  width: 1280,
  height: 800,
  alt: "A made-up balcony-garden bar chart in marimo. Dragging the sunshine slider from 20 to 47 grows all five plant bars live, then dragging back to 20 restores the starting heights.",
};

export const pixeloramaHeart: StudyClip = {
  src: "/store-preview/apps/pixelorama-clip.mp4?v=3b3068532f",
  poster: "/store-preview/apps/pixelorama-clip.webp?v=a836a921a9",
  width: 1280,
  height: 800,
  alt: "A blank 64 by 64 canvas in Pixelorama with horizontal symmetry turned on. Drawing one side of a pixel heart mirrors the other half live, then Undo clears the canvas.",
};

export const cadcraftMenu: StudyClip = {
  src: "/store-preview/apps/cadcraft-clip.mp4?v=4236395546",
  poster: "/store-preview/apps/cadcraft-clip.webp?v=e03c486696",
  width: 1280,
  height: 800,
  alt: "Three circles on a CADCraft grid with Tool Sets, Layers and Properties open. The File menu opens, Save As… is highlighted, and the menu closes. The drawing is still marked as unsaved.",
};

export const freecadBracket: StudyClip = {
  src: "/store-preview/apps/freecad-clip.mp4?v=d8457ca171",
  poster: "/store-preview/apps/freecad-clip.webp?v=7dc560cb6d",
  width: 1280,
  height: 800,
  alt: "A gray bracket with two holes in FreeCAD. The view turns from an angle to straight above, then back.",
};

export const onlyofficeSchedule: StudyClip = {
  src: "/store-preview/apps/onlyoffice-clip.mp4?v=afaf9c5d5d",
  poster: "/store-preview/apps/onlyoffice-clip.webp?v=bb732928f2",
  width: 1280,
  height: 800,
  alt: "A made-up ferry schedule in ONLYOFFICE’s spreadsheet editor. Changing the bikes left from 6 to 10 updates the total from 23 to 27, then undo restores both.",
};

export const appflowyCrew: StudyClip = {
  src: "/store-preview/apps/appflowy-clip.mp4?v=a449a82126",
  poster: "/store-preview/apps/appflowy-clip.webp?v=e4767b5c8b",
  width: 1280,
  height: 800,
  alt: "A made-up Harbor Crew checklist in AppFlowy. “Check bikes on MV Alder” is checked off, then unchecked.",
};

export const appflowyViews: StudyClip = {
  src: "/store-preview/guides/appflowy/appflowy-views.mp4?v=24d323e929",
  poster: "/store-preview/guides/appflowy/appflowy-views.webp?v=8c58071fb7",
  width: 1280,
  height: 800,
  alt: "AppFlowy 0.16.0 for Mac with the New Workshop tasks database in Grid table view where switching to Board view shows Review, Build and Host columns, then returning to Grid restores the table",
};

export const dbeaverFerries: StudyClip = {
  src: "/store-preview/apps/dbeaver-clip.mp4?v=b963938395",
  poster: "/store-preview/apps/dbeaver-clip.webp?v=fb6f0375cf",
  width: 1280,
  height: 800,
  alt: "A made-up ferry table in DBeaver. A query keeps only the rows with 3 or more in the bikes_left column. A second query brings every ferry back.",
};

export const dbeaverErDiagram: StudyClip = {
  src: "/store-preview/guides/dbeaver/dbeaver-er-diagram.mp4?v=19033227ee",
  poster: "/store-preview/guides/dbeaver/dbeaver-er-diagram.webp?v=b56378d1ea",
  width: 1280,
  height: 800,
  alt: "DBeaver Community with a three-table library database expanded on the left where creating a new diagram opens an ER diagram connecting chapters, books and authors with their columns and foreign-key lines, then closing the tab returns to the starting view",
};

export const svgeditCampground: StudyClip = {
  src: "/store-preview/guides/illustrator/campground-selection-svgedit-clip.mp4?v=5a2956816e",
  poster:
    "/store-preview/guides/illustrator/campground-selection-svgedit-clip.webp?v=f8f1fb9145",
  width: 1280,
  height: 800,
  alt: "A made-up campsite drawing in SVG-Edit 7.5.0. The large green tent is selected and moves right, toward the lake, then back to its place.",
};

export const svgeditUngroupCurves: StudyClip = {
  src: "/store-preview/guides/illustrator/svgedit-ungroup-and-curves-clip.mp4?v=6a67e40a3c",
  poster:
    "/store-preview/guides/illustrator/svgedit-ungroup-and-curves-clip.webp?v=f79bf98031",
  width: 1280,
  height: 800,
  alt: "A made-up Trail Camp campfire badge in SVG-Edit 7.5.0. Right-clicking ungroups the shapes, dragging the outer flame’s top curve node reshapes the flame, and dragging it back and regrouping restores the start.",
};

export const svgeditRecolorIcon: StudyClip = {
  src: "/store-preview/guides/illustrator/svgedit-recolor-icon.mp4?v=2237b2bdec",
  poster:
    "/store-preview/guides/illustrator/svgedit-recolor-icon.webp?v=4a64b48bbd",
  width: 1280,
  height: 800,
  alt: "SVG-Edit house illustration where selecting the blue house body and picking an orange swatch recolors only the walls while leaving the roof, windows, door and sun unchanged, then undoing restores the blue walls",
};

export const svgeditLimitsPrint: StudyClip = {
  src: "/store-preview/guides/illustrator/svgedit-limits-and-print.mp4?v=f88eae8f08",
  poster:
    "/store-preview/guides/illustrator/svgedit-limits-and-print.webp?v=503d0fa0f7",
  width: 1280,
  height: 800,
  alt: "SVG-Edit 7.5.0 loopback with a red logo rectangle on the canvas where the Export dialog opens showing PNG image type and Quality 100, then Escape closes the dialog back to the canvas",
};

export const openclawSkills: StudyClip = {
  src: "/store-preview/guides/openclaw/openclaw-skills.mp4?v=d5bec1bcea",
  poster: "/store-preview/guides/openclaw/openclaw-skills.webp?v=42b207a628",
  width: 1280,
  height: 800,
  alt: "Linux terminal in a fictional demo workspace where cat shows the demo-notes SKILL.md file and openclaw skills info demo-notes recognizes the skill locally with nothing executed, then clear returns to the clean prompt",
};

export const opencodeMention: StudyClip = {
  src: "/store-preview/apps/opencode-clip.mp4?v=9904c87007",
  poster: "/store-preview/apps/opencode-clip.webp?v=4b7d8391cb",
  width: 1280,
  height: 800,
  alt: "OpenCode web edition with an invented Summit Studio project open. Typing @src/ in the message box opens the file-mention picker and scrolls through TypeScript and CSS files, then closes and clears the composer.",
};

export const opencodeModelPicker: StudyClip = {
  src: "/store-preview/guides/opencode/opencode-model-picker.mp4?v=0a93b1a5ea",
  poster:
    "/store-preview/guides/opencode/opencode-model-picker.webp?v=7f3c31c985",
  width: 1280,
  height: 800,
  alt: "OpenCode 2.6.7 Linux terminal in a fictional notes workspace where opening the model picker with its leader key lists the signed-out model catalogue with a selection, then Escape closes the picker back at the prompt",
};

export const t3Copies: StudyClip = {
  src: "/store-preview/guides/t3/t3-copies.mp4?v=c1a7fe916f",
  poster: "/store-preview/guides/t3/t3-copies.webp?v=31881d92b0",
  width: 1280,
  height: 800,
  alt: "T3 Code 0.1.17 beta on Linux with a fictional Fieldnotes repository where opening the checkout selector under the composer highlights New worktree, then selecting Current checkout restores the starting draft with no worktree created",
};

export const thunderbirdOrders: StudyClip = {
  src: "/store-preview/guides/thunderbird/thunderbird-orders-clip.mp4?v=5bd87fda67",
  poster:
    "/store-preview/guides/thunderbird/thunderbird-orders-clip.webp?v=475f28645f",
  width: 1280,
  height: 800,
  alt: "Thunderbird with an invented Orders folder. Order is already in the Quick Filter and 24 messages are selected. Tag 1 Important turns the selected rows red, then Remove All Tags clears every tag on the selection and restores the blue rows.",
};

export const helioScale: StudyClip = {
  src: "/store-preview/guides/helio/helio-scale-clip.mp4?v=59dd660e50",
  poster: "/store-preview/guides/helio/helio-scale-clip.webp?v=6abd81f879",
  width: 1280,
  height: 800,
  alt: "In Morning Tune, choosing C Phrygian changes the highlighted rows on Helio's piano roll. Apply closes the dialog and Undo restores C Ionian.",
};

export const shotcutTracking: StudyClip = {
  src: "/store-preview/guides/shotcut/shotcut-tracking-clip.mp4?v=efe295631d",
  poster:
    "/store-preview/guides/shotcut/shotcut-tracking-clip.webp?v=218ef5b96c",
  width: 1280,
  height: 800,
  alt: "Shotcut 26.11.15 with a green Motion Tracker box following a surfer riding a wave rightward across the preview, then stepping back to the start.",
};

export const shotcutVertical: StudyClip = {
  src: "/store-preview/guides/shotcut/shotcut-vertical-clip.mp4?v=761dcd567f",
  poster:
    "/store-preview/guides/shotcut/shotcut-vertical-clip.webp?v=28dd48b5aa",
  width: 1280,
  height: 800,
  alt: "A vertical 720 by 1280 Shotcut project showing NASA aurora footage with a NORTHERN LIGHTS title. Scrubbing forward moves through the green aurora swirl, then scrubbing back returns to the start.",
};

export const shotcutVerticalReframe: StudyClip = {
  src: "/store-preview/guides/shotcut/shotcut-vertical-reframe.mp4?v=d9d582f44d",
  poster:
    "/store-preview/guides/shotcut/shotcut-vertical-reframe.webp?v=ceac9f22dc",
  width: 1280,
  height: 800,
  alt: "Shotcut in a 9:16 vertical project with a wide balloon clip on the timeline where changing Size, Position & Rotate Position X from -545 to -260 centers the balloon inside the vertical frame, then restoring -545 returns to the starting framing",
};

export const qcadMove: StudyClip = {
  src: "/store-preview/guides/qcad-review/qcad-move-clip.mp4?v=7295403dd0",
  poster: "/store-preview/guides/qcad-review/qcad-move-clip.webp?v=aa1fe798b3",
  width: 1280,
  height: 800,
  alt: "In QCAD, 14 selected parts of a bracket move 120 units to the right with @120,0. Undo returns them to the starting position.",
};

export const marktextHandle: StudyClip = {
  src: "/store-preview/guides/marktext/marktext-handle-clip.mp4?v=1f93cfe560",
  poster:
    "/store-preview/guides/marktext/marktext-handle-clip.webp?v=1870c0101d",
  width: 1280,
  height: 800,
  alt: "In MarkText, the right-edge handle moves Menu cards above Poster run and back, with Bluefin Cafe and 120 prints following the row.",
};

export const marktextExport: StudyClip = {
  src: "/store-preview/guides/marktext/marktext-export.mp4?v=f8c77754f8",
  poster: "/store-preview/guides/marktext/marktext-export.webp?v=c5e73b9b0c",
  width: 1280,
  height: 800,
  alt: "MarkText 0.24.0 on Linux opening File, Export and Export as HTML on a fictional hiking note to display the Export Options dialog with Page, Style, Theme and Table of Contents tabs, then closing back to the editor",
};

export const zettlrSearchClip: StudyClip = {
  src: "/store-preview/guides/zettlr/zettlr-search-clip.mp4?v=a7e208a069",
  poster: "/store-preview/guides/zettlr/zettlr-search-clip.webp?v=bbfc76bd88",
  width: 1280,
  height: 800,
  alt: "Zettlr searching invented Mountain Lakes notes for mountain. The results list matches across chapters, and picking one opens that chapter at the match.",
};

export const ghosttySearchClip: StudyClip = {
  src: "/store-preview/guides/ghostty/ghostty-search-clip.mp4?v=e9dcc79065",
  poster: "/store-preview/guides/ghostty/ghostty-search-clip.webp?v=4f4f17eea5",
  width: 1280,
  height: 800,
  alt: "Ghostty steps through search results in terminal output.",
};

export const kdenliveCaptions: StudyClip = {
  src: "/store-preview/guides/kdenlive/kdenlive-captions-clip.mp4?v=1cfd3db729",
  poster:
    "/store-preview/guides/kdenlive/kdenlive-captions-clip.webp?v=24ce5ba2f8",
  width: 1280,
  height: 800,
  alt: "Kdenlive timeline with timed captions on an invented ferry clip.",
};

export const kdenliveTimelineEdit: StudyClip = {
  src: "/store-preview/guides/kdenlive/kdenlive-timeline-edit.mp4?v=b56d4e1f49",
  poster:
    "/store-preview/guides/kdenlive/kdenlive-timeline-edit.webp?v=bc963c35d2",
  width: 1280,
  height: 800,
  alt: "Kdenlive with three demo clips lined up on video track V1 where deleting the middle clip leaves an open gap on the timeline, then pressing Undo restores the clip and returns to the start of the timeline",
};

export const freecadExploded: StudyClip = {
  src: "/store-preview/guides/freecad/freecad-exploded-clip.mp4?v=ae2e13dc0e",
  poster:
    "/store-preview/guides/freecad/freecad-exploded-clip.webp?v=4abaaf36d7",
  width: 1280,
  height: 800,
  alt: "Two screws lift out of a plate in FreeCAD’s exploded view.",
};

export const onlyofficeContents: StudyClip = {
  src: "/store-preview/guides/onlyoffice/onlyoffice-contents-clip.mp4?v=6b8c9fcf8e",
  poster:
    "/store-preview/guides/onlyoffice/onlyoffice-contents-clip.webp?v=5d0530afab",
  width: 1280,
  height: 800,
  alt: "ONLYOFFICE document with its contents panel open on an invented ferry schedule.",
};

export const deckcraftSorterClip: StudyClip = {
  src: "/store-preview/guides/deckcraft/deckcraft-sorter-clip.mp4?v=b316b24b48",
  poster:
    "/store-preview/guides/deckcraft/deckcraft-sorter-clip.webp?v=c92a2006be",
  width: 1280,
  height: 800,
  alt: "DeckCraft sorter arranging invented ferry slides into a new order.",
};

export const filmcraftColorClip: StudyClip = {
  src: "/store-preview/guides/filmcraft/filmcraft-color-clip.mp4?v=c21fdca281",
  poster:
    "/store-preview/guides/filmcraft/filmcraft-color-clip.webp?v=d6340004e3",
  width: 1280,
  height: 800,
  alt: "FilmCraft’s Color Grading workspace adjusting Basic Correction Temperature (-55.2) on the Dawn.mp4 mountain landscape clip alongside live RGB Parade scopes.",
};

export const vectorcraftLogoClip: StudyClip = {
  src: "/store-preview/guides/vectorcraft/vectorcraft-logo-clip.mp4?v=c91b8f2acc",
  poster:
    "/store-preview/guides/vectorcraft/vectorcraft-logo-clip.webp?v=1d86538be2",
  width: 1280,
  height: 800,
  alt: "Summit.svg in VectorCraft showing layered mountain ridges and a sun aligned to its target midpoint, with individual vector paths preserved in the Layers panel.",
};

export const notecraftChecklist: StudyClip = {
  src: "/store-preview/guides/notecraft/notecraft-checklist-clip.mp4?v=d43851a770",
  poster:
    "/store-preview/guides/notecraft/notecraft-checklist-clip.webp?v=62c33318c0",
  width: 1280,
  height: 800,
  alt: "NoteCraft checklist with invented ferry launch tasks.",
};

export const figcraftPrototype: StudyClip = {
  src: "/store-preview/guides/figcraft/figcraft-prototype-link-clip.mp4?v=1b5a082683",
  poster:
    "/store-preview/guides/figcraft/figcraft-prototype-link-clip.webp?v=c16a35d204",
  width: 1280,
  height: 800,
  alt: "FigCraft prototype links joining the screens of an invented ferry app mock.",
};

export const figcraftAutoLayout: StudyClip = {
  src: "/store-preview/guides/figma/figcraft-auto-layout-clip.mp4?v=7b84391cb4",
  poster:
    "/store-preview/guides/figma/figcraft-auto-layout-clip.webp?v=5a37384050",
  width: 1280,
  height: 800,
  alt: "FigCraft auto layout spacing adjusted on an invented ferry card mock.",
};

export const mermaidPicture: StudyClip = {
  src: "/store-preview/apps/mermaid-picture-clip.mp4?v=dec367b745",
  poster: "/store-preview/apps/mermaid-picture-clip.webp?v=a5ec7eaafa",
  width: 1280,
  height: 800,
  alt: "A Mermaid diagram linking “Pick a date” to “Book the hall” zooms in and back out.",
};

export const drawdbExport: StudyClip = {
  src: "/store-preview/guides/drawdb/drawdb-export-clip.mp4?v=aa552217cf",
  poster: "/store-preview/guides/drawdb/drawdb-export-clip.webp?v=9dbe6d7644",
  width: 1280,
  height: 800,
  alt: "The Export as menu in drawDB opens the DBML option for a database of flights.",
};

export const drawdbEmptyDefault: StudyClip = {
  src: "/store-preview/guides/drawdb/drawdb-empty-default.mp4?v=ab573e878e",
  poster: "/store-preview/guides/drawdb/drawdb-empty-default.webp?v=3c681b173e",
  width: 1280,
  height: 800,
  alt: "drawDB editor with an imported PostgreSQL books table where clicking the note column fields shows a Default: Not set tooltip after the empty-string default import, beside status keeping Default: draft",
};

export const drawdbTypeOrClick: StudyClip = {
  src: "/store-preview/guides/drawdb/drawdb-type-or-click.mp4?v=8e2eef8bbf",
  poster: "/store-preview/guides/drawdb/drawdb-type-or-click.webp?v=eb02895cde",
  width: 1280,
  height: 800,
  alt: "drawDB editor with authors and books DBML beside a two-table diagram where typing a loans table block adds the loans card and its foreign key to books live, then undoing restores the two-table diagram",
};

export const drawdbShare: StudyClip = {
  src: "/store-preview/guides/drawdb/drawdb-share.mp4?v=b2acba1df2",
  poster: "/store-preview/guides/drawdb/drawdb-share.webp?v=a183d6746c",
  width: 1280,
  height: 800,
  alt: "Self-hosted drawDB 1.9.0 on loopback with a synthetic flights diagram of airlines, airports and flights where File and Export as opens the submenu with DBML highlighted, then Escape and an empty-canvas click close the menus back to the diagram with no export triggered",
};

export const rustyfilesRename: StudyClip = {
  src: "/store-preview/apps/rustyfiles-clip.mp4?v=8f7b7c11f8",
  poster: "/store-preview/apps/rustyfiles-clip.webp?v=eb57e08d94",
  width: 1280,
  height: 800,
  alt: "Rusty Files with an invented ferry schedule file renamed in the file list.",
};

export const pdfcraftOcr: StudyClip = {
  src: "/store-preview/guides/pdfcraft-review/pdfcraft-compare-ocr-before.mp4?v=851908fa0d",
  poster:
    "/store-preview/guides/pdfcraft-review/pdfcraft-compare-ocr-before.webp?v=bbac9205e4",
  width: 1280,
  height: 800,
  alt: "PdfCraft’s text correction view with a made-up page that is only a picture. Running OCR reads the line Harbor ferry at nine and draws a box around each of its four words.",
  caption: "The page is made up.",
};

export const mailcraftInbox: StudyClip = {
  src: "/store-preview/guides/outlook-alternatives/mailcraft-inbox-clip.mp4?v=1536da3c82",
  poster:
    "/store-preview/guides/outlook-alternatives/mailcraft-inbox-clip.webp?v=22ba9ff507",
  width: 1280,
  height: 800,
  alt: "MailCraft 0.17.1’s built-in demo inbox being scrolled. The recording is sped up and shows a pointer.",
  caption: "The built-in demo inbox, not a real mailbox.",
};

export const audacityNoiseReduction: StudyClip = {
  src: "/store-preview/guides/audacity/audacity-noise-reduction-clip.mp4?v=6617c6859d",
  poster:
    "/store-preview/guides/audacity/audacity-noise-reduction-clip.webp?v=4f69371f7c",
  width: 1280,
  height: 800,
  alt: "Noise Reduction running in Audacity 4.0.2 on synthetic bench audio with a noise-only profile selection.",
  caption:
    "Synthetic bench audio. Pauses trimmed; plays faster than real time.",
};

export const audacitySteadyNoise: StudyClip = {
  src: "/store-preview/guides/audacity/audacity-steady-noise.mp4?v=9f3b904fca",
  poster:
    "/store-preview/guides/audacity/audacity-steady-noise.webp?v=e793cdb67b",
  width: 1280,
  height: 800,
  alt: "Audacity 4.0.2 for Mac with a generated podcast intro track of steady 60 Hz hum and fictional narration where selecting the hum-only lead-in, getting its noise profile and applying Noise Reduction thins the hum band while narration stays intact, then undoing restores the thick hum waveform",
};

export const rustyfilesZip: StudyClip = {
  src: "/store-preview/guides/finder/rustyfiles-zip-clip.mp4?v=520c596721",
  poster: "/store-preview/guides/finder/rustyfiles-zip-clip.webp?v=502d7b628b",
  width: 1280,
  height: 800,
  alt: "RustyFiles 1.3.3 browsing inside an invented FieldKit.zip archive without extracting it. The recording is sped up.",
};

export const acrobatOrganize: StudyClip = {
  src: "/store-preview/guides/acrobat/organize-pdfcraft-clip.mp4?v=eb73c9347a",
  poster:
    "/store-preview/guides/acrobat/organize-pdfcraft-clip.webp?v=c05ff015ea",
  width: 1280,
  height: 800,
  alt: "Four made-up FieldGuide.pdf pages in PdfCraft’s Organize pages view, with page 2 selected and rotate and delete controls ready beneath the thumbnail.",
};

export const acrobatRedaction: StudyClip = {
  src: "/store-preview/guides/acrobat/redaction-pdfcraft-clip.mp4?v=20d96efadc",
  poster:
    "/store-preview/guides/acrobat/redaction-pdfcraft-clip.webp?v=d9ec06e926",
  width: 1280,
  height: 800,
  alt: "PdfCraft’s Redact a PDF tools marking a sample code line on a made-up text-only RedactionExample.pdf page.",
};

export const pdfcraftRedact: StudyClip = {
  src: "/store-preview/guides/pdfcraft-review/redact-pdfcraft-clip.mp4?v=c621fd38a9",
  poster:
    "/store-preview/guides/pdfcraft-review/redact-pdfcraft-clip.webp?v=598427eb91",
  width: 1280,
  height: 800,
  alt: "Redacting part of a PDF page in PdfCraft.",
};

export const pdfcraftEditText: StudyClip = {
  src: "/store-preview/guides/pdfcraft-review/pdfcraft-edit-text.mp4?v=8bf643d100",
  poster:
    "/store-preview/guides/pdfcraft-review/pdfcraft-edit-text.webp?v=feb10d1e67",
  width: 1280,
  height: 800,
  alt: "PdfCraft web 0.23.2 on loopback with a synthetic one-line PDF reading The quick invented fox visits the harbor where double-clicking and dragging over invented and typing curious replaces the word in place, then one undo restores invented",
};

export const pdfcraftForms: StudyClip = {
  src: "/store-preview/guides/pdfcraft-review/pdfcraft-forms.mp4?v=e40f4a1d52",
  poster:
    "/store-preview/guides/pdfcraft-review/pdfcraft-forms.webp?v=86932fe507",
  width: 1280,
  height: 800,
  alt: "PdfCraft web 0.23.2 Fill and Sign on a fictional WorkshopPermit.pdf permit form where typing a fictional name, address, date and typed signature into the four form fields fills the blank form, then undoing clears every field back to blank",
};

export const pdfcraftRedaction: StudyClip = {
  src: "/store-preview/guides/pdfcraft-review/pdfcraft-redaction.mp4?v=d74ea7d5de",
  poster:
    "/store-preview/guides/pdfcraft-review/pdfcraft-redaction.webp?v=895bb69559",
  width: 1280,
  height: 800,
  alt: "PdfCraft web 0.23.2 on loopback with a synthetic field report PDF where drawing a redaction mark over the fictional Account code PINE-4082 and applying redactions covers it with a solid black bar, then undoing twice removes the mark and restores the page",
};

export const wordcraftContract: StudyClip = {
  src: "/store-preview/guides/word/contract-wordcraft-clip.mp4?v=8eee400e4d",
  poster:
    "/store-preview/guides/word/contract-wordcraft-clip.webp?v=07d73d5917",
  width: 1280,
  height: 800,
  alt: "Typing a sentence into an invented services agreement in WordCraft.",
};

export const wordcraftPaper: StudyClip = {
  src: "/store-preview/guides/word/paper-wordcraft-clip.mp4?v=e558d4f86f",
  poster: "/store-preview/guides/word/paper-wordcraft-clip.webp?v=14f666695a",
  width: 1280,
  height: 800,
  alt: "Changing the paper size from Letter to A4 and back in an invented seasonal model document in WordCraft.",
};

export const wordcraftReportFull: StudyClip = {
  src: "/store-preview/guides/wordcraft/report-wordcraft-clip.mp4?v=1be6bc5963",
  poster:
    "/store-preview/guides/wordcraft/report-wordcraft-clip.webp?v=d1aae20e01",
  width: 1280,
  height: 800,
  alt: "Applying heading styles to an invented report in WordCraft.",
};

export const wordcraftTable: StudyClip = {
  src: "/store-preview/guides/wordcraft/table-wordcraft-clip.mp4?v=93ad10c2e4",
  poster:
    "/store-preview/guides/wordcraft/table-wordcraft-clip.webp?v=250d7ca8e1",
  width: 1280,
  height: 800,
  alt: "Widening a table column in an invented itinerary in WordCraft.",
};

export const wordcraftLetter: StudyClip = {
  src: "/store-preview/guides/wordcraft/letter-wordcraft-clip.mp4?v=441de865ce",
  poster:
    "/store-preview/guides/wordcraft/letter-wordcraft-clip.webp?v=c50aaf8554",
  width: 1280,
  height: 800,
  alt: "Bolding the date line in an invented three-line letter in WordCraft.",
};

export const wordcraftTrackedChanges: StudyClip = {
  src: "/store-preview/guides/wordcraft/wordcraft-tracked-changes.mp4?v=73f090f87d",
  poster:
    "/store-preview/guides/wordcraft/wordcraft-tracked-changes.webp?v=1136308915",
  width: 1280,
  height: 800,
  alt: "WordCraft web editor on the Review tab accepting tracked edits in a fictional studio rental agreement so the fee reads $850 per month while another reviewer's markup and comment remain, then undoing back to the original tracked changes",
};

export const photocraftBrushClip: StudyClip = {
  src: "/store-preview/guides/photocraft/photocraft-brush-clip.mp4?v=16db9205f4",
  poster:
    "/store-preview/guides/photocraft/photocraft-brush-clip.webp?v=b824ac6154",
  width: 1280,
  height: 800,
  alt: "Filling a leaf shape on an invented ink study in PhotoCraft.",
};

export const photocraftBrushStrokes: StudyClip = {
  src: "/store-preview/guides/photocraft/photocraft-paint-strokes.mp4?v=be6362b734",
  poster:
    "/store-preview/guides/photocraft/photocraft-paint-strokes.webp?v=13155d56d1",
  width: 1280,
  height: 800,
  alt: "PhotoCraft web editor on a blank white canvas with the Brush tool selected where dragging across the canvas paints a smooth black S-curve and updates the histogram, then undoing clears the canvas back to blank",
};

export const photocraftCutouts: StudyClip = {
  src: "/store-preview/guides/photocraft/photocraft-cutouts.mp4?v=1b46604337",
  poster:
    "/store-preview/guides/photocraft/photocraft-cutouts.webp?v=38675cbaa1",
  width: 1280,
  height: 800,
  alt: "PhotoCraft web editor on loopback with a synthetic black rectangle shape where dragging an Object Selection box and adding a layer mask hides everything outside the cutout on checkerboard transparency, then undoing restores the rectangle on white",
};

export const deckcraftEditClip: StudyClip = {
  src: "/store-preview/guides/powerpoint/edit-deckcraft-clip.mp4?v=7e68c3f041",
  poster:
    "/store-preview/guides/powerpoint/edit-deckcraft-clip.webp?v=94d0c54602",
  width: 1280,
  height: 800,
  alt: "Dragging a shape in DeckCraft’s built-in Northern Lights deck.",
};

export const deckcraftTransitions: StudyClip = {
  src: "/store-preview/guides/powerpoint/transitions-deckcraft-clip.mp4?v=7ea4c4f050",
  poster:
    "/store-preview/guides/powerpoint/transitions-deckcraft-clip.webp?v=5e296a35f6",
  width: 1280,
  height: 800,
  alt: "Applying the Fade transition in an invented Harbor Trip deck in DeckCraft.",
};

export const deckcraftFonts: StudyClip = {
  src: "/store-preview/guides/powerpoint/deckcraft-fonts.mp4?v=47a9e01114",
  poster: "/store-preview/guides/powerpoint/deckcraft-fonts.webp?v=8435485d7b",
  width: 1280,
  height: 800,
  alt: "DeckCraft web editor showing the Northern Lights title slide on one line where enlarging the title pushes the heading onto two lines in both the slide and thumbnail, then undoing restores the single-line heading",
};

export const deckcraftPresenting: StudyClip = {
  src: "/store-preview/guides/powerpoint/deckcraft-presenting.mp4?v=067590bd18",
  poster:
    "/store-preview/guides/powerpoint/deckcraft-presenting.webp?v=2071f0ca12",
  width: 1280,
  height: 800,
  alt: "DeckCraft web editor on the Northern Lights deck where the Transitions tab applies a Push transition to slide 1 and changes Duration from 0.7s to 1s, then undoing and opening the Home tab restores the starting view",
};

export const deckcraftCopyPaste: StudyClip = {
  src: "/store-preview/guides/powerpoint/deckcraft-copy-and-paste.mp4?v=357eab4b87",
  poster:
    "/store-preview/guides/powerpoint/deckcraft-copy-and-paste.webp?v=df8a692404",
  width: 1280,
  height: 800,
  alt: "DeckCraft web editor with the Northern Lights title selected on slide 1 where Command-V pastes the plain text Aurora Season Guide in matching styling, then undoing restores Northern Lights",
};

export const effectcraftGraph: StudyClip = {
  src: "/store-preview/guides/after-effects/effectcraft-graph-clip.mp4?v=85f5bffbce",
  poster:
    "/store-preview/guides/after-effects/effectcraft-graph-clip.webp?v=cb222ca7e1",
  width: 1280,
  height: 800,
  alt: "EffectCraft’s graph view under the timeline, with velocity handles on a curve.",
};

export const effectcraftTitle: StudyClip = {
  src: "/store-preview/guides/effectcraft-review/effectcraft-title-clip.mp4?v=e0397c793b",
  poster:
    "/store-preview/guides/effectcraft-review/effectcraft-title-clip.webp?v=276b2c749c",
  width: 1280,
  height: 800,
  alt: "Increasing the size of an invented Harbor Nights title layer in EffectCraft, from 72px to 92px.",
};

export const figcraftMountainWeather: StudyClip = {
  src: "/store-preview/guides/figma/mountain-weather-figcraft-clip.mp4?v=b27522017e",
  poster:
    "/store-preview/guides/figma/mountain-weather-figcraft-clip.webp?v=98fd254d96",
  width: 1280,
  height: 800,
  alt: "Dragging one invented Mountain Weather card across the canvas in FigCraft.",
};

export const concatJoinClips: StudyClip = {
  src: "/store-preview/guides/concat-review/concat-join-clips.mp4?v=75f7cc4839",
  poster:
    "/store-preview/guides/concat-review/concat-join-clips.webp?v=a8de0e7eb6",
  width: 1280,
  height: 800,
  alt: "Concat 0.2.15 desktop editor with a synthetic Trail-Cut project where dragging three color clips onto the timeline joins them back-to-back, scrubbing into the third clip shows its full preview, then deleting the clips clears the timeline back to empty",
};

export const posthogSignupFunnel: StudyClip = {
  src: "/store-preview/guides/posthog/posthog-signup-funnel.mp4?v=4f239bf612",
  poster:
    "/store-preview/guides/posthog/posthog-signup-funnel.webp?v=11702591ea",
  width: 1280,
  height: 800,
  alt: "PostHog on Linux shows a fictional signup funnel. Of 403 homepage visitors, 42 reached the signup page and 21 signed up. The chart shows 361 visitors dropped off at the first step. Selecting that step opens a visitor list.",
};

export const mailKeyboardTriage: StudyClip = {
  src: "/store-preview/guides/mail/mail-keyboard-triage.mp4?v=9faa2910ac",
  poster: "/store-preview/guides/mail/mail-keyboard-triage.webp?v=f8629d51cf",
  width: 1280,
  height: 800,
  alt: "Agent-Native Mail inbox on a fictional account where pressing j moves down the inbox by keyboard, pressing h opens the Remind me menu with next week highlighted, then pressing Escape closes the menu back to the inbox",
};

export const immichShareAlbum: StudyClip = {
  src: "/store-preview/guides/immich/immich-share-an-album.mp4?v=63fe814f31",
  poster:
    "/store-preview/guides/immich/immich-share-an-album.webp?v=c7fbaf4e43",
  width: 1280,
  height: 800,
  alt: "Self-hosted Immich 4.0.1 showing a fictional Coastal Lights album where opening Share and Options and scrolling through the create link form shows password, expiry, metadata, download and upload options, then canceling returns to the album without creating a link",
};

export const meetilyImportAudio: StudyClip = {
  src: "/store-preview/guides/granola/meetily-import-audio.mp4?v=816e1f4cef",
  poster:
    "/store-preview/guides/granola/meetily-import-audio.webp?v=19b6c24b75",
  width: 1280,
  height: 800,
  alt: "Meetily 0.5.1 desktop app importing a synthetic audio recording locally where the import dialog displays a timestamped transcript beginning The Cedar Workshop budget review, then returning to the Meetily home screen",
};

export const photocraftRemovingObjects: StudyClip = {
  src: "/store-preview/guides/photocraft/photocraft-removing-objects.mp4?v=bba0eec531",
  poster:
    "/store-preview/guides/photocraft/photocraft-removing-objects.webp?v=401cb44146",
  width: 1280,
  height: 800,
  alt: "PhotoCraft web editor with a synthetic sky photo where the Spot Healing Brush removes a small dark dust speck from the open sky, then undoing restores the original image with the speck",
};

export const designcraftPrintPdf: StudyClip = {
  src: "/store-preview/guides/designcraft/designcraft-print-pdf.mp4?v=47815bfe9a",
  poster:
    "/store-preview/guides/designcraft/designcraft-print-pdf.webp?v=fb3105d290",
  width: 1280,
  height: 800,
  alt: "DesignCraft web app export dialog with the Commercial Printing preset where PDF/X Standard starts set to None, and selecting PDF/X-4 changes the Preset label to Custom, then Cancel closes the dialog without exporting",
};

export const openWebuiExtraSetup: StudyClip = {
  src: "/store-preview/guides/open-webui/open-webui-extra-setup.mp4?v=aa0238d95f",
  poster:
    "/store-preview/guides/open-webui/open-webui-extra-setup.webp?v=675487cd9c",
  width: 1280,
  height: 800,
  alt: "Open WebUI 0.14.3 Admin Settings Web Search page in an isolated instance where turning Enable Web Search on reveals the Web Search Confirmation toggle, the closed Web Search Engine selector, Search Limits and Domain Filter List, then turning it back off hides them again with no API keys entered, no engine chosen and no search run",
};

export const designcraftDataMerge: StudyClip = {
  src: "/store-preview/guides/designcraft/designcraft-data-merge.mp4?v=b036390016",
  poster:
    "/store-preview/guides/designcraft/designcraft-data-merge.webp?v=53328e90bf",
  width: 1280,
  height: 800,
  alt: "DesignCraft web edition opening Window, Utilities and Data Merge showing No data source, where clicking Select Data Source opens no file chooser and shows the message Pass csv, rows, or bytes from the control channel, then closing the panel restores the invitation layout",
};

export const vectorcraftPrintAndType: StudyClip = {
  src: "/store-preview/guides/vectorcraft/vectorcraft-print-and-type.mp4?v=774116de4b",
  poster:
    "/store-preview/guides/vectorcraft/vectorcraft-print-and-type.webp?v=f8adf0bc7b",
  width: 1280,
  height: 800,
  alt: "VectorCraft 0.25.3 showing a multicolor CMYK poster with Separations Preview open, turning off Magenta, Yellow and Black plates to leave Cyan active alone rendering monochrome plate density on the canvas, then turning all four plates back on to restore full color",
};

export const kdenliveColorWheels: StudyClip = {
  src: "/store-preview/guides/kdenlive/kdenlive-color-wheels.mp4?v=8bf9763b0e",
  poster:
    "/store-preview/guides/kdenlive/kdenlive-color-wheels.webp?v=0e36e583e1",
  width: 1280,
  height: 800,
  alt: "In Kdenlive's Lift/Gamma/Gain effect, dragging the Gamma color wheel shifts the synthetic preview clip toward warm magenta before returning smoothly to neutral",
};

export const handyDictation: StudyClip = {
  src: "/store-preview/guides/wispr-flow/handy-dictation-clip.mp4?v=36011d9c1b",
  poster:
    "/store-preview/guides/wispr-flow/handy-dictation-clip.webp?v=88adae6a09",
  width: 1280,
  height: 800,
  alt: "In a separate Mac demo using Handy's Parakeet Unified English 0.6B model, a synthetic recording pastes Field notes sync check. 3 bench notes ready for Friday review into a blank TextEdit document before clearing back to empty",
  caption:
    "In a separate Mac demo, Handy used Parakeet Unified English 0.6B to transcribe a recording into TextEdit.",
};

export const cadcraftPlan: StudyClip = {
  src: "/store-preview/guides/cadcraft/plan-cadcraft-clip.mp4?v=e21b41f4ed",
  poster: "/store-preview/guides/cadcraft/plan-cadcraft-clip.webp?v=b4dd618b34",
  width: 1280,
  height: 800,
  alt: "Zooming through a doorway to dimensioned glazing in an invented studio plan in CADCraft, then back.",
};

export const cadcraftCheckHole: StudyClip = {
  src: "/store-preview/guides/cadcraft/cadcraft-check-a-hole.mp4?v=5dd472a380",
  poster:
    "/store-preview/guides/cadcraft/cadcraft-check-a-hole.webp?v=778e66d94e",
  width: 1280,
  height: 800,
  alt: "CADCraft web app showing a two-vent plate drawing where selecting the left circle opens Properties with Radius 49.0000 and Diameter 98.0000, then pressing Escape clears the selection",
};

export const cadcraftDraftPanel: StudyClip = {
  src: "/store-preview/guides/cadcraft/cadcraft-draft-a-panel.mp4?v=cc25ce579a",
  poster:
    "/store-preview/guides/cadcraft/cadcraft-draft-a-panel.webp?v=1c6f128112",
  width: 1280,
  height: 800,
  alt: "CADCraft web app with the synthetic Jubilee back panel DXF where the Hatch dialog with ANSI31 preselected picks an interior point and fills the panel with hatch leaving every hole, slot and cutout clear, zooming in and out with the wheel, then recoloring the hatch cyan from Properties and undoing twice restores the plain panel",
};

export const vikunjaTimelineViews: StudyClip = {
  src: "/store-preview/guides/vikunja/vikunja-timeline-views.mp4?v=d1e7483d40",
  poster:
    "/store-preview/guides/vikunja/vikunja-timeline-views.webp?v=e8d87cf8c6",
  width: 1280,
  height: 800,
  alt: "Vikunja 2.9.1 switching from a fictional Autumn exhibition task list to the Gantt timeline after editing Track lighting dates forward by two days so its bar shifts right, then restoring the original dates and list view",
};

export const vikunjaSharing: StudyClip = {
  src: "/store-preview/guides/vikunja/vikunja-sharing-in-vikunja.mp4?v=d3441653dd",
  poster:
    "/store-preview/guides/vikunja/vikunja-sharing-in-vikunja.webp?v=6e19c3016c",
  width: 1280,
  height: 800,
  alt: "Self-hosted Vikunja 2.9.1 with the Autumn Launch project list where Share this project opens a link-share dialog set to Read only permission, then Cancel closes the dialog back to the project list",
};

export const vikunjaRepeating: StudyClip = {
  src: "/store-preview/guides/vikunja/vikunja-repeating-in-vikunja.mp4?v=48903f9109",
  poster:
    "/store-preview/guides/vikunja/vikunja-repeating-in-vikunja.webp?v=299c833e24",
  width: 1280,
  height: 800,
  alt: "Self-hosted Vikunja 2.9.1 with a fictional Studio upkeep list where typing Water studio ferns every 2 weeks creates a task due in 2 hours, opening its detail shows Repeat Every 2 weeks, then deleting it restores the list",
};

export const notecraftPage: StudyClip = {
  src: "/store-preview/guides/onenote/page-notecraft-clip.mp4?v=e2f17d16b2",
  poster: "/store-preview/guides/onenote/page-notecraft-clip.webp?v=2414b1994c",
  width: 1280,
  height: 800,
  alt: "Switching between invented Harbor Notes and Weather Notes pages in NoteCraft.",
};

export const notecraftSearchFivePages: StudyClip = {
  src: "/store-preview/guides/notecraft/notecraft-search-five-pages.mp4?v=09445a75c2",
  poster:
    "/store-preview/guides/notecraft/notecraft-search-five-pages.webp?v=983e819f9c",
  width: 1280,
  height: 800,
  alt: "NoteCraft Desktop 0.0.42 with a fictional five-page notebook open where typing Aurora into Search all pages opens the results dropdown beside the page highlighting the matching closing-notes snippet among five matches, then clearing the search returns to the open page",
};

export const soundcraftLong: StudyClip = {
  src: "/store-preview/guides/audition/soundcraft-long-recording-whole-clip.mp4?v=3cec068078",
  poster:
    "/store-preview/guides/audition/soundcraft-long-recording-whole-clip.webp?v=b1905fa04c",
  width: 1280,
  height: 800,
  alt: "Zooming in to show a whole invented six-second tone recording in SoundCraft.",
};

export const drawdbTyping: StudyClip = {
  src: "/store-preview/guides/dbdiagram-io/typing-drawdb-clip.mp4?v=87435c4f80",
  poster:
    "/store-preview/guides/dbdiagram-io/typing-drawdb-clip.webp?v=c782693f71",
  width: 1280,
  height: 800,
  alt: "Typing a field name in the Structure panel field editor for an invented harbor_ferries table in drawDB.",
};

export const graphvizCircle: StudyClip = {
  src: "/store-preview/guides/graphviz-review/circle-graphviz-clip.mp4?v=7255d15c64",
  poster:
    "/store-preview/guides/graphviz-review/circle-graphviz-clip.webp?v=05c3559c46",
  width: 1280,
  height: 800,
  alt: "Airline routes drawn as a circle of cities in Graphviz Online.",
};

export const effectcraftTilt3d: StudyClip = {
  src: "/store-preview/guides/effectcraft-review/effectcraft-3d-clip.mp4?v=e7d2ebe08a",
  poster:
    "/store-preview/guides/effectcraft-review/effectcraft-3d-clip.webp?v=f8c8c79071",
  width: 1280,
  height: 800,
  alt: "EffectCraft’s 3D Showcase sample with its camera, lights and cards listed in the timeline. The title, reading Classic 3D, tips fifteen degrees on its X axis and back.",
};

export const immichLandscapes: StudyClip = {
  src: "/store-preview/guides/immich/immich-landscapes-clip.mp4?v=2e01c9779c",
  poster:
    "/store-preview/guides/immich/immich-landscapes-clip.webp?v=0be8033941",
  width: 1280,
  height: 800,
  alt: "Immich's Landscapes album with 13 photos in a grid. The first photo, white houses above a green coast, opens full-screen, then steps to a dusky valley and a misty heath before returning to the grid.",
};

export const librecadIsland: StudyClip = {
  src: "/store-preview/guides/librecad/librecad-island-clip.mp4?v=c8f67ee3ad",
  poster:
    "/store-preview/guides/librecad/librecad-island-clip.webp?v=decf111c91",
  width: 1280,
  height: 800,
  alt: "LibreCAD floor plan of a made-up studio. Window Zoom boxes the kitchen island, showing its 2410 dimension, then Auto Zoom returns to the full plan.",
};

export const texturecraftPaint: StudyClip = {
  src: "/store-preview/guides/texturecraft-review/texturecraft-paint-clip.mp4?v=ac7ff8bf1a",
  poster:
    "/store-preview/guides/texturecraft-review/texturecraft-paint-clip.webp?v=68869ef912",
  width: 1280,
  height: 768,
  alt: "TextureCraft with a plain white ball on the left and its blank flat texture on the right. The pointer paints one wide dark-red stroke across the ball, which also appears on the flat texture, then the stroke is undone.",
};

export const effectcraftArctic: StudyClip = {
  src: "/store-preview/guides/after-effects/effectcraft-arctic-clip.mp4?v=12ce631fe3",
  poster:
    "/store-preview/guides/after-effects/effectcraft-arctic-clip.webp?v=7503d04629",
  width: 1280,
  height: 800,
  alt: "A film about Arctic Norway open in EffectCraft. The words Arctic Norway arrive letter by letter over a snowy river, a smaller line fades in below, and then the playhead returns to the start.",
};

export const clipsTimedComment: StudyClip = {
  src: "/store-preview/guides/clips/clips-timed-comment-clip.mp4?v=2440dace2a",
  poster:
    "/store-preview/guides/clips/clips-timed-comment-clip.webp?v=75b2f8cc4d",
  width: 1280,
  height: 800,
  alt: "Agent-Native Clips showing an invented Juniper Supply walkthrough paused at the start. Clicking the 0:08 comment timestamp jumps the player straight to Delivery and settings with the comment highlighted on the timeline, then scrubbing back returns to the start.",
};
