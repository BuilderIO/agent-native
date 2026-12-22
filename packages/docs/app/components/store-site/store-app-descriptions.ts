// English editorial edition. Other locales use the translated Store listing.
export const appDescriptions: Partial<Record<string, readonly string[]>> = {
  excalidraw: [
    "Excalidraw is a shared whiteboard for sketches, flowcharts and wireframes. Its hand-drawn lines give even a neatly organized diagram the feel of a work in progress.",
    "That roughness is useful in a design review. Teammates can draw over a screen, suggest a different path or move a whole section while everyone watches. You can keep an editable copy of the board after the session ends.",
  ],
  openpencil: [
    "OpenPencil is a design editor that opens Figma files on your computer. You can explore a new direction in a local copy while your team keeps working in the original.",
    "It’s especially useful for reusable interface elements. A button can have several states, and a change to a shared color or spacing value carries through the design. If your team relies on Figma’s cloud libraries, keep the shared file in Figma.",
  ],
  photocraft: [
    "PhotoCraft is a layered photo editor for retouching portraits, combining images and making graphics. For a poster, put the subject and background on separate layers. Use a mask to hide the original background, then refine the edges of the subject as you try different backdrops.",
    "Use curves to adjust the contrast. To check whether you’ve lost detail in the shadows, add the optional History wipe mod. Pin an earlier version and drag a divider across the image to compare the same area before and after your edit.",
    "Working with a layered PSD? Keep the original and test a copy in Photoshop before handing it off. PhotoCraft is in early alpha and some files can look different or fail to reopen in Photoshop.",
  ],
  figcraft: [
    "FigCraft lets you try out a website or app before you write code. Lay out the screens side by side, then connect them into a clickable prototype. Walk through sign-up from the first button to the welcome screen and see where a step is missing.",
    "For a second pass, add the optional Stress test text mod. It puts a copy with longer labels beside the original so you can see which buttons might wrap after translation. The Check tap zones mod flags controls that may be hard to hit on a phone.",
  ],
  hyperframes: [
    "HyperFrames combines video, sound and captions with motion graphics you build in HTML, CSS and JavaScript. If you make a product demo every release, you can reuse the animation and change the data behind it.",
    "Start with a screen recording and add captions and callouts for the steps people tend to miss. If your recording includes a click log, the optional Zoom clicks mod can bring those controls into close-up.",
  ],
  t3: [
    "T3 Code keeps your coding agent’s conversation beside the project files and Git changes. You can follow a change as the agent works and check how the result compares with your request.",
    "Try describing a bug and asking the agent to trace the behavior through the project. Read the relevant files alongside its explanation, then ask for a fix and review the changes before you commit.",
  ],
  appflowy: [
    "AppFlowy brings documents and databases together on your Mac. Keep meeting notes in a project page and track the decisions, owners and deadlines in a database. You can work locally without setting up an account or a server.",
    "To share a folder of notes, add the optional Export Markdown mod. Choose a page or space and export its documents as Markdown files. Databases and attachments stay in AppFlowy.",
  ],
  opencode: [
    "OpenCode lets you bring your own AI provider to a coding project. Point it at a folder, describe the change you want and follow the agent’s work in a session you can return to later.",
    "For a change that spans several files, the optional Diff bookmarks mod lets you mark files as reviewed and pin individual changes you want to revisit.",
  ],
  drawdb: [
    "Use drawDB to work out how tables fit together before you create a database. Draw customers, orders and products on the canvas, connect their keys and inspect the SQL the diagram generates. Your diagrams stay in your Desktop profile without a sign-in.",
    "To see how a query would get from customers to products, add the optional Copy join mod. It finds the shortest path between two tables and copies the SQL for you to inspect.",
  ],
  zen: [
    "Zen is a Firefox-based browser that keeps each project’s tabs in its own workspace. Put a reference beside your draft in Split View, or open a link in Glance for a quick look without losing your place.",
    "If you collect more tabs than you can read, two optional mods can help. Snooze tabs brings a page back when you need it. Archive idle tabs lets you clear older pages in one pass and restore them later.",
  ],
  dbeaver: [
    "DBeaver lets you browse tables, run SQL and move data between databases such as PostgreSQL, MySQL and SQLite. The Agent-Native edition opens in a separate workspace, so your existing DBeaver connections stay untouched.",
    "To document a schema, add the optional Copy Mermaid mod. Select related tables in the database navigator and copy a diagram into your README. You can edit the diagram as text as the schema changes.",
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
};
