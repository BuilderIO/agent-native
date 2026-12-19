// English editorial edition. Other locales use the translated Store listing.
export const appDescriptions: Partial<Record<string, readonly string[]>> = {
  excalidraw: [
    "Excalidraw is a shared whiteboard for working out an idea while it’s still easy to change. Its hand-drawn lines make a rough sketch feel like an invitation to move things around.",
    "Try mapping how a bug gets fixed. Draw a box for each step, connect the boxes with arrows and invite a teammate to fill in the missing decisions. When you move a box, its arrows follow. Save the board as an .excalidraw file so you can pick up where you left off.",
    "If the flowchart gets crowded, the optional Tidy diagram mod lines up connected shapes in rows. The Paste table mod turns spreadsheet cells into an editable table right beside the drawing.",
  ],
  openpencil: [
    "OpenPencil gives you a local canvas for exploring a design from a Figma file. Open a copy of a .fig file, inspect the layers and try a different layout without touching the team’s original.",
    "For a pricing page, build one plan card as a reusable component and lay out the plans side by side in a frame. Use design tokens for colors you want to keep consistent across the cards.",
    "Two optional mods help with the details. Remap fonts lets you replace a missing typeface across the page and match individual weights. Compare gaps shows the distance in pixels between selected cards so you can spot uneven spacing.",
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
