# Changelog

All notable user-facing changes to Design are documented here. Open it any time
from the command menu (Cmd+K → "What's new") or from Settings.

## 2026-12-11

### Added

- Design picks a visual style from your prompt, and you can turn on Diverge for bolder layouts and interactions.

### Improved

- Interact no longer has the style toolbar; use Copy to design to tweak styles.
- Layout guide and shadow type pickers in popover headers are a single dropdown.
- The Design home now uses a static backdrop to stay responsive
- Width and height show the measured size while a layer hugs or fills its contents.
- Minimal layout shows a page menu under the file name and docks the inspector while something is selected

### Fixed

- Chat errors now explain how to recover when an attachment URL can't be read.
- Creating an organization preserves the current organization so you can switch when you are ready.
- Restoring a version no longer leaves screens blank or mixed with older content when the agent or another tab writes to the design at the same time
- Selection outlines, handles and the size badge stay crisp and the right size at every canvas zoom.
- Switch organizations or create a new one from your profile menu at the top of the sidebar.

## 2026-12-10

### Fixed

- Pinching the trackpad over the editor's panels no longer zooms the whole browser page and cuts off the side panels.
- The reference copy and snapshot toolbar on web page frames now appears only while the frame is selected, instead of staying on screen after you click away.

## 2026-12-09

### Improved

- The editor chat greets you with a pick-up prompt when your design already has screens

### Fixed

- The Continue with Google button now shows a loading spinner on the sign-in page instead of going blank.
- The toolbar's Frame button now shows the shape you picked, so you can see which tool is active.
- Adding auto layout no longer turns a layer's spare room into padding, so the alignment buttons move it. Text you drag out now grows with its font size, and the padding field shows both values (for example 0, 122) when the sides differ.

## 2026-12-08

### Improved

- Stroke is now Border and Outline for boxes: set each border side's width, style and color, and give an outline an offset. Vectors keep Stroke, with Start and End point as dropdowns for open paths.
- The inspector is cleaner: Layout merges into one section with min and max rows, layout guides open a settings dialog, token fields and the font picker filter as you type, and dialogs open flush against the inspector.

### Changed

- Asking for access to a design now works the way it does in Content and Clips. A design link you can't open says whether you don't have access or the design doesn't exist, in the editor and in Present. Signed in, you can request access with an optional note, and the page opens the design once the owner approves; signed out, you sign in first and come back to the link. The owner gets a notification and an email, and approves from either or from the Share dialog, choosing the role to grant.

## 2026-12-07

### Added

- After a capture in Interact, the success toast has a Show on canvas button that takes you to the new screen in Design.
- For Fusion app screens, the inspector's Code section shows the selected layer's source line with its file on the right, a Developer disclosure with the path and View full code, and holding ⌥ on the canvas shows the layer's file:line chip, which jumps to that section.
- Select in Interact opens a toolbar on the picked layer (font, weight, size, align, color and spacing for text; fill, radius and gap for boxes) with a note line; each change previews live as a numbered pin, and the batch can be saved to the design or sent to the agent together.
- Drag frames or selected layers from the layer hierarchy onto another page to move them there.

### Improved

- Interact's Screen panel opens on Responsive, lists Responsive, Desktop, Tablet and Mobile in one row, rotates tablets and phones, and themes the preview Light or Dark from the app's own default; the preview always fits, so the zoom menu is gone.
- The color picker now opens on your design tokens when the app has them.
- Drag tokens within a group or use the new menu commands and shortcuts to save their order.
- Hovering a comment pin now grows the pin itself into a preview of the thread's first comment, and clicking it opens the thread to the right of the pin, moving the canvas if the thread would not fit. In Present, a pin by the right edge grows and opens to the left instead.
- Drag pages to reorder them, or use the right-click menu and keyboard shortcuts for page and file actions.
- Right-click a layer on the canvas or in the Layers panel to cut, paste, duplicate, reorder, or delete it and see the keyboard shortcuts.
- Search and run editor commands from the toolbar or with Cmd/Ctrl+K, with shortcuts and hints for unavailable actions.
- The sidebar shows your workspace's icon next to its name when one is set.

### Fixed

- Save local copy now lets you choose the ZIP name and folder in browsers that support a save dialog.

## 2026-12-06

### Added

- Use Alt and the arrow keys to reorder, nest, or unnest layers in the Layers panel.

### Improved

- Place comment pins with the keyboard, select frames with Enter or Space, and cancel unfinished canvas edits without saving a partial move or resize.
- The editor has clearer selection and focus colors, and Typography details now previews your selected text and supports arrow-key navigation.

## 2026-12-05

### Improved

- Hovering the Margin or Padding fields now highlights that spacing on the canvas, and flex frames no longer show Margin twice.

## 2026-12-04

### Added

- Spotlight me asks everyone on the canvas to accept before they follow your screen, shows how many accepted, and lets someone ask to take the spotlight over.

### Improved

- Opening a design is faster: the home page and editor load far less code up front, and a single brief loading screen with a progress bar for large files replaces the stacked loading states.
- The editor has a new look, with pinned comments that follow the layer they're on, a quicker Create menu, and clearer tool hints.

### Fixed

- Boards with widely spaced screens now open with a screen in view instead of on empty canvas.

## 2026-12-03

### Added

- Generate images from the new Image tool in the toolbar, with a model and aspect ratio picker

### Fixed

- Constraints on rotated layers and inside rotated frames keep the layer's size and pin the distances you see, and Hug, direction and alignment edits handle hidden layers, percentage sizes and reversed rows correctly.

## 2026-12-02

### Improved

- PNG export now handles designs with large images and returns big PNGs as a download link instead of failing at 5 MB.

### Fixed

- Canvas hover and marquee selection stay responsive on dense boards, and interrupted transforms restore the previous geometry.
- Presentation mode opens large boards one screen at a time.
- Dragging a resize handle on a centered control keeps the opposite edge or corner in place.
- Design home greets returning users with a new prompt

## 2026-12-01

### Added

- Grids can use Auto columns with a minimum width, so they fit as many columns as there's room for

### Improved

- The What's New button now opens a compact preview without leaving the editor.
- Large boards stay responsive: screens in view always load, off-screen and overview screens stop animating, and marquee selection and the layers panel no longer slow down as designs grow
- Design holds less memory while editing large boards
- Design releases more memory after you close the editor
- Uses less memory when you duplicate screens and undo the copies.

### Fixed

- Alignment moves selected Auto Layout children that have their own alignment setting.
- Dragging the rotation handle correctly rotates layers whose source uses turns, radians, or gradians.
- Editing a gradient stop keeps the gradient's direction, shape and position.
- Hiding a fill shared by several selected layers no longer saves invalid CSS.
- Hiding the independent corner fields or nudging the radius no longer flattens corners that differ.
- Nudging padding or gap on several selected layers stops at zero instead of saving a negative value.
- Screen alignment and spacing use the visible edges of content-sized screens.
- Selecting several text layers and changing their resize mode keeps each layer's own size.
- Streaming screen previews now grow to show the full page instead of clipping at the viewport height.
- Frame corner radius, spacing, and edge resize handles are easier to grab on the canvas.
- Alignment moves Auto Layout children to the intended edge in reversed and right-to-left layouts.
- Alt-dragging a screen resize handle keeps the screen centered when it snaps
- Arrow keys on a focused panel handle or collapsed layer no longer move the selected screen
- Fixed arrow-key nudging in right-to-left layouts
- Marquee selection skips layers outside the visible area of a screen
- One Undo now restores every layer after resizing a multi-selection
- Photos on the canvas no longer turn into blank blocks with initials after the image resize change.
- Pressing an arrow key while dragging a screen no longer saves the unfinished position
- Resizing several layers that include a thin divider no longer makes them jump to several times their size
- Screen moves and resizes snap to the visible edges of content-fit screens
- The font upload button in Typography is labeled Upload font and opens its storage prompt right next to it

### Removed

- Breakpoints are removed, and edits in any frame now apply at every width. Designs that already have breakpoints keep them.

## 2026-11-30

### Improved

- Dense designs retain less memory while keeping recently opened screens ready
- Design opens large HTML fragments with many top-level layers faster
- Design uses less memory in long editing sessions on large boards.

### Fixed

- Adding a blur or text stroke to layers with different values now applies a valid effect
- Changing a stroke's position no longer overwrites a second stroke on the same layer
- Nudging the width or height of several selected layers resizes each from its own size
- Setting X or Y on several selected layers keeps each layer's other position
- A new design now opens with its first frame fully in view between the side panels.
- Align and distribute on the overview now line up rotated screens by their visible edges
- Aligning, distributing or tidying layers picked from two screens no longer moves only some of them.
- Arrow keys follow the visible direction of flex layouts when reordering layers.
- Canvas selection stays on the latest layer when editor replies arrive late.
- Design can fit very large canvas selections without running into browser limits
- Cancelling a drag or clicking a resize handle no longer changes the height of a screen that fits its content.
- Flipping a scaled layer keeps its scale, and flipping several layers flips each one from its own state
- Image drops land at the pointer on rotated screens, image uploads respect newer URL edits, and Figma frames load on the first try.
- Long pasted text creates a short layer name while keeping the full text in the design.
- Keep loaded canvas previews visible while screen sources reload.
- Keyboard nudge, align, distribute, tidy up and reorder no longer move locked layers.
- Layer drags respect axis locks, alignment guides, and the grid bypass shortcut.
- Layers preserves keyboard focus, stops drag scrolling when the pointer leaves the panel, keeps moved layers in place, and protects locked layers from deletion.
- Links between screens now work in presentation mode, and Space activates the focused button instead of changing screens.
- Marquee selection reaches nested groups, skips invisible layers, and keeps the original selection when Shift is released before the drag ends.
- Paste to Replace keeps your current selection when you select something else while its image is still uploading
- Pasting several screens now places, selects and undoes all of them together.
- Previews avoid source-tracking errors on screens with very wide or deeply nested layer trees.
- Reduced the memory Design holds after closing the canvas
- Resize handles follow the pointer on layers that have a CSS scale
- Resizing a layer centred with a percentage translate keeps the opposite corner still, alone or in a multi-selection
- Rotating a screen past the half turn now shows and saves the angle you turned it to
- Select all now leaves out locked and hidden layers and screens.
- Shader previews continue working in deeply nested HTML documents
- Shader previews preserve HTML structure around Unicode text
- The model picker now opens right below its button when there's room, instead of far above the composer.
- Tidy up no longer pushes rotated screens further on every press.
- Clearing the text of a table cell keeps the cell instead of shifting the rest of its row
- Coding handoffs no longer include the hidden board file.
- Download HTML and ZIP now include the tweaks you saved on the canvas.
- Editing an auto layout gap preserves spacing on the other axis
- HTML exports preserve project styles and document rendering, and clarify when external assets need a connection.
- Layer links restore selection after reload, Rename opens Layers from any sidebar tab, Show and Unlock target layers with their own state, and Redo restores the layers released by Ungroup.
- Layer renames preserve keyboard focus and in-progress typing, failed screen renames restore their previous names, child layers reflect screen locks and visibility, and Ungroup keeps the selection intact on failure.
- PNG and handoff ZIP downloads keep non-Latin names.
- Reloading or closing a design while typing in a text layer now asks before discarding the unsaved text
- Resizing Design to desktop closes the mobile Properties sheet and restores canvas interaction
- The custom export scale field can now be cleared and retyped, including values like 0.5.
- The Effects inspector shows the settings supported by text shadows.
- Undo, Redo and version restore now keep their place after you rename, add, delete or restore screens: Cmd+Z no longer gets stuck or skips to an older edit, Redo brings back work on a new screen, and a restored screen keeps its position.
- Undo restores the entire text box after a text resize mode change.

## 2026-11-29

### Added

- Read computed CSS values for a layer in the primary screen or a mounted responsive preview through the Design browser tool.

### Improved

- Duplicate layers faster in large Design documents without linked components
- Editing text or styles without shifting later layers now uses less memory in large screens.
- Grab either side of a selection corner to resize, or move farther outside to rotate. The radius knob sits diagonally inside the corner, clear of both resize edges.
- Large multiline pastes into empty text layers finish faster and keep the caret on the final line
- Large screens use less memory when building the layer list.
- Open Design documents use less memory when preparing canvas previews.
- Reduce memory used by layer selectors when opening nested HTML designs.
- Reduce memory used by layers that share CSS classes on the same screen.
- Select layers faster when many visual effects overlap
- Design edits provide clearer recovery guidance when a batch conflicts
- Disabled paste, auto layout, and view menu items now explain why they are unavailable when you hover them.

### Fixed

- Chat titles for designs started from Home no longer show hidden context markup.
- Design keeps search filters and template previews after reload, preserves screen order in copies, and handles overlapping renames and deletes.
- Frame labels stay draggable after selecting nearby layers.
- Layers keeps selections intact during search, drag, and grouping, reveals layers for renaming, and saves visibility and lock changes across pages.
- Keep shader previews rendering when one preview replaces another
- Option-drag keeps the original layer in place when dropping onto a screen row
- Release old HTML documents held by inline and class-based style tokens during server-side design editing.
- The Layers panel preserves automatic names and active rename drafts, respects locks when grouping, and deletes multi-selections that contain layers with native effects
- Undo restores the surviving variant group when you delete two screens in succession.
- Adding or drawing several screens in quick succession keeps every screen listed and undoable.
- Alignment respects the selected responsive breakpoint and edit scope.
- Alt-dragging pixel fields changes them in fine steps, pressing Escape during a color drag saves the color shown on the canvas, and opacity saves without long decimals
- Arrow-key nudges preserve the untouched axis and keep stretched layers the same size.
- Arrow keys move all selected layers together and follow the canvas direction inside transformed frames.
- Canvas shortcuts respect focus in open menus and dialogs.
- Canvas text editing reveals truncated text, keeps browser copy and paste available, applies sizing to the text box, and preserves authored controls and inline markup.
- Clicking a multi-selection resize handle leaves layers in place until you drag.
- Design edits now say when a rejected batch was not saved, and treat overlapping search matches as ambiguous
- Design edits recover from conflicts and complete larger requests in smaller steps
- Dropping or pasting several images now fans them out instead of stacking them, and SVG files drop onto the canvas without file storage set up
- Escape cancels an active marquee and restores the selection you started with.
- Escape reliably cancels an active canvas resize or rotation
- HTML, ZIP, SVG and PDF exports keep your screen order, include edits made just before exporting, and keep non-Latin design titles in the file name.
- Image adjustments and the hide button no longer overwrite filter values you did not change
- Keep edits made while an image upload is still pending instead of reverting them when it finishes or fails
- Keyboard users can Tab out of the inspector, reach the Share panel's fields, and hear names for the Share panel and the embedded preview's Close button.
- Marquee selection follows the visible bounds of rotated screens.
- Nudging a Mixed corner radius or opacity now adjusts each selected layer instead of overwriting them all, and symmetric padding stays in the paired view after Undo or reload.
- On narrow screens the project menu stays reachable, panels sized on a wider screen no longer cover the canvas, and pages without a background read clearly in dark mode.
- Opening a screen's name and closing it without changes no longer renames the screen's file.
- Pasted multiline text keeps its line spacing and inline formatting after editing.
- Preserve Layers selections and rename drafts, and respect locked containers when moving layers.
- Pressing Enter or pasting several lines into a text layer keeps every line inside that layer instead of pushing new lines out of it
- Preview mode no longer shows a blank extra page, and arrow keys and Esc keep working after you click inside a prototype.
- Proportional resizing from an edge keeps the layer centered on the perpendicular axis.
- Resizing a rotated layer keeps the opposite edge anchored.
- Resizing the window keeps the screen board in view instead of leaving screens off-canvas or hidden behind panels.
- Restoring a design version stays pending until the editor refreshes, preventing duplicate restores.
- Rotating a layer with a stylesheet transform preserves its scale and translation.
- Show an error when an image fill upload fails after its picker is closed
- Shrinking a Shift-marquee keeps the original selection and removes layers the marquee no longer touches.
- The agent chat stays open when you reload the editor, and a reply you reload during no longer shows its beginning twice.
- Undo and Redo keep canvas colors in edit order, preserve independent screen moves, and stay inside an active text draft.
- Version history shows only real screens, explains when a version or the list fails to load, and the editor's chat saves your latest edit before the agent starts.

## 2026-11-28

### Added

- Inspect where a shared CSS variable is declared in an HTML screen, including its breakpoint overrides and exact source ranges.
- Source edits can insert, read and move static HTML paragraphs by a persistent node ID.

### Improved

- Dragging large screens avoids repeated layout stalls while the editor checks for animations.
- Large boards use less memory as you move between screen previews.
- Leaving the last open editor releases cached screen layer trees and parsed source.
- Visiting and editing screens releases preview callbacks that the canvas can no longer reuse.
- Dragging a layer inside a screen stays smooth on high-rate pointers
- Faster recovery of queued saves on boards with thousands of screens.
- Opening screens with deeply nested layers spends less time identifying editable elements.

### Fixed

- Apply to source preserves edits made on disk while the local file preview or its write confirmation is open.
- Avoid a pause when panning past densely layered screens.
- Panning or zooming a large board keeps mounted previews from losing their source while the camera moves.
- Canvas tools and zoom stay within reach on small screens and between open panels.
- Canvas zoom no longer jumps back when a previous wheel gesture finishes updating the zoom control.
- Coding handoffs preserve JSX and TSX source when a design has applied tokens.
- Editing a layer after a source insertion now preserves the neighboring layer.
- Figma file imports recover the saved screens when the final upload response is interrupted.
- Horizontal distribution spaces selected layers evenly on the overview canvas.
- Long editing sessions release the contents of discarded Redo steps when you make a new edit.
- New text layers keep what you typed when the editor retries opening them.
- Layers near the edge of a zoomed-out screen are easier to select.
- Standalone HTML exports render authored React screens with their styles and interactions.
- Switching windows cancels an unfinished board move, and losing pointer capture finishes a marquee selection.
- Tab and Shift+Tab now select sibling layers after a canvas click.
- The editor releases cached layer trees for closed screen copies that share markup with an open screen.
- Undo and redo now preserve an independently edited caption when you move its layer between containers.
- Design no longer drops an open design into an error page when an idle tab's first request times out.
- Dragging an inspector control no longer floods the app with selection updates.
- Keyboard focus stays inside the delete confirmation and returns to the project title when you cancel.
- Rapid Undo and Redo save the final edit without queuing a separate file request for every keystroke.

## 2026-11-27

### Added

- Agents connected to Design through MCP can now find and use its tools for imports, exports, components, design states, versions, source edits, a connected localhost app's files, remix boards, templates and Builder app screens, and they ask you first before deleting a design, state or template, undoing a Figma import, starting a Builder branch, sending changes to or deploying a Builder app, publishing a preview, turning on shared live previews or uploading replay screenshots to public storage.

### Improved

- Dragging a layer between screens no longer redraws the whole board on every frame.
- Faster screen selection and resize/rotate on large boards

### Fixed

- An open design no longer drops to "Design not found" when you return to an idle tab; it stays open and reloads on its own.

## 2026-11-26

### Improved

- Responsive layouts now come from the layout itself: grids can auto-fit their columns to a minimum width, and width-specific breakpoint editing is gone.
- Arrange items in the right-click menu now explain why they are disabled.
- The layers panel now lists the components in your design, and each one opens its
  component. Export preview now says why it cannot render instead of always
  reporting "Preview unavailable".

### Fixed

- Zooming a large board no longer snaps back to the previous zoom partway through a pinch or ctrl+scroll.
- An image edit that succeeds no longer shows a "Generation may have stopped" error.
- Arrange options in the right-click menu now reorder an image or layer selected in another screen from the overview.

## 2026-11-25

### Improved

- Large boards pan more smoothly when zoomed out: screens and Layers panel rows outside the view no longer slow every frame.

## 2026-11-24

### Improved

- Large photos no longer make the canvas stutter while panning

### Fixed

- Image and slide requests no longer fail by trying to call other apps; images go through Assets when it is connected.
- Opening visual edit from an external agent now opens the design overview.
- Long design titles stay clear of the sidebar controls, with the full title available on hover or keyboard focus.
- Opening a localhost app in Design from an agent no longer fails with a view-move refusal.
- The inspector stays readable when resized or reopened.
- The "You don't have access to edit this design" banner no longer shows a zoom percentage.
- The floating inspector panel fits narrow editor windows without clipping controls.

## 2026-11-23

### Added

- Number fields in the inspector (width, height, opacity, corner radius, font size, line height and letter spacing) can bind to the design's tokens from a list under the field

### Improved

- The inspector sits on a 16px grid: section titles are larger, field names move into tooltips, and rows no longer reserve an empty action column.

### Fixed

- Edits on large designs no longer fail in workspaces without file storage, and version history now saves only the screens that changed

## 2026-11-22

### Fixed

- Saving a journey storyboard's screenshots to a design works again.

## 2026-11-20

### Added

- Content pages can pin a picture of a screen from a design you can open; paste the screen's copied link into the page.

### Improved

- Design edits provide clearer recovery guidance when a batch conflicts
- The top bar is gone, and its controls now sit at the top of the left and right columns. The left panel has Agent, File, and Library tabs, and Comments opens from the right column head. Screens are now called Pages, menus are tighter, and both panels resize from the keyboard and remember their width.

### Fixed

- Saving a template without a design screen now explains what to add.

## 2026-11-19

### Improved

- New designs now generate a first draft directly using sensible defaults instead of stopping for intake questions.

### Fixed

- Design no longer fails with an empty response when it can't save a change, and now says plainly when nothing was saved.

## 2026-11-18

### Improved

- Design Systems and Design System Intelligence are removed from Design. Tokens now come only from the design itself, imported token files, and your edits.
- Every new hosted signup now sets up a Builder account automatically, so AI features are ready on first load.
- Removed the Design review tools: the accessibility audit, the visual diff panel, and the run-design-audit, apply-a11y-fix, get-design-review and get-design-branch-diff actions. There is no replacement for them.
- Unexpected errors now show a clearer message.

### Fixed

- Fix a crash in older Design editor tabs after an update
- Panel settings in older editor tabs now save correctly.
- The agent now learns why an edit missed when it wrote line breaks as \n or an earlier edit in the same batch already changed the text, so it can fix the edit instead of failing
- Template suggestions no longer appear for designs that already contain files

## 2026-11-17

### Improved

- Clear pending design edits without applying them to source
- Design edits can be cleared without applying them to app source
- Tweaks now live only in the inspector, and knobs you drag inside a screen in Interact stay local to that screen and are never saved.

### Fixed

- Ambiguous localhost connections now explain how to select the intended bridge.
- Authored entrance animations play in Design mode as well as Interact mode
- Double-clicking a board container selects the child under the pointer consistently

### Changed

- Creative context is removed from Design, including the Library, the context picker in the new design popover, and Add to context.

## 2026-11-16

### Added

- Build a remix board in Design without signing in; sign in only to share it, and the board moves into your account.
- Dragging a dial or slider inside an Interact frame now saves that knob, so other frames follow and Apply includes the change
- Floating tweaks stay available over the canvas while you work in Design
- Paste frames and elements copied from other design apps into a design.

### Improved

- One tweak knob can now drive several screens, and Interact keeps the current tweak values instead of resetting them to defaults.
- Review comments can mention the default agent or choose a specific model.

### Fixed

- A left panel an agent opens in the editor now stays open instead of switching back.
- Applying canvas changes now keeps sent tweaks pending until source verification is acknowledged.
- Applying pending tweaks preserves the remaining undo history and uses the current design when acknowledging source updates.
- Fixed Apply handoffs for live edits, tweak tokens, and Interact previews
- Fixed the floating Tweaks panel covering inspector controls by default.
- Pending visual edits stay queued until the host starts applying them
- Review comments that mention the agent now reach the host chat from both new comments and replies.
- Shared live previews now show the snapshot when a tunnel is unavailable.

### Changed

- Sharing a live preview now asks before enabling design-wide live collaboration.

## 2026-11-15

### Added

- Open local designs in the desktop app, view blocked public references, and share live previews through a tunnel.

### Improved

- Right-click Select layer now reaches canvases, videos, and backgrounds hidden behind what you clicked, and the agent sees them as effect candidates.

### Fixed

- Design generation recovers when a screen is mistakenly identified as an email
- Fast knob changes now save their final value, even when you close the tab while a save is still running.

## 2026-11-14

### Improved

- A Lab you changed can go back to its default with Use default in Settings › Labs, so it follows later rollouts again.
- Invalid screen placement requests are rejected before incomplete designs are saved.

### Fixed

- Labs that Builder decides for you now show as set and can't be switched, instead of offering a choice that wasn't applied.

## 2026-11-13

### Fixed

- Unavailable collaborator photos now show initials instead of broken images

## 2026-11-12

### Improved

- Automatic Builder setup is available to more new Design users during signup.

### Fixed

- Asking the agent to remove a layer on mobile now hides it at that width instead of deleting it on every screen size.
- Design no longer tells people who signed in with their Builder account that Builder isn't connected.
- PNG exports requested from chat now use the screen's own width and a sharper 2x resolution.
- When the agent changes a layer's font to a popular Google font, the screen now loads that font.
- Pasting too many files, or a file over 15 MB, now tells you how many were left out instead of dropping them silently.

## 2026-11-11

### Added

- Comments keep what you've typed through a reload, in each reply, edit and new pin. Paste or drop images into a comment, up to five, post one that's only an image, and add or remove images when you edit it.

## 2026-11-10

### Added

- Comments can be formatted: select text for bold, italic, strikethrough, code or a link, or type Markdown for lists, quotes and code blocks.

### Fixed

- Builder account setup can finish after verified sign-in even if the app page closes.

## 2026-11-09

### Improved

- Share controls use a consistent compact layout.
- More save failures now say why, such as being offline or lacking permission.
- Automatic Builder setup now has bounded retries and a visible retry action when status is unavailable.

### Fixed

- Edits that couldn't be saved right away are merged into the latest version of the screen instead of being discarded, and a Not saved indicator shows while a save is still being retried
- Fixed designs being written twice when a prompt used attached photos or references.
- Automatic Builder setup starts sooner and continues if you leave the page during setup.

## 2026-11-08

### Fixed

- Google and email-link signups reliably finish automatic Builder setup when signup cookies are lost.

## 2026-11-07

### Improved

- File → Import now brings a whole .fig or HTML file straight onto the canvas, with no Import panel, and refuses a .fig too large for the browser right away with a suggestion to paste a Figma link instead.

## 2026-11-06

### Added

- Add several Figma pages or frames to the prompt at once from a link, and attach .fig files with their images; files too large to read in the browser point you to a link instead.
- Adds a signup experiment that connects new Builder accounts automatically after acceptance and verification.

### Improved

- Builder signup terms now appear alongside the existing legal footer
- Attach a copied Figma frame or a .fig file to your prompt as reference for the agent, or paste a frame on the canvas to import it exactly, with no Figma token.
- Selecting a layer or screen on a large board responds faster.

### Fixed

- Choosing a tab on Home right after the page opens now sticks instead of switching back to Recent.
- Copies of an element made from chat no longer share ids with the original
- Design signup experiments now retain attribution through account creation and fallback

  Automatic Builder activation waits until the signup email is verified.
- Figma page and file links import the page's frames instead of an empty frame.
- Figma shows as connected in the composer and in Settings once you add an access token.
- Inserting an asset from chat now asks which screen to use, instead of silently adding it to the first screen, when the active screen can't be determined
- Moving an element to another screen from chat now takes it off the original screen instead of leaving a copy behind
- Recreating an attached Figma design keeps its logos and icons exact instead of redrawing them.
- Selecting or duplicating screens on a large design no longer makes the editor run out of memory.

## 2026-11-05

### Improved

- Failed saves in the editor now explain why, such as being offline or lacking permission.
- Add Figma designs, design references, and websites directly from the composer.
- Large designs stay more responsive while screens load
- Large designs with hundreds of screens load, pan, and select faster on the canvas.
- Smoother panning, zooming and selecting on large designs

### Fixed

- Design home restores your library tab without a loading error.
- Screens with fallback styles can be saved without a false HTML error.
- Screens in view on a large design's canvas now load their previews instead of staying gray.
- Failed saves in the editor now show an error message instead of failing silently.
- Large designs open without loading every screen at once.
- Renaming a screen to a name that is already taken, or saving an invalid file name or source path, now shows the real reason instead of "Internal server error".

## 2026-11-04

### Fixed

- Fixed the right-click menu failing to open on previews hosted on another origin.
- Ungrouping cards inside a flex or grid row now puts them back in the row instead of leaving them pinned and breaking the layout.

## 2026-11-03

### Fixed

- Design runs on Claude models no longer fail right after the agent takes a screenshot of the design.
- Design runs on GPT-6 Luna no longer fail when the agent saves a design.
- The Design agent now fixes a screen it could not save, such as one with invalid HTML or a misplaced HubSpot email frame, and tries again instead of stopping the run.

## 2026-11-02

### Improved

- Keep drawing, panning and editing on the canvas while a new design generates

## 2026-10-30

### Improved

- Select content inside screens with one click while keeping selected frames and auto-layout containers draggable

## 2026-10-29

### Improved

- A person looks the same everywhere in comments: their photo when they have one, otherwise their initials on their own color, on the thread card, the @ list, the pins and the Threads list.
- Comment cards give every comment its own menu with Edit and Delete, show just how long ago it was posted, and name the buttons in the top corner when you hover them.
- Import is one button that opens your files, and pasting a Figma link into the home prompt offers to import it.
- Sharing is one panel: invite people and your organization's agents from one field, see everyone with access in one list, and find Copy link and Send to at the bottom.
- The comment card menu no longer has "Reply in thread"; mention an agent with @ to ask it something.
- The font menu lists the full Google Fonts library with each font previewed in its own face, and font size offers a type scale.
- The home prompt now starts a design without a mode switch

### Fixed

- Accounts with no profile photo now show initials in comments instead of a generic silhouette icon.
- Deleting a comment thread now deletes its replies too, and the thread menu says "Delete thread". You can delete a thread you started while it holds only your own replies, and editors can always delete it.
- Typing @ in a comment now finds anyone in your organization, not only the first few people alphabetically.
- Design ChatGPT tools describe parameters without referring to unavailable actions.

## 2026-10-28

### Fixed

- Design is less likely to fail when generating a screen with tweaks, files or canvas placements.
- Dragging a shape inside an SVG now moves it within the drawing, and X/Y, arrow keys, and align move it too.
- Illustrations the agent draws as SVG now open as separate layers you can select, recolor, and retype.
- Language and intelligence changes now work during voice chat.
- Rename a frame by double-clicking its title

## 2026-10-27

### Added

- Comment threads have a new menu: send a thread to the agent, ask it to suggest changes, have it reply in the thread, or apply the changes and resolve the comment in one step.
- Mention an AI agent in a comment, or ask it from the thread menu to reply, suggest or apply changes.

### Improved

- New Design signups may get a first draft sooner, without intake questions.
- Design ideas appear right away, with clear next steps after your first design.
- Design runs recover from temporary builder errors and report incomplete edits clearly
- New screens now fill in on the canvas as the agent writes them, with each element's frame drawn before its content appears
- Start designs with ready-to-use role-based prompts, then refine, export, or share your first result from the canvas.
- First-run setup makes free credits the primary path while keeping personal API keys one click away

### Fixed

- A comment thread no longer opens by itself after you create a frame.
- Design edits handle whitespace changes and identify stale snapshots clearly
- Design generation now recovers from temporary connection and edit conflicts
- Pinching to zoom over a comment pin or card now zooms the canvas instead of the browser.
- Images removed by undo, redo, or replacement stay gone when their upload
  finishes.
- Design imports make your source and page choices clear, and checklist steps take you to the right place.

## 2026-10-26

### Improved

- Comments have a new look: a cleaner thread card with agent badges and reactions, a reply box with mention chips and a toolbar, a Threads panel grouped by screen, and avatar pins on the canvas.
- The editor chat shows its context chips again, so picked screens and layers stay visible and removable after Select closes.
- The new-design prompt keeps Send as its main button; the mic still dictates.
- Voice edits make the smallest matching change, say the new value out loud, and start faster

### Fixed

- Rejected layer deletions no longer hide canvas content or clear the selection.
- Undoing an image paste keeps it removed when the upload finishes.
- Vector changes save reliably, and deleted pasted images stay deleted while uploads finish.
- Suggested actions in the docked chat sit on one line just above the prompt bar.

## 2026-10-25

### Fixed

- Bounce edits are saved when you leave the editor
- Clearing the final Motion track no longer blocks saving.
- Motion edits keep spring settings intact and save animation styles and easing presets on the first save.
- Double-clicking the Motion timeline adds a keyframe again
- Motion easing previews now render CSS steps and linear curves correctly while preserving spring values after source saves
- Clamped Bounce input returns to the saved value when the editor loses focus.
- Motion keeps spring easing edits valid and keyframes unchanged when easing segments are double-clicked
- Pending edits, coding handoffs and snapshot exports for a live URL screen no longer carry the frame's internal connection key in the route.
- Removing the final screen no longer crashes the Motion editor.
- Spring easing values retain their precision, and double-clicking an easing segment no longer adds a keyframe

## 2026-10-24

### Added

- Pick screens and layers for the agent with the Select button in the chat composer.

### Improved

- Motion edits now preserve styles targeted to other layers by structural CSS selectors.
- Motion transition controls now line up with their inspector rows
- The agent chat panel swaps its tabs for a chat switcher when narrow and keeps a 320px minimum width.
- The home prompt uses the large composer with dictation, and the agent panel opens on the same default model as the home prompt

### Fixed

- Approving local file writes no longer undoes the edit that asked for them, and the consent dialog stays open until approval finishes.
- Design history restores remain available after collaborators leave
- Local file write consent asks you to sign in before approving access.
- Motion edits catch more script and stylesheet changes that can interfere with animations.
- Motion edits stop when structural CSS selectors could change at runtime, including through dynamic Alpine data and lifecycle directives.
- Motion edits now stop when authored CSS or runtime HTML could override animated styles.
- Motion edits protect animations from conflicting styles while preserving ordinary hover effects
- Motion styles stay selected across timeline layers and valid Path animations remain editable.
- Signing in from the file-write consent dialog now brings you back to the same request, ready to approve.
- Visual Edit links keep their editing access after sign-in without background save errors.

## 2026-10-23

### Improved

- Changes to Position and Scale animations stay in sync with local React and HTML/CSS source.
- Drag a frame on the canvas by its name label to move it.
- HTML Motion edits preserve interactive Alpine visibility state
- Promotional artwork now sizes and checks text for its intended display size.

### Fixed

- PNG and PDF exports preserve frame proportions, responsive layouts, and image sizing.
- Image and PDF exports preserve external stylesheet styles when the stylesheet can be fetched.
- Motion editing works again on designs that load Tailwind and Alpine from the CDN.
- Reopening a design while it is still generating keeps tracking the generation until it finishes.
- Text typed right after placing a text layer on the board is no longer lost when you press Escape quickly.

## 2026-10-22

### Added

- Outside assistants can generate screens and open coding handoffs in Design, with approval before creating shareable code links.
- Export compatible HTML frames for HubSpot email, or ask the agent to adapt existing content into a new email frame while preserving the original.
- HubSpot conversion exports can verify that original link destinations are preserved.
- Preview HubSpot emails with sample recipient names and button destinations without changing saved content.
- Remove auto layout from a frame with the minus button in its Auto layout section, the canvas menu, or Shift+Option+A, and its layers stay where they are.
- Screens have a Rotation field and Rotate 90° button, so a rotated screen can be reset.
- Prototype links can play code-authored screen transitions.

### Improved

- Generation sessions and coding handoffs open the design inline in compatible agent hosts.
- Approval links from a connected agent, such as Claude Code, now open the review inside the app, in its own theme.
- A selected line or arrow shows a handle at each end; drag one to move just that end, with Shift to snap to 45 degrees
- Independent content and mobile layout reviews are available on request for HubSpot emails.
- Right-clicking a layer row opens the full canvas menu, and Tab while renaming moves to the next layer.
- The design agent builds flatter layer trees with whole-pixel values.
- The inspector names each layer's type, hides sections that don't apply, and gives lines Length and Angle.

### Fixed

- Builder sign-in keeps Design export actions available
- Local visual editing returns an app link when no browser handoff is available
- Align works on a single layer inside its frame, and aligning several layers moves only the aligned axis.
- Hug, Fill, and Fixed only appear where they apply, so frames no longer collapse to 0×0 and the inspector shows the mode a layer is actually in.
- Frames using Hug height expand to show their full content on the canvas.
- Moving, resizing, pasting, and typing positions land layers on whole pixels.
- Paste lands inside the selected frame, free on empty canvas, or in another design.
- Screenshot previews use local Chromium when available for faster, more reliable rendering.
- Shapes and text drawn on a card or row nest inside it.
- Undo and redo skip selection changes, so they only step through edits.
- Verification and export requests finish without requiring unnecessary design changes.
- Zoom at 100% shows true size, and Shift+0, Shift+R, and Zoom to selection work.
- Collapsed shader layers no longer interrupt other shaders on the canvas
- Shader fills keep rendering when other screen content cannot be captured
- Shader fills and effects render correctly on canvas elements created or updated in the editor.

### Changed

- A click in a screen selects the top-level layer under the pointer, double-click goes one level deeper, and Cmd+click selects the innermost layer

## 2026-10-21

### Added

- A Getting started checklist at the bottom of the sidebar tracks your first design, brand, sharing, teammates, and templates, and checks steps off as you finish them
- Pulsing Border adds moving color highlights along an element’s outline, with concentrated bright cores, colored falloff, and controls for motion and shape.

### Improved

- The ownership filter beside search is a lighter button with a filter icon.
- Templates now open a read-only preview from the card, and the home library shows more starters, including dashboard, messaging, task board and design studio screens.
- Effect thumbnails now show how shaders treat the Agent-Native mark against a quiet tonal background, making their differences easier to judge.
- Native shader previews use less GPU memory when many mesh effects are visible.
- Pulsing Border uses the standard Linear and Angular gradient picker for its moving border colors, with up to eight editable stops and a separate Background color. Thickness sets the bright edge, Softness feathers it, Bloom adjusts glow brightness, and Glow spread sets the halo radius. Smoke, margins, offsets, and layout settings stay grouped in collapsible sections.

### Fixed

- Native effects now render consistently in the editor, presentation, board overview, and design previews.
- Opening Design no longer shows PNG export errors when no export was requested
- Shader previews recover from temporary GPU and image failures, and PNG exports stay bound to the correct editor document.
- Journey canvases accept partial Analytics samples when replay counts are unknown
- Design generation now counts file renames and type changes as saved output.
- Design reports uncertain generation outcomes clearly and confirms completed file deletions
- Generation offers a retry when a completed run saved no design files

### Removed

- Remove obsolete shader catalogs and GLSL authoring controls in favor of native WebGPU shaders. Existing GLSL designs keep rendering and can be removed or replaced.

## 2026-10-20

### Added

- Folded Mesh adds an animated sculpted fill with editable color, shape, lighting, and noise bands.

### Improved

- Shader previews reuse validated scene data while panning, including public views.
- Phones now see a page that shares or emails the link to a larger screen, instead of an editor that isn't built for small screens.
- Suggested prompts and the quieter Skip prompt action now share one row.

### Fixed

- The Design / Full app toggle on the home page no longer hides behind the Connect AI card.
- Read-only Design views render native shader previews in nested frames.
- Selected screens with shader effects can be exported together as a PNG
- Shader previews stay aligned while you zoom.
- Signed-out sessions no longer watch for private PNG export requests
- Public Design previews no longer show spurious export errors
- Screen image uploads no longer overwrite edits made during the upload.
- Failed Design generations now show an error and retry action instead of appearing complete
- Finished design output stays available when a generation run stops unexpectedly.
- Reopening a design no longer reports completed generation as stopped.
- Comments return to the prior Interact screen and device, stay open when that return is blocked, and fall back to Design if that screen was removed. Layers search toggles closed.
- Public Design viewers no longer see repeated PNG export errors
- Design resizes more high-resolution reference images before adding them to a prompt.
- Review menus no longer trigger canvas gestures, and rewrite previews and proposal controls follow the uniquely resolved target.
- The Design home chat keeps its model picker visible while readiness checks run.

## 2026-10-19

### Added

- Motion shows a layer's animation as read-only CSS or data in the Animations section, and it updates as you edit the timeline.
- Right-click selected layers to add an animation, and the Animations add button now lists every animation style in one menu.

### Improved

- Text stagger has a settings panel with overlap, order, crop and pivot, and an effects list where each effect can be added, hidden, or removed.

### Fixed

- Reply and Edit on a comment, in the sidebar or on a canvas pin, put the cursor in the box, after the text when editing.
- Comment mode no longer selects or hovers the design underneath, and pan and zoom work while commenting.
- Text color adapts when layers move between screens with different backgrounds
- Text keeps readable contrast when moved between screens with different backgrounds.

### Changed

- Apps no longer keep server functions and databases warm by default; set `AGENT_NATIVE_ENABLE_KEEP_WARM=1` to opt in.

### Removed

- Screen overviews no longer show Focus screen buttons on screens or breakpoints.

## 2026-10-18

### Fixed

- Grid children stretch by default after switching a flex container to grid
- Place items edits no longer leave stale alignment that prevents grid children from stretching.
- Editing a resized pasted SVG keeps its original frame and sibling artwork in place.

## 2026-10-17

### Fixed

- Adding a Position animation to a layer whose Position path is curved now shows a message instead of leaving an animation that cannot save.
- Auto-layout preserves responsive and authored alignment, and modifier-click cycles through overlapping layers
- Canvas clicks keep selected layers in context, and new text stays readable on painted surfaces.
- Clicking inside a drilled container selects the layer under the pointer, and modifier-click cycles through overlapping layers.
- Component properties stay read-only while an earlier change is still saving, so an edit can no longer overwrite it.
- Curving a Position path on a layer that already has another Position animation now shows a message and leaves the path unchanged, instead of failing silently.
- Keep selected design layers stable during repeated clicks and match inserted text to the visible canvas surface
- Layer toggle drags pass through open tooltips
- Modifier-click selects the nested layer beneath the pointer.
- Motion timelines remain available for inline screens in localhost-connected designs.
- Motion timelines keep using saved localhost source mappings from older designs without per-screen source types.
- After Alt is pressed during a drag, the pointer must move past the drag threshold before the layer duplicates.
- Reopening the Motion dock right after collapsing it keeps it open, instead of the dock disappearing.
- Text color follows the surface beneath inserted and moved text.
- Text stays legible on styled surfaces, and authored alignment is preserved during auto-layout.

## 2026-10-16

### Added

- Create custom WebGPU shaders from the Shader picker with AI

### Improved

- Design pages use localized visibility badges and a shared ownership filter.
- Animated shader fills render together more efficiently and pause work outside the visible canvas.
- Shader property sliders preview changes while dragging
- Canvas selection, layer controls, text insertion, grouping, and auto-layout behave more predictably.
- The Gap field shows its whole value; the advanced gap button now sits beside the Gap label

### Fixed

- Export selected shader frames and Liquid Glass as transparent PNGs at the chosen scale
- Glass backdrops and animated shaders stay stable on large Design canvases
- Hidden layers no longer interrupt effects on visible layers
- New Glowing Waves, Lens Distortion, and Water shaders preserve their appearance as the canvas zoom changes
- Pasted SVGs keep their position inside freeform frames
- Shader fills stay visible when frames are wrapped or moved into auto layout
- Shader previews remain active when the canvas viewport changes
- A layer copied onto another screen keeps its original style text instead of rewriting its colors and spacing
- A layer moved to another screen keeps the font it inherited when it sets only part of it, such as its weight
- A new text box is named after everything you typed, even when you started typing before it opened for editing
- Selected text keeps its natural width in auto layout, and closing an edited path keeps the pasted SVG in place.
- Design shows guidance when external stylesheets prevent Motion editing.
- Dragging a layer out of its frame no longer snaps it to the old frame's guides
- Escape clears newly drawn layers, redo restores the right selection, and pasted SVG shapes keep their names.
- Fixed SVG export timeouts so a delayed preview reports an export error instead of appearing missing
- Handle unresolved external stylesheets as unsupported motion sources without surfacing a failed action.
- Moving a layer to another screen no longer deletes it when a reload or dropped connection interrupts the save.
- Undo and redo restore the correct selection after creating or duplicating a layer.
- Option-dragging a layer to empty board space near other layers now drops the copy where you release it, instead of thousands of pixels away.
- Picking a Screen right after zooming to fit no longer zooms the canvas back in
- Pressing Escape right after switching a fill to Gradient keeps the color picker closed instead of reopening it
- Resizing a screen from its left or right edge keeps its saved height
- Size and min/max fields in the inspector show their whole value instead of cutting off the last character
- SVG exports wait for external previews to load.
- The component panel no longer shows an error when you redo a duplicated component before its save lands.
- Undo and redo restore the layer selection associated with each recorded edit.
- Shift-drag keeps selected screens, screen nudges stay with the canvas selection, and Code refreshes when reopened.

## 2026-10-15

### Added

- Nebula and Glowing Waves join the editable WebGPU fill library.
- The Design shader picker now includes a broader library of original WebGPU textures, patterns, and effects with editable controls.
- Liquid Glass refracts the backdrop through rounded layers and SVG logos with shared effect controls
- Drawing a frame around layers with the Frame tool now wraps the layers it fully encloses, without moving them.
- External Design agents can delete screens when you ask them.

### Improved

- Liquid Metal reflects moving studio light across a continuous silver surface
- Liquid Metal gains smooth reflective cells, broad white reflections, and crisp chromatic ribbons.
- Liquid Metal has independent Tint and Fill controls, with solid colors and spatial gradients edited through the shared color picker.
- Animation controls align with the inspector edge
- Animation recipes preserve their full duration at the timeline endpoint
- Animation style browser now aligns beside the inspector.
- Adding an animation style or recipe now appends tracks even when those properties already have motion
- Motion can import and edit authored CSS animations that change multiple properties together.
- Motion lets you edit repeated animation tracks independently while keeping changes in source.
- Motion style popovers align with the inspector and the gallery opens ready for keyboard search

### Fixed

- Liquid Metal flows and deforms in place instead of sliding a fixed pattern across the layer.
- Liquid Metal flows through curved chrome bands with tight multicolor rims
- Liquid Metal reflections wrap around SVG shapes.
- Native shader fills follow SVG artwork, including transparent gaps and layered paints.
- Pasted SVG artwork no longer hides native shader fills and effects.
- SVG artwork stays sharp when zooming in on the canvas
- A layer dropped on the empty part of a box that already has content stays where you release it
- A localhost screen hides "Preparing the live editor…" as soon as its editor is ready instead of waiting for its slowest image.
- A screen that links one of the design's CSS files with a stylesheet link now shows those styles on the canvas.
- Align the Motion style gallery with its inspector
- An animation you add to a property that already has a Motion style no longer gets replaced by that style when the design is saved and reopened
- Board objects placed over a screen now paint on top of it instead of hiding behind it.
- Text you type right after creating a text box is now saved in the order you typed it, even if you press Escape or click away straight away.
- Cancelling a drag with Escape keeps the dragged layer selected instead of selecting the layer under the pointer.
- Clicking another Screen's name just below a selected Screen now picks that Screen instead of grabbing the selected Screen's resize edge.
- Dragged layers use the final pointer release position even when it differs from the last move event, and keep that position after saving and reloading.
- Dropping a layer into another layer on the same screen keeps its authored styles, such as hex colors, instead of rewriting every declaration.
- Edits made at a breakpoint now show in that breakpoint's frame only, and This breakpoint only edits stay inside that breakpoint's width range.
- In a design with localhost screens, its static screens are inspected as Static instead of URL.
- Motion duration edits stay stable when the timeline updates
- Motion now refuses HTML edits with unresolved external stylesheets and checks text line spans against the runtime limit
- Motion saves no longer conflict when the editor already holds the latest source.
- Nudging a screen quickly with the arrow keys no longer snaps it back a step or drops a nudge while the previous move is still saving.
- Opening a Visual Edit link from the Design page reuses the project's registered local bridge instead of failing.
- Option-dragging a layer out of an auto-layout row no longer squeezes the row while you hold the copy
- Pressing Escape just before releasing an Option-drag from an auto-layout row discards the copy
- Redo after undoing a drawn shape selects that shape again, and an interaction state with nothing authored shows the element's own values instead of the last edited state's
- Repeated pastes preserve relative layer offsets in right-to-left layouts and across Screens.
- Route search waits until you start typing before showing an empty state.
- SVG exports report when another export is already running
- Text animation edits keep long stagger timings aligned with the timeline
- Text stagger previews finish in sync with the motion timeline.
- Text layers retain their individual widths when wrapped in auto layout.
- Text you type into a new text box and then click away from right away is no longer deleted
- The animation gallery lists only available actions.
- The inspector shows the rendered width and height of a layer selected in a live URL screen instead of 0.
- Undo and Redo now work while a Group Fill, Selection colors or background color picker is open, and changing a Group Fill's opacity keeps text layers plain.
- Empty inspector section titles stay compact
- Fixed local screen, account, and storage setup when route or connection data is unavailable.

## 2026-10-14

### Added

- Add Liquid Metal, Fluted Glass, Image Dithering, and Waves to the shader library
- Apply curated WebGPU fills and effects to Design layers and export their rendered frames as PNGs
- Native fills can stack multiple shader layers while keeping CSS fills in their own ordered group.

### Improved

- Choose each native shader once and customize its parameters.
- Liquid Metal adds flowing contours, sharper reflections, and adjustable color separation with percentage and angle controls.
- Mesh Gradient now blends four deliberate color points into a smoother animated field.
- Native shader choices now show visual previews and use the same color controls as other fills.
- Shader controls use familiar units and reliable numeric editing, Liquid Metal has smoother reflections, and duplicating layers preserves their shader stacks
- Text layers show one Text option for adding staggered motion.
- Design Motion keeps supported React and HTML motion edits in sync with their source code.
- Motion can import supported inline CSS keyframes and round-trip them through the timeline editor.
- Motion timeline duration fields support keyboard stepping
- Text motion presets now include editable direction, grouping, order, overlap, and space handling.
- Show Figma fidelity warnings in Home URL imports

### Fixed

- Static content extending beyond the viewport no longer prevents shader effects from rendering.
- A failed live snapshot of a URL screen now names the page that failed instead of showing the bridge's raw JSON.
- A layer dragged away and back to where it started no longer rewrites its style
- A save rejected as out of date is no longer sent again after you reload the editor.
- A screen no longer grows while a layer is dragged below it
- Add auto layout keeps each wrapped layer at its own width, keeps a centred section full width when used on a screen, and on a layer that already has auto layout it wraps it in a new frame
- Adding an image or video hosted on this machine no longer turns an inline screen into a localhost preview.
- Adding an Inside stroke keeps the layer's size, and Shift+X turns a fill into a visible 1px stroke.
- After Option-dragging a layer to another screen, only the copy shows as selected
- Alt-resizing a layer from an edge now moves both opposite edges with the pointer
- Clicking a Screen's label no longer changes the zoom, Cmd+D pans to a copy that lands out of view, and copies of Home are named Home copy.
- Comment pins land where you click instead of at the edge of the layer
- Continuing a pasted or imported SVG with the Pen tool keeps it in place instead of moving it away
- Copying or moving a layer to another screen keeps its own fill and styles instead of rewriting them
- Dragging a layer straight after editing text moves it instead of cancelling the drag
- Dragging an anchor in vector edit mode moves the anchor instead of grabbing a nearby handle
- Dragging down the Layers panel's eye column hides each row it crosses without reordering them
- Go to main component in the inspector selects the main instance, not just its Layers row
- Grid drops land in the cell the preview shows, a grid item with its own cell moves to the cell past the drop line, and items they displace stay inside the grid
- Holding Control on a Mac before dragging a layer no longer opens the context menu
- Inspect code shows a layer's authored markup instead of the editor's internal text wrapper.
- K-scaling no longer writes invisible border and outline widths, keeps fractional borders exact, and scales auto-sized text without fixing its size.
- Layers dropped on a positioned frame inside an auto-layout screen land in that frame at the release point
- Layers moved into an auto-layout frame keep their fixed size instead of being squeezed or sized along the wrong axis, and fixed-size neighbours no longer shrink when a move or a Fixed size overfills the frame
- Layers pasted into a frame keep their size and draw above the frame's other layers, and pasted SVG shapes keep readable names
- Leaving Interact returns the canvas to where you left it instead of jumping under the Layers panel
- Legacy text animations keep their timing and remain editable after cloning
- Multi-selection inspector shows shared values instead of false Mixed, and Gap, Min width and Hug fields show their full values
- New text over a light shape gets a readable colour instead of following the page behind it
- On an empty board the zoom readout matches the drawing scale, so shapes save at the size you drag
- On phone-width screens the canvas toolbar no longer covers an open side panel
- Option-dragging a layer onto an empty screen drops the copy where you release it
- Option-dragging a positioned layer into an auto-layout row adds it to the row's flow
- PNG and PDF exports of auto-height screens keep the screen's frame size instead of squashing taller content into it.
- Pressing Enter after extending a path in vector edit mode exits to the Move tool
- Removing a fill, recoloring SVG paths, and grouping layers placed at 0 no longer leave stale styles or a zero-height group.
- Renaming a layer no longer scrolls the Layers panel sideways
- Swapping a component instance keeps it where it stood
- Switches and checkboxes inside a tooltip, such as Share's Live collaboration toggle, show their on and off colors again.
- Text animations keep defaults consistent, show grouping-specific controls, and explain when preset settings conflict.
- Text motion clears Ignore spaces when the selected grouping hides that option.
- Text motion edits now preserve saved stagger timing and outgoing rotation direction.
- The Layers panel keeps previewing a drop after the pointer leaves the screen and comes back
- Undoing a drag no longer leaves an extra undo step for the selection the drag started with.
- Restoring a version puts Screens back in their original order, and selecting several Screens no longer tints the Screens between them.
- Chats no longer stop with "result is unknown" after a rejected edit; the agent corrects the call and continues.
- Deselecting a layer keeps Motion open and restores the canvas inspector.
- Image fills show their picture in the Fill inspector instead of a broken swatch.
- Motion reports unsupported animation syntax without interrupting Design editing
- Motion saves now move imported inline HTML animations into managed source
- Motion source editing now refuses targets with dynamic styles, Alpine transitions, or inline CSS motion declarations that cannot be synchronized safely
- Screen undo keeps the original order, deselected Screens clear from Layers, and clipboard pastes preserve placement across responsive previews.
- Selection stays precise in deeply nested layers, and pasted content keeps its size, styling, and editing history
- Text animations preserve whitespace layout, punctuation, legacy timing, and outgoing easing
- Text animation edits preserve collapsed whitespace and reset ordering when grouping changes

## 2026-10-13

### Added

- Right-clicking a layer now has a Send to menu that opens Claude, Claude Code or Codex with your design's agent prompt, or copies that prompt.

### Improved

- The Tokens panel import menu now imports DTCG token files, CSS or Tailwind files, the clipboard, or tokens generated from the design, and DTCG tokens keep their type.
- The Tokens panel + menu now creates a token of a chosen kind (color, font size, opacity, and more) as an inline draft row in its group.
- Fill and effect rows keep the reorder handle outside the field, so OKLCH values show in full.
- HTML token imports now skip prose and preserve CSS declaration precedence.
- Left panels keep one width, Tokens search and rows match Layers, the org menu matches other apps, and the import picker names Figma and HTML files.
- Share panel uses the compact underline-tab design shared across apps.

### Fixed

- Dropping a layer in the empty end of an auto-layout row of buttons keeps it in the row as the last item
- Layers dropped onto another screen, or beside an auto-layout frame they don't fit, land where they are released instead of the screen's top-left corner
- Moving a layer in the Layers panel, including from the board into a screen, keeps it where it sits on the canvas
- Home prompt suggestions stay hidden until AI is connected
- Undo reliably restores screen positions after repeated keyboard nudges
- Comment pins no longer show in Interact mode or paint over the editor panels.
- Design token imports now accept trailing commas after quoted values
- Design token imports now handle size-limited files, attribute-selector CSS, and SCSS interpolation.
- Design token imports preserve multiline CSS values, skip unsafe sources, and report omitted files accurately.
- Design token imports recognize common labels, reject remote-loading values, continue when a selected file cannot be read, and report files omitted by import limits accurately.
- Design token imports report skipped files and reject invalid values.
- Dragging a layer on the canvas now moves it by the full distance from where you pressed, so it stays under the cursor instead of landing a few pixels short.
- Improve design token imports to preserve HTML screens, validate CSS substitutions, and report unreadable files accurately.
- Pasted design token imports can include prose headings
- Pasting a copied layer or screen after panning away now lands in the current view.
- Preserve quoted font stacks and reject malformed math expressions in imported tokens.
- Responsive preview labels stay within their frames at low zoom
- Selecting a plain frame no longer shows margin handles around it.
- Tailwind config imports no longer report object and array headers as rejected tokens
- Token imports continue with eligible files when selected files exceed import limits.
- Token imports find stylesheet tokens even when a design has many small notes
- Token imports now explain unreadable files and inputs skipped by limits
- Valid multiline CSS declarations are preserved in token imports
- Disable Design exports until a screen exists

## 2026-10-12

### Added

- Add code-backed Motion controls for Text Stagger and SVG path trim across React and linked HTML.
- SVG paths can be animated with native Path trim controls

### Improved

- Large .fig imports now let you pick Figma pages, show size and frame limits up front, and skip frames too complex to import instead of failing the whole file.
- Empty-canvas right-click menu now leads with Explore with Agent and Copy link
- Feedback and comment controls stay readable in compact layouts, and long import frame names remain visible.
- Layers panel right-click menu is simpler: Copy, Copy link to the layer, Rename, Hide, Lock, plus Arrange and Transform submenus
- New Motion timelines start at 2 seconds by default.
- Right-clicking a layer now shows a simpler menu with Edit with Agent presets (Inspiration, Polish, Debug, Generate states, Make responsive), Copy link, and Arrange/Transform submenus
- Right-clicking several layers now shows a multi-layer menu with Group selection and Boolean operations

### Fixed

- Design shows generic prompt suggestions when personalized suggestions do not load
- Exports stay unavailable until initial generation creates a canvas frame
- Figma file links are rejected when entered as access tokens.
- Go to main component now selects the main component
- Paste here in the right-click menu now places pasted layers where you clicked on the overview canvas.
- The comment toolbar opens the mention picker
- The @ mention picker stays open while choosing a person
- Undo and redo retry brief save conflicts so rapid screen changes keep working.
- Cached templates remain available during temporary refresh errors, with an option to retry.

## 2026-10-11

### Improved

- Design animations can be edited in a source-backed timeline and previewed in the Motion dock.
- The Design agent has a dedicated icon in the editor rail and prompt starter.
- The editor's left rail tab is now called Layers, and the designs dashboard is now called Home.

### Fixed

- Motion controls are read-only for React components with conditional or multiple JSX returns.
- Accept authenticated private storyboard uploads from Analytics.
- Analytics can securely add replay screenshots to a Design storyboard
- Analytics replay screenshots can use the active workspace upload connection while keeping the storyboard private.
- Check private screenshot storage before creating a storyboard
- Design history no longer saves a stale version when the design changes during a large snapshot upload.
- Design history now includes saved files before collaboration starts.
- Design keeps browser zoom keys out of inspector inputs, restores Control+Shift+? on Mac, and keeps cut from deleting content edited while the clipboard write is pending.
- Design now preserves source consistency when checkpointing edits and deleting files during collaboration.
- Saved templates appear when you return to the template library.
- Scrubbing after a numeric edit keeps the latest committed value when the gesture is canceled.
- The Home composer waits for your organization to load before accepting a new design prompt.
- Replay screenshots can be handed off to Design boards.

  Agent reads of Design boards require authentication, including WebMCP reads. Anonymous WebMCP no longer offers `get-design`; public shared-design links and HTTP reads remain available under their existing access checks.

## 2026-10-10

### Improved

- The fill picker's color swatches now include the Tailwind colors used inside the selected layer.
- Canvas navigation does less work on large boards.
- ChatGPT and other MCP widgets open the standard minimal-UI editor, with the title and share bar, the bottom tool bar, and the inspector as a right panel at every width.
- Images are optimized automatically before prompt upload.
- In the minimal layout, the zoom picker and Share button sit on one row when nothing else leads the top-right bar.
- Large boards stay responsive while panning.
- The Design editor gives the chat composer more room and keeps follow-up suggestions beside it.

### Fixed

- Design layer snapshots no longer include temporary editor elements.
- Position controls keep accurate coordinates when a canvas preview refreshes.
- Board Position values stay consistent when selecting and editing layers
- Design preserves small reference images when you attach larger documents
- Home suggestions keep their slot stable through profile errors and generation.
- Home suggestions stay stable and reflect your role
- Design suggestions stay in place while loading and match your selected role.
- Larger image references stay attached when starting a design
- Pan and zoom stay in sync while navigating large boards

## 2026-10-09

### Added

- Journey canvases can show explicit recording gaps between observed examples.
- Journey boards can show verified same-recording continuations without implying cohort movement.

### Improved

- Reorganized the editor's app menu into File, Edit, View, and Preferences submenus, with a theme picker and Save local copy.
- Design keeps hidden Code source reads quiet and speeds layer identity work.
- Design keeps Layers rows and rename focus stable as layers are inserted.
- Share button now has an export chevron menu with downloads, agent prompt, and publish
- Undo on large screens responds faster, and saving an edit uploads only the change instead of the whole screen.
- Journey storyboards keep full branch names and percentages readable and explain grouped paths.
- Journey storyboards support up to 2,000 steps.
- Large Design storyboards stay responsive during pan and zoom
- Design widgets show the project title and sharing controls in the editor header.
- Design widgets now include an editable title, sharing, mode selection, and zoom controls.
- Left rail is now a 56px File, Agents and Tokens rail with labels, tooltips, an account avatar, a collapse button, and one shared panel header
- Journey storyboards support up to 2,000 steps
- Design widgets now support scoped edits and screen creation directly on the all-screens canvas.
- Journey canvases place app cohorts side by side, lead with onboarding paths, and keep replay details expandable
- Onboarding trees keep setup choices together while showing deeper paths clearly.
- Template previews are now included in session recordings

### Fixed

- Canvas selection follows the depth of the selected layers.
- Delete includes Screens added by a Shift-marquee to an existing selection.
- Design keeps canvas gestures and shortcuts working during editor interactions.
- Design protects Cut and undo history, and improves text and shadow handling for imports.
- Dragging a heading by a styled word now moves the whole text, and short drags inside a stack of text reorder within that stack
- Nudging a screen with the arrow keys no longer briefly snaps it back to its old position
- Selecting an element on a large screen no longer freezes the editor, and the agent now always sees what you selected
- Selecting an element that is hidden at a breakpoint no longer draws a stray box in that frame's corner
- The editor no longer says changes will save when reconnected when a save failed for another reason.
- The layers panel lists auto-layout children in the same order they appear on the canvas, and dragging rows reorders them the way the panel shows
- Canvas selection keeps keyboard shortcuts active after clicking editor tabs
- Design creates a mobile leaderboard on the fixed 320 × 50 ad canvas.
- Fix private replay screenshot previews across Design canvases and previews
- Local previews keep their source page during startup so PNG and PDF exports retain their content.
- SVG paste honors the selected frame, shared vector colors update consistently, and measurements follow layout changes.
- Ads and social posts keep their exact size with no extra mobile frame, and app screens that mention ads or leaderboards stay responsive.
- Design in ChatGPT keeps the new screen centered and fully in view as images load and the pane is resized, until you pan or zoom
- Design in ChatGPT opens on the whole canvas with every screen framed, and edits such as screen width now save instead of reverting
- Design keeps fixed-format artwork at the requested size and sends uploaded images to the agent.
- Design widgets keep the Interact controls below the editor header.
- Duplicated screens in ChatGPT widgets keep their safe layout settings.
- Component property edits now persist for unlinked components
- Design keeps quick-start suggestions available when model settings are temporarily unreadable.
- Design widget edits check the file version before saving, protecting newer changes from stale updates.
- Design widget edits continue after reopening a chat.
- Design widgets report a conflict when a stale edit cannot be saved.
- Large reference images stay visible to the agent when several are attached together.
- Switching a screen from a live URL to saved content no longer reports a conflict.

## 2026-10-08

### Added

- The toolbar's Agent menu runs Inspiration, Debug or Polish on your selection through the agent chat.
- Agents can draw an onboarding-journey storyboard on a Design canvas in one call, with real session screenshots, arrows and drop-off labels.

### Improved

- Annotate mode and the Draw tool are now an opt-in Lab; turn on Annotate in Settings > Labs to use them.
- Interact mode's top bar now has a device picker, a Light / Dark / System preview theme, back and forward through the screens you visit, a route dropdown and reload.
- The color picker has one mode select (Hex, RGB, HSL, HSB, Display P3, OKLCH) and can write colors outside sRGB; PNG and PDF exports use their sRGB fallback.
- The color picker is now 272px wide with a larger saturation square, a New color swatch, a mode select and a copy button, and Tokens panel colors open in it.
- The color picker's gradient, image and shader panes now sit under the paint row, and a stop's or shader color's swatch opens a second picker beside the panel.
- The color picker's paint row is now Solid, Gradient, Image and Shader on the left and a Blend menu and a Contrast check on the right; for text it shows the contrast ratio against what is behind it and can fix the color for AA or AAA.
- The color picker shows a Previous swatch you can click to restore the opening color, and a Libraries tab that binds a fill to one of the design's color tokens.
- The floating toolbar is rebuilt as Move, Frame, Shapes, Text, Pen, Comment and Agent, with a menu where a group has more than one tool; Shapes holds Image/video, each group's button shows the tool you used last, and Interact keeps just Move and Agent.
- The inspector opens straight on the selection with every section on one grid, and a URL screen's route, Reload and Open in browser move to the top bar.
- The inspector's Comments, Tweaks and Code tabs and the Design tweaks lab are gone; designs with saved tweaks still apply them.
- The inspector's Fill field now reads each fill in its own notation: hex, Display P3, OKLCH, a token's name, or the paint's name.
- A progress toast now stays on screen while a .fig file is analyzed, converted, and saved, even if you switch panels
- Import prompts call out content that could not be carried over, and SVG export prompts explain which parts become static.
- Improved onboarding journey storyboards with localized captions, exact replay timing, and resumable private screenshot imports.
- Journey storyboards support up to 1,000 steps
- Long journey step titles are available on hover
- Signup and login sessions are available in Analytics with all form inputs masked.
- Storyboards can show separately observed steps without cohort counts, display reviewed output captions, switch between screenshot examples in place, and stage native PNG frames in resumable Design-owned private storage without copying blobs again.
- Zoom menu view options (pixel grid, snap to pixel grid, rulers, multiplayer cursors, comments) are now saved to your account.
- The overview canvas keeps screen selections centered without switching modes, and its compact style panel overlays the canvas.
- Click a design's name in the editor to open a file menu with Rename, Duplicate, Version history, Save as template, Import, Export, and Delete.

### Fixed

- Custom-key setup opens model settings after onboarding.
- Design now saves component property edits and screen source changes reliably, duplicates the latest unsaved Screen content, keeps inactive localhost previews connected for editing, routes cross-screen drops using the source Screen's geometry at drag start, keeps restored Screen geometry in sync after Undo, and lets users remove the final Screen.
- Arabic journey storyboard cards now use right-to-left direction
- Design keeps prompts beside AI setup, shows one provider retry hint, and blocks generation until a provider is connected.
- Design now honors ad and social canvas sizes and uses uploaded reference images in generated artwork.
- Design now recovers saved storyboard updates after a lost response and shows the correct generation-completion time.
- Design preserves requested canvas sizes and reads large uploaded reference images.
- Design uses uploaded image references and preserves requested artwork dimensions without extra mobile frames
- Journey canvases keep staged screenshot provenance accurate by requiring the actual replay seek offset.
- Journey screenshots upload without holding the Design editor lock
- Uploaded documents remain readable when longer chat tasks continue in the background.
- Onboarding storyboards show replay context and clearly mark where no later step was observed.
- Design now reports pending screenshot cleanup and uncertain storyboard rollback after export failures.
- Failed screenshot exports report when temporary image cleanup is still pending.

### Changed

- Replay screenshots use the encrypted upload fallback only when you enable it for the action.

## 2026-10-07

### Added

- Missing images from a Figma paste can be filled by uploading an image or SVG straight from the notice
- Design storyboards can receive private, timestamped screenshots from Analytics session replays.

### Improved

- Figma .fig files up to 2 GB now import in the browser, including images and hundreds of frames
- A new top bar across the editor holds the Interact / Design switch, zoom, presence, Share and Review changes.
- Designs in a chat side pane now fill the pane down to its bottom edge, with a short screen reflowing to the pane's height
- Designs opened in a chat side pane now fill the whole pane, with your first screen scaled to the pane width from the top edge.
- Designs opened in a read-only chat widget no longer show controls for edits or comments that cannot be saved.
- Layers panel rows are now 32px tall with a 24px indent per level, and the left panel opens at 240px and resizes between 232px and 416px in 8px steps.
- A collaborator's edits refresh only the design data they change, so the editor does far fewer background requests while others work.
- Keyboard shortcuts now open in a dialog with search and a category list, replacing the bottom drawer.

### Fixed

- Delete follows your canvas selection, including child layers from Shift-marquee and reselected Screens
- Design storyboard screenshots now load from Analytics' encrypted upload storage when no dedicated private storage provider is configured.
- Grouped fills preserve color opacity, and board-level drops land where you release them
- New selections stay active when a Screen deletion fails
- Viewers no longer see an active Add screen button.
- Fixed Position controls for fixed elements after scrolling the canvas.
- Fixed Position readouts inside transformed containers and kept selected vector layers aligned to their shape bounds
- Waitlist signups work from the Make Real and Design Systems flows.
- Design keeps frame-relative positions and selections stable when moving or pasting layers.
- Position values stay aligned with selected layers in layouts with body margins.

## 2026-10-06

### Added

- Design Systems now offers a waitlist for early access to its workflows.

### Improved

- Design systems now show a coming-soon waitlist while existing systems remain visible.

### Fixed

- Deleting selected screens now targets the canvas selection even if a layer was previously selected.
- Reopening a ChatGPT Design widget restores the full editor for its saved design.
- Fixed attached images missing from visual analysis.
- Reference screenshots guide every design generation path.
- Sign-in pages show the ocean wave without a fallback flash and keep it clear of the marketing copy.
- The Recent tab stays visible while designs load and opens immediately when designs were present last time.
- Dragging a selected nested frame now moves the frame and saves its new position

## 2026-10-05

### Improved

- Builder setup starts from the in-app account choice, with one-click activation for new accounts.

### Fixed

- Design keeps exact-size screens at their requested dimensions without adding mobile views
- Agent links copied from a design are shorter, so Claude can fetch them without hitting its URL length limit.
- Dropping a layer after crossing a nested frame places it in front of that frame.
- Fixed layer placement after dragging across nested frames
- Sending a prompt checks that AI is still connected.
- Sign-in and signup pages now share the animated Agent-Native wave.
- Design frame labels apply truncation as soon as resizing ends.
- The Recent tab shows loading placeholders until your designs are ready.

## 2026-10-03

### Fixed

- Alt-drag can increase an oversized corner radius even when CSS did not normalize the radius map.
- Corner-radius handles resize oversized radii without jumping
- Cross-screen drops skip flex targets whose axis or item placement cannot be modeled.
- Layers dropped into visible canvas space beyond a Screen now stay on the board.
- Reopening a Visual Edit connection keeps screens in its saved project
- Visible Screen overflow no longer routes drops to the canvas

## 2026-10-02

### Improved

- Builder.io setup now routes account activation through the one-click flow.

### Fixed

- Cross-screen auto-layout drops avoid guessing when direction comes from stylesheet rules
- Cross-Screen grid drops preserve the selected cell and the layer's track span
- Design drops now keep the chosen grid cell and follow reverse flex order when falling back to a fitting container
- Editing a design source file now refreshes collaborators with that design open.
- Grid drops avoid cells occupied by generated content
- Grid drops avoid mis-targeting cells in scrolled grids
- Layers that exceed a frame's width or height now fall back to the nearest container that fits
- Oversized drops target the nearest container that can fit the dragged layer.
- Oversized layers can now drop into a fitting ancestor when a nested frame is too small
- Reverse auto-layout drops keep their visual and layer order aligned.
- Drag-and-drop placement follows item size, spacing, and visible order in reversed layouts.
- Cross-screen drag targets no longer jump when an earlier screen sends a late move.
- Cross-screen drags continue when focus moves between screens

## 2026-10-01

### Improved

- Collaborators on the same screen now appear in the avatar bar in overview.
- The Design home opens on Recent when designs are available, hides the empty Recent tab, and distinguishes designs you own from those shared with you.

### Fixed

- Edits from collaborators now show up in an open design without a refresh, including frame moves and added or deleted screens.
- PNG and PDF exports now preserve fonts, images, effects, and page framing in imported screens.
- Two people editing different parts of the same screen no longer lose edits, and one person's undo no longer reverts the other's changes.
- Viewers on a shared design now see an editor's changes within a few seconds instead of minutes.
- A prompt you send before connecting AI is sent automatically once you connect.
- Cross-Screen drags now apply modifier keys reliably when the source screen loses focus.
- Cross-screen drops now respect modifier keys at release.
- Home prompt suggestions no longer fail when the model's answer runs long.
- Live visual edits stay in sync when your app hot reloads
- New prompts no longer add the default design system automatically
- Selecting a layer keeps its indentation and icon visible in the layer tree
- The home page no longer fails when AI suggestions are unavailable.
- Visual edits leave the pending canvas after your coding agent applies and acknowledges them.
- Cmd/Ctrl+K opens the command menu again while the prompt box is focused
- Dragging absolute layers out of a nested frame preserves their selected stacking order in the receiving frame.
- The home screen shows one toolbar and a compact credit notice above Feedback only when the quota is exhausted.
- Design shows one search and import toolbar, with a compact credit notice above feedback only at the limit.

## 2026-09-30

### Added

- Connect ChatGPT to create and refine interactive prototypes in Design.

### Improved

- Large designs stay responsive: zooming, selecting layers, typing, and changing text or fill colors no longer freeze the canvas
- Add references through compact dropdown menus and find designs with the centered home search.
- Visual edit handoffs copy complete source instructions by default, and editors can update screen URLs.
- Design remembers your home library tab, so returning users can open straight to Recent.
- Reloaded app changes stay available to your coding agent until they are acknowledged.

### Fixed

- Visual edit over MCP now gives your agent the bridge start command with the right token, so local screens connect instead of failing with a 401.
- Applied visual edits clear from the canvas after your agent acknowledges them
- Design shows pending local file write requests in the editor
- Holding Space while dragging a layer keeps it in its current auto-layout parent.
- Local file write approvals stay available when an editor handoff needs a retry
- Outline-only vector polygons no longer show corner-radius handles
- Releasing Space before a drop resumes normal layer reparenting
- Signed-in Design editors see pending local file write approvals.
- The editor reliably surfaces local file-write consent requests.
- Design preserves positions explicitly requested for localhost screens.
- Fix selected-screen PNG and PDF exports for external previews.
- New localhost screens avoid overlapping existing screens
- PDF and SVG exports use the selected screen sizes and skip unavailable live frames.
- PDF exports use the current localhost page after its route changes
- PDF exports work with multiple selected screens and SVG exports stay on the chosen screen.
- Selected screens duplicate with copy and paste.
- Live preview export failures no longer show misleading screen or desktop-only guidance.
- Copied visual edit prompts include the edits and explain how to apply them without Design MCP.
- Design previews wait for the editor connection before becoming ready.
- New local screens open beside existing canvas content.
- Returning from Interact keeps the active screen selected
- Live editing recovers clearly when a local bridge stops responding, and visual changes stay pending until handoff is confirmed
- Live previews accept localhost and 127.0.0.1 for the same connected app.

## 2026-09-29

### Added

- Screens can use shader fills and shader effects, and their settings are saved

### Improved

- Corner-radius handles only appear on shapes with a visible fill or stroke.
- Design marquee selections stay responsive as you add more elements.
- Local editing setup now points to Chrome's Allow prompt and includes a settings fallback.
- The local editing guide now shows the local network Allow prompt and its Site settings fallback.
- The browser permission guide points to Allow and the Connection is secure step.
- The Chrome fallback guide shows the Local network Allow option.

### Fixed

- Chat prompts clear immediately while the assistant thinks.
- Chat stays ready for your next draft while a message is being sent.
- Avoid signed-out source-write errors during visual editing
- Blur and shadow values typed in Effects now save when you press Enter or close the popover with Escape
- Drop shadows on screens that contain scripts or shaders now show on the screen
- Dropdowns and tooltips inside the fill picker, like shader presets, now show on top instead of behind it
- Gradient fill opacity values like 100% are no longer cut off
- Clear the local live-preview edit state after its connected frames reload while keeping the MCP handoff available until the coding agent acknowledges it.
- Corner-radius handles follow the pointer and match visible paint on supported shapes, including stroked polygons but excluding unsupported single-stroke vector paths.
- Switching a gradient layer to Image no longer erases it before an image is chosen
- Text editing keeps native pointer selection reliable on the canvas.
- Corner-radius handles follow the pointer and match visible paint on supported shapes.
- Corner-radius handles stay in sync with visible shape paint.
- The home composer stays put as the app opens.
- Design warnings wait for the current preview to finish loading
- Live editing now offers a retry when the local bridge does not respond.
- Mixed padding and margin values across selected layers now open separate side controls
- Sent chat prompts clear immediately, while reply progress appears in the conversation.
- The source-location warning no longer appears while an app preview is loading.
- Source location warnings wait until app previews finish loading
- Clearing a prompt removes its final character
- Design tweak controls stay intact when an edit contains invalid definitions
- Live previews no longer stay stuck when the running app reloads.
- Live previews stay ready when a delayed connection check completes.
- Local visual edits use the copy prompt handoff for signed-in editors too.
- Duplicated screens keep the same spacing as other screens on the board.

### Removed

- Noise, Pattern, and Video fills are hidden until they can render, since choosing them did nothing or erased the fill

## 2026-09-28

### Improved

- Full app building and design review tools can now be chosen in Labs.
- Connected tools appear in the AgentKit Add menu only when they’re ready to use.
- Design context sources are available from the same Add menu using either + or @.
- The + and @ context launcher is searchable, grouped, and aligned above the prompt, with shared file and agent discovery.
- The app canvas now meets the right chat sidebar without a dark seam or rounded corner.
- Center the home search field and keep prompt submission responsive while AI readiness is checked.
- Corner radius handles stay with the drag and appear only on supported shapes
- Corner radius is disabled for plain text layers and stays available when text has a fill, border, shadow, or background blur
- Layer rows select from anywhere, with consistent blue highlights and tighter nesting
- Local screen setup is clearer, failed connections stop showing a loading state, and signed-out sharing stays compact.
- Settings now opens in the new layout, with Account, Connections, Agent, Organization, and app sections.
- Design settings pages now share a consistent width and layout, while What's new displays date-grouped updates in batches of ten.
- The Appearance panel now shows a Blend mode row with the active mode and a remove button whenever a layer uses a blend mode
- Starter prompts now sit below the chat composer
- The design list search and import controls stay legible on narrow screens.

### Fixed

- Signed-in editor chats keep selected references and integrations available for conversational follow-ups, separately from initial home suggestions.
- Find existing designs in a searchable thumbnail gallery and add them as prompt references from the + and @ menus.
- Chat suggestions stay hidden and prompt controls remain disabled until AI is connected and ready to use.
- Sidebar and full-page chats share reference and integration choices, preserving each conversation's selections when switching views.
- The context menu lists available integrations in a submenu with a clear connection setup link
- Corner-radius handles appear as soon as a shape is selected under the pointer.
- Design editor prompts stay visible while the composer loads
- Existing designs open to Recent, and the home prompt stays interactive while AI readiness is checked.
- PNG, JPG, WebP, and PDF exports and the export preview now keep layers flipped or rotated with the scale, rotate, and translate properties
- Selecting a layer now keeps its name visible in the Layers panel.
- Shader previews now appear on the selected screen in Design overview
- The home Figma import control no longer clips its label
- The Layers panel has a cleaner divider, and responsive preview controls share one continuous toolbar border.
- Canvas navigation and undo keep working when connected apps focus controls automatically
- The model picker shows available models when AI is configured.
- Template menus stay available when you hover over a card.

## 2026-09-27

### Improved

- Chrome local editing guidance uses sharper permission screenshots and a neutral backdrop
- Local access setup shows Chrome permission screenshots and confirms before closing
- The Connect AI setup card now has even spacing above and below the composer.
- Chrome local access guidance clarifies how to approve live editing

### Fixed

- Auto-focused app fields no longer interrupt canvas shortcuts while editing live screens
- Fix deeply nested drag-and-drop placement on Design canvases
- Personalized home suggestions work when responses include extra text
- Canvas shortcuts keep working when a connected app focuses an input.
- Drops into plain frames now stack above existing content, while auto-layout keeps the chosen insertion position.
- Layers dragged out of a frame now stay above the frame.
- Live previews keep canvas shortcuts available after autofocus
- PNG exports can be previewed inline while retaining a durable download URL.

## 2026-09-26

### Added

- Eleven new hand-designed templates across every format — story, keynote title, developer and consumer landing pages, Bauhaus poster, luxury ad, editorial one-pager, video thumbnail, diner menu, and more — with the original starters kept below them.

### Improved

- Connect storage only when you choose to upload a file
- Human Review shows thread owners' emails and opens designs in the editor.
- Loading screens now reflect the app's home layout.
- Home headers keep search and controls aligned at intermediate widths
- Browse every design template from the home page, with a responsive header and sticky Templates and Recent tabs.
- Design home suggestions reflect the role selected during onboarding, and the prompt stays centered above templates.
- Human review runs are easier to scan, and expanded details have a clear boundary.
- Layers dragged out of frames now land at the board level, and copies keep their intended order and selection.

### Fixed

- Opening a shared visual editor now completes its initial setup and hands visual edits back to your coding agent.
- Live previews keep canvas keyboard shortcuts available when app fields autofocus
- API key settings recover when loading stalls.
- Cmd+D copies avoid existing screens while reserving simultaneous duplicates.
- Duplicated screens now keep their placement, stacking order, and undo history consistent with the canvas.
- Frame drops keep auto-layout slots and escape clipped nested frames.
- Image and font uploads ask for storage only after you choose to upload, with a retry when storage status is unavailable.
- Screen titles stay clickable when the Interact button appears.
- The home search shortcut leaves commands for open menus and dialogs.
- Cmd+D places screen duplicates in the next open slot
- Dropping a layer beside a sibling keeps that insertion point.
- Human Review can preview customer designs
- Keyboard shortcuts stay responsive while live previews preserve focus in app controls
- Live-frame edits keep canvas keyboard shortcuts available after a drop
- Opening shared designs no longer fails during client startup
- Canvas focus stays on toolbar controls when a live preview finishes loading

### Changed

- The app entry now opens the shared sign-in and sign-up screen instead of a separate marketing page.

## 2026-09-25

### Added

- Design home quick actions now adapt to your onboarding role and appear only when an AI provider is ready.
- Chat messages can be reverted to their autosaved version, including a shortcut to restore the start of a chat.

### Improved

- In the new Settings, Agent Observability is a page in the Design group for owners and admins, and the MCP server page says what a connected app can do in Design.
- Settings now opens from your name at the bottom of the sidebar, or with ⌘,.
- Design shows how to connect file storage before uploading media or fonts
- Attach Figma frames and websites from focused dialogs while keeping prompt drafts and uploaded design.md files intact.
- Recent designs now use the same consistent library card layout as templates.
- Start designs from a focused prompt with editable suggestions, template previews, and a searchable recent-design library.
- Open an editable template with one click, or use its menu to preview interactive screens without changing your draft.
- Run Design template HTML as an interactive live preview, including working controls and safe navigation between local template files.
- Browse design systems and references from the shared context menu, create a design system from its empty state, and manage uploaded files directly inside the prompt.
- Shared designs, systems, and templates show their titles and descriptions in previews.
- Start designs in one click, attach design, slide, and Figma references in the home composer, or open Figma imports directly from the toolbar.
- Import Figma files directly from the toolbar and find design references in a simpler context menu.
- Use templates directly from full preview
- Use text-first menus for import and template actions
- Welcome new creators with a more encouraging first-design prompt.
- Design-system empty states show one creation action
- Live preview snapshots stay private until an editor signs in and enables collaboration.

### Fixed

- Design guides users to connect AI before continuing generation questions.
- Escape finishes a Pen path as an open vector; during a pointer gesture, it
  cancels that gesture and keeps previously placed anchors.
- Pen paths remain available after save failures, and retries keep the active tool
- Pen retries keep extending the selected vector after a save failure
- Pressing Enter finishes a new Pen path and selects its vector on Move.
- Failed Figma imports no longer leave empty designs behind, and malformed preview links stay safely on the current screen.
- Fix live visual-edit recovery, handoff, and interaction workflows.
- Human Review previews show the actual design when you have organization admin access.
- Live screens recover safely from interrupted cross-screen moves and keep pending edits accessible before switching to Interact.
- Searching shared designs stays visible even when you have no designs of your own.
- Shared-only work now opens in the Recent library without requiring a manual filter change, and template copies can safely retry.
- Template retries now start a fresh copy when the request changes while preserving safe retries for the same request.
- Builder design-system failures preserve readable JSON errors behind Cloudflare.
- Standalone HTML exports with multiple screens now show each screen in its own
  viewport instead of overlapping.
- Effect values stay editable after blur, and the shader picker stays open during selection
- Escape cancels unfinished Pen paths, and Enter selects the finished vector.
- Live canvas sharing requires an account, with a sign-up path for signed-out owners.
- Cross-screen moves preserve Flex and Grid sizing through undo and redo.
- Moving a layer from one live app screen into another now lands it instead of failing with "Could not move that layer", and a failed move no longer leaves the layer stuck to the cursor.
- Timed-out live move rollbacks retry before another move is admitted.

## 2026-09-24

### Added

- CSS margins can be adjusted on the canvas and in the layout inspector.
- Organization admins can review agent runs and summarize linked designs, slide decks, and analytics from Settings.
- Resized vectors can be point-edited, and the K scale tool shows a Scale section with a live factor.
- Share editable live canvases and apply collaborators' visual changes

### Improved

- A vector's stroke row shows Position beside Weight instead of a lone Weight field.
- Design reviews show the real canvas beside its conversation.
- Local visual edits stay scoped to the right design and recover cleanly when a screen reloads.
- Pasted images now expose their sizing and adjustment controls in the inspector

### Fixed

- Double-clicking text or a vector on the board starts editing it, and clicking empty canvas deselects it.
- Interact opens a focused responsive preview without reloading the running design.
- Interrupted cross-screen moves now restore the layer and leave the canvas ready for the next edit.
- Keep gradient values visible and limit canvas paints to supported backgrounds
- Open pen paths no longer paint a filled triangle after Shift+X.
- Open Pen paths preserve their fill opacity when you finish editing them.
- Pen path edits save without being blocked by delayed local retry storage.
- Re-clicking the active responsive preview returns to the canvas even with pending edits
- SVG paste handles mixed-case markup safely and preserves opacity edits on open Pen paths
- SVG pastes keep valid namespace and fill data, and closing open paths preserves authored transparency.
- Text selection remains available during line-height editing, and pasted SVGs have unsafe external styles removed.
- Visual edit handoffs now accept current edit revisions reliably
- While editing text, click to place the caret and double-click a word to restyle just that word.
- Editing a vector path preserves its fill and stroke when reopened or closed.
- Pasted images, SVGs, and Design layers preserve more of their original content and placement.

## 2026-09-23

### Improved

- Pasted vector paths can be edited independently and use gradient strokes
- Design loads translated catalogs and AI prompt tools only when you need them.

### Fixed

- Entering Interact on a frame with unsaved live edits is now blocked consistently, matching the toolbar Interact toggle
- Figma clipboard pastes preserve multi-layer spacing and explain access errors.
- Fixed pasted SVG color inspection, vector path continuation, layer-list keyboard activation, and stroke-row creation.
- Holding Space during a live-frame drag now preserves the layer's intended parent
- Interact mode now reliably returns pointer and keyboard control to the running app.
- Live preview outlines now render at the correct scale as soon as an overview screen loads, not only after zooming
- Live previews keep their editing outlines, switch cleanly into Interact, and offer a clear coding-agent handoff when signed out.
- Live URL screens stay editable across modes, public viewers can copy visual-update prompts, and coding agents can pull pending visual edits through Design MCP
- Pasted images keep their original dimensions, and vector, stroke, and text edits behave more predictably.
- Pasted SVG files and SVG code become editable vector layers, pasted images keep their native size and land centred, Image/video… (⇧⌘K) uploads images, and images get Fill/Fit/Crop scale modes
- Pasted SVGs, images, and videos remain editable and keep their size and placement across reloads.
- Pasted vector and media artwork stays editable and correctly placed, with clearer drawing and scaling feedback.
- Public visual-edit viewers no longer see a spurious handoff error after making a live edit
- Space-drag pans the canvas even when another live screen has keyboard focus.
- Canvas text editing supports caret placement, character and word selection, and inline styling; the caret stays visible when zoomed out.

### Removed

- Design no longer shows a hint to Command-click to select inner layers.

## 2026-09-22

### Improved

- Large Figma files with hundreds of frames import without freezing the editor, preserve source canvas positions, and render component slots and instance overrides.
- Continue open Pen paths from the selected end anchor after Enter
- Apps start with an app-shaped skeleton while session data loads immediately.
- Canvas saves are faster because version checkpoints are taken at most every few minutes while you edit.
- Large Figma files with hundreds of frames now import in seconds without freezing the editor, keep their Figma canvas layout, and render component slots and instance overrides.

### Fixed

- Fixed image import, vector editing, scaling, and text selection inconsistencies.
- Fixed the design system picker showing a still-indexing Builder design system as ready to use
- Blocks can be selected with one click inside screens
- Canvas edits on large designs now save even when version history can't be stored, with a one-time notice instead of a lost change.
- Opening Design signed out inside an embedded tab now shows sign-in instead of a page whose actions all fail.
- Live resize handles keep working at overview zoom
- Live visual edits can now move layers onto an empty canvas and keep them editable.

## 2026-09-21

### Added

- Design includes more Google Fonts and supports custom font uploads

### Fixed

- Large Figma imports keep the Design editor responsive while unchanged screens are prepared
- Keep guided design choices readable in narrow panels
- Live visual-edit screens stay selectable and editable while running
- Live visual-edit screens support direct hover, selection, movement, resizing, and safe undo/redo.
- Show the generation loader as soon as design questions are submitted

## 2026-09-20

### Improved

- Public visual-edit links make localhost screens selectable and editable in the browser.

### Fixed

- Deleted Design screens can be recovered with Undo and History after reload
- Design cross-screen moves now retain undo history after persisted saves
- Design cross-screen moves preserve undo history after retryable and conflicting saves
- Design layer drags preview hierarchy changes and preserve cancel and undo behavior
- Grouped Design drops stay atomic through Apply, undo, and reload
- Show a precise insertion line when dragging into an occupied grid cell

## 2026-09-19

### Improved

- Drag and drop keeps placements and ordering across screens and freeform layouts
- URL-based React editing keeps focused changes visible through hot reload

### Fixed

- Component variant overrides persist when the main component changes
- Grouped grid layers preview their final cells and move as one undoable change

## 2026-09-18

### Added

- Auto Layout inspectors now show F, H, and A keyboard shortcuts
- Lines and arrows support independent endpoint styles in the inspector

### Improved

- Canvas panning avoids unnecessary redraws, and zoomed-out board previews use less rendering memory
- Design system lists load faster
- Private design links now offer access requests and sign-in or sign-up CTAs.
- Start visual editing with the /visual-edit skill install command
- Visual edit opens signed-out local previews in hosted Design and keeps live edits connected

### Fixed

- Auto-layout drops preserve screen-root flow, responsive sizing, and grid track order.
- Auto-layout drops preserve Screen-root flow, responsive sizing, and grid track order.
- Cross-screen moves recover cleanly when a save conflict interrupts either file
- Design auto-layout drag and drop keeps wrapped rows and grid placement previews aligned
- Design auto-layout drag previews preserve wrapped rows and grid cells
- Design imports large Figma files with hundreds of frames
- Design keeps URL-backed auto-layout moves through source handoff and reload
- Editor panels stay visible while panning zoomed-out designs with background blur, and frame labels keep a consistent size when changing zoom.
- Fix Selection colors scanning and matching-layer targeting
- Imported screens stay separated from their responsive previews on the canvas
- Keep large imported canvases stable while fitting, panning, and selecting.
- Large Design canvases stay stable while panning and zooming
- Large imported frames keep panning and zooming stable without dropping the canvas UI.
- Responsive interaction mode now exits without leaving stale canvas state
- Signed-out visual editing can read and write local source from hosted Design
- Signed-out visual editing loads localhost screens reliably
- The breakpoint add control sits closer to the last frame

## 2026-09-17

### Added

- Design can open running localhost apps through the current browser session

### Improved

- Design explains how to select inner layers with Cmd/Ctrl-click
- Design preserves reusable component identity and props across inline and React screens
- Signed-out users can open and visually edit a local Design canvas
- Visual edit opens local apps from a signed-out Design tab
- Design loads faster and large .fig imports can target selected frames

### Fixed

- Canvas zoom now paints large previews without rerendering the iframe on every gesture frame.
- Cross-screen dragging now preserves element placement between screens and the board.
- Cross-screen drags preserve their target and persist correctly
- Design arrange shortcuts reliably move layers forward, backward, to front, and to back
- Cross-screen dragging reliably moves elements and rolls back refused saves.
- Design drag-and-drop keeps auto-layout ordering and Cmd/Ctrl free placement
- Design drag-and-drop keeps duplicates, cross-screen moves, and undo history in sync.
- Design keeps component source and live edits consistent during indexing and updates
- Design preserves animated styles when copying or moving layers
- Open vector paths no longer show fills, and Interact dimensions stay clear of the exit control.
- Option-drag duplication keeps board objects and root screens addressable at every zoom.
- Screen deletion is immediate and undoable, with history that survives reloads.
- Large .fig files import directly in the browser without the old upload ceiling

## 2026-09-16

### Improved

- Design components retain linked identities when edited and duplicated
- Design files avoid cold-start scans and open faster after idle periods
- Design marquee selections stay responsive on large screens
- Design editor agent chat uses shared conversation tabs and stays usable at narrow widths
- Empty template libraries now link directly back to your designs.

### Fixed

- Fix nested layer dragging and screen duplication behavior
- Design comments keep keyboard mentions and selected recipients through drafts and replies
- Design Fill editing uses the visible background paint on text-bearing controls
- Design inspector controls use compact spacing
- URL-backed visual edits keep their editor state through consent and source writeback
- Canvas zoom controls and keyboard shortcuts now update the canvas immediately
- Design auto layout controls stay aligned to the 28-column inspector grid
- Design review pins follow screens and keep comment actions together
- Honor requested Design page counts, visual direction, and interactive prototype controls.
- Inspector alignment, gap, and padding controls keep their 8px spacing at narrow widths
- Imported layer names stay consistent across editing, selection, comments, exports, and linked components.
- URL-backed design previews keep authenticated sessions across screens
- URL-backed overview screens keep their app session and same-origin resources
- Visual edits stay applied when the page structure shifts after a replacement.
- Authored flex direction, wrap, gaps, justify-content, and padding now survive layout edits instead of being reset.
- A message that only mentions a design, or pastes Design's own guidance back into chat, no longer ends with a false "couldn't confirm that a Design artifact was saved" reply.

## 2026-09-15

### Added

- Added draggable corner-radius handles to the selection outline and polished the outer resize handle styling

### Improved

- Auto layout controls use a compact alignment and gap layout with smaller constraint controls.
- Keep the Screens list focused and resize its split with Layers
- Large-design element selection keeps bulk geometry collection lightweight for faster marquee interactions.
- Large visual-edit maps limit concurrent live app boots so more screens stay responsive
- Layers have more breathing room, smaller chevrons, and balanced toolbar icons; inspector tabs have more vertical padding.
- Main component structure edits stay linked across instances, and deleted main components can be restored from an instance.
- Marquee select and double-click element select on the canvas are much faster on large screens.
- Responsive breakpoint edits preserve authored CSS, and Shift-dragging a padding handle updates all four sides together.
- Account menus are now shorter, with workspace apps and agent management available in Settings.
- Visual structure reorders now verify after source updates even when HMR changes runtime identities

### Fixed

- Fixed .fig file import placing multi-frame flows in reverse order — frames now import in left-to-right canvas order instead of layer/creation order
- Fixed fill dialog tooltips (paint type tabs, eyedropper, document colors) rendering behind the dialog instead of in front of it
- Fixed the live width × height readout shown while drawing a new shape to render as a rounded blue pill, matching the equivalent resize readout
- Fixed polygon and star shapes getting letterboxed instead of resizing with their bounding box
- Fixed the width × height label shown while resizing an element rendering as plain unstyled text instead of a visible colored badge
- Alt-dragging a layer inside a group now keeps the duplicate under the cursor for the whole drag instead of jumping into place on release.
- Breakpoint width edits preserve the existing breakpoint, and new Screens stay clear of visible breakpoint previews.
- Changing a grid's column or row count no longer turns fill or hug tracks into fixed pixel sizes
- Creating and focusing Screens keeps the canvas zoom and position stable.
- Figma imports preserve original layer names in the Layers panel
- Figma layer names now survive import, rename, and reload in Design
- Fixed padding indicator tick marks so they render at the same length on every edge
- Groups now resize with linked text overrides in the editor, previews, and exports.
- Keep local Design rotation edits undoable while preserving collaboration conflict checks.
- New designs start with fresh prompts, reliable asset picking, and responsive screens.
- Overview canvas no longer shows generated screens as blank or black frames at low zoom
- Prevent pending visual edits from being lost during screen navigation
- Rapid dependent layout edits now retain changes made immediately before them.
- Restore the standard Agent-Native chat header and tabs in the Design editor.
- Text typed immediately after clicking the Text tool on empty canvas space is no longer lost, and the new layer is named from what you typed
- The Letter spacing field accepts percentages and em values, and keeps two decimals instead of rounding 0.64 to 0.6
- Visual edit maps keep query-specific screens distinct and expose the latest native WebMCP surface.

## 2026-09-14

### Added

- Component duplicates stay linked to their main across Screens, and detaching keeps their current appearance

### Fixed

- Rapid layout and padding edits preserve previously committed styles.
- Screen creation preserves drawn dimensions and layer identity for immediate visual edits.
- Selecting an element in a live React app now anchors to the authored component file and owner instead of the JSX runtime, so source edits and repeated-instance counts target the real code
- Undo and redo follow the order of edits across screens.
- Zoom to selection includes selected layers across Screens and the board, and multiline text stays a single Text layer.

### Changed

- Creative Context is now in Labs and off by default

## 2026-09-13

### Improved

- Screen layout, style edits, keyboard shortcuts, and edits to AI-generated designs work more reliably through undo and reload

### Fixed

- Connect Code imports explain when a design-system name is already in use
- Design captures are visible only to editors
- Design generation no longer stays active when a completion event is lost
- Design MCP servers now render screen exports as PNGs
- Design screen exports work without system-installed Chrome
- Fixed screen exports for designs shared with viewers
- Source-file actions return not-found when a design is missing or inaccessible
- Undo works immediately after editing a size field in the inspector

### Security

- Public Design links no longer expose captured state data

## 2026-09-12

### Fixed

- A generated design now gets a prompt-based title when no title comes back.
- Canvas panning stays proportional at every zoom level.
- Closed shapes and pen paths support inside, center, and outside stroke alignment.
- Custom breakpoints can be added after Tablet, and Enter applies their width.
- Deselecting a text layer clears the leftover text highlight.
- Design generation no longer stays stuck when an agent run ends without its final chat update.
- Edit with AI shows the selected layer name and uses the current theme for its hover highlight.
- Gradient fills stay gradients when you edit them.
- Grouped layers are easier to edit: click selects the group, double-click opens a child, and paste preserves group placement.
- Interact mode keeps its toolbar and height controls within the available canvas.
- The inspector's export Preview now renders a thumbnail when a whole screen or
  frame is selected, instead of always reporting "Preview unavailable" next to a
  working Export button.
- The Questions panel no longer overlaps the navigation rail.

## 2026-09-11

### Fixed

- Moving the pointer over the canvas no longer takes focus away from a composer
  or comment box that just opened, so you can type into it straight away.
- Screens no longer creep taller each time a selection handle reaches the bottom
  edge of a frame — the editor's own overlays are no longer measured as page
  content.

## 2026-09-10

### Added

- Design editor version history: browse and restore saved checkpoints from the top-left menu or Cmd+K.

### Improved

- The Layers panel is denser with smaller text, icons, and row height.
- Opening or closing the left sidebar (or toggling minimal mode) no longer shifts designs on the canvas.
- Breakpoint add control keeps a clear gap from the screen edge and shows immediate feedback while adding.

### Fixed

- Clicking a button or other painted text element on the canvas selects that
  element, not the wrapper the editor puts around its text — so its corner
  radius, fill and component props are editable again.
- Exported SVGs no longer break on designs that use Alpine list or conditional blocks.
- PNG and PDF exports now render text with the design's own webfonts, so highlights, gradients and underlines stay aligned with the text.

### Changed

- Design canvas chrome now overlays instead of resizing the board, so opening or closing the left panel and minimal mode no longer shifts screens on the canvas.

### Removed

- Removed the always-visible design system picker above the design editor chat.

## 2026-09-09

### Improved

- Collaborator avatars in the design editor use a slimmer border.

## 2026-09-04

### Improved

- The designs list now fills every row instead of leaving a single card stranded on the last one, and the card actions menu is readable in light mode.
- The design system picker stays in the editor chat after a template fills the design, so later prompts can still target a specific system.

### Fixed

- Text drawn straight onto the canvas now takes a colour you can read against it, instead of always being white.
- Design editor links now keep agent tools available.
- Choosing "No design system" now clears the design's system instead of snapping back to your default.
- Drawing the first shape on the board no longer flips the canvas to a different colour, and the Canvas swatch shows the colour it is painted with instead of "NONE".

## 2026-09-02

### Fixed

- Fill and Stroke in the inspector now paint a pen path, line, polygon, or star itself rather than tinting its selection bounding box.
- A closed pen path now takes the same fill and no stroke a drawn rectangle takes, instead of a black outline you had to hide.
- Edit with AI now opens a focused editing prompt for selected elements in multi-screen view and reliably returns generated options without misclassifying an active request as superseded.
- A greeting or question as the first message in a new design no longer ends with a false "couldn't confirm that a Design artifact was saved" reply.

## 2026-09-01

### Fixed

- Frame labels now move smoothly into place after canvas zoom changes.
- The Share button stays inside the editor's right panel. At the panel's default width the action row was wider than the panel, so Share was clipped at the window edge; Add to Context now collapses to an icon with a tooltip when the panel is narrow, and the whole row fits.

## 2026-08-28

### Added

- Screens can carry a configurable 8px layout grid: set its size in the inspector and elements drawn, dragged, or resized inside the screen snap to it. Ctrl+G (Ctrl+Shift+4 on Windows) shows or hides the grid; holding Cmd while dragging bypasses it, and the agent reads the grid when creating layouts.

### Fixed

- X and Y are always whole numbers now. Drawing or dropping something while zoomed out used to commit a position like 192.1px, and the inspector showed the fraction back to you; every placement, drag, resize, and constraint change now lands on a whole pixel. The big nudge (Shift plus an arrow key) moved from 10px to 8px so it steps along the same grid, and board frames finally respect the nudge amounts you configure.

## 2026-08-27

### Added

- Outermost frames now show their name above them on the canvas, and clicking the name selects the frame.

### Improved

- Pasting a frame from Figma now preserves union-shape outlines and clips masked artwork to the selected shape.
- Imported layouts retain their source positions, and large images remain available when the design is exported.
- Grid auto layout places a frame's children in cells and draws the grid on canvas, with a track picker and separate column and row gap fields.
- Pasting a frame from Figma uses the same conversion path as file import; union shapes keep their outlines, and masked artwork is clipped to the intended shape.
- Figma import preserves source layout, and large images remain available when the design is exported back.

### Fixed

- Answered design questions now continue in the existing design instead of creating a duplicate.

## 2026-08-26

### Fixed

- A toast now appears when a screen save conflicts with an edit made elsewhere.
- Creating a new design no longer treats the empty board file as finished generation.
- Dropping a layer onto an empty screen now places it at the pointer instead of the top-left corner.
- Opening the same design in two tabs no longer undoes to the other tab's unsynced layout.
- Paste over a copied layer now lands next to the original instead of creating an invisible extra layer.
- Dragging a layer out of its screen now shows a proxy the size of that layer following your cursor, instead of a small dot that made the layer look like it had vanished. A release the canvas cannot place no longer drops the layer in the top-left corner, and a drag interrupted by switching windows restores the layer where it started.
- Design no longer asks users to confirm guided questions they have already answered.

## 2026-08-25

### Fixed

- Rubber-band selection now works when you start the drag on empty space inside a screen, instead of picking the whole screen up and moving it. The band also catches layers it used to skip: elements with no id of their own, hairline rules, and zero-height rows. Clicking a horizontal line selects the line itself with a grabbable outline rather than a two-pixel sliver, and clicking into a screen that is already selected now selects the element under your cursor on the first click.

## 2026-08-24

### Fixed

- Adding auto layout to a stack of full-width rows now picks vertical flow instead of laying them out side by side.
- Dragging an element inside a frame no longer fades it to a duller color or highlights the frame as a drop target, and it no longer moves the element to the front of its frame's stacking order. The element keeps its exact appearance and layering while it moves.
- Dropping an element into a frame that already has content now leaves that frame's layout alone instead of turning it into a horizontal row.

## 2026-08-22

### Fixed

- Generating or updating several screens in one request no longer loses an already-saved screen's layout and styling when another screen in the same request hits a save conflict — the saved screen keeps its placement, and the conflicting screen is reported so you can retry just that one.
- The rename design and search text fields on the Designs home page now have accessible names, so screen readers announce them instead of leaving them unlabeled.

## 2026-08-21

### Added

- Press I anywhere on the canvas to sample a color with the eyedropper and apply it to the selection.
- Scale now applies to a multi-selection: drag a corner of the group box and every selected object scales together.

### Improved

- Dragging a screen or an element now lights up every edge and centre it lines up with, snaps spacing to gaps that already exist, and shows its pixel size and constraint lines.
- Scale resizes the text inside an object along with its box and stroke.

### Fixed

- Completed Builder design-system imports now update the local Design system with indexed tokens, become the default when no default exists, and stay out of generation until ready.
- Completed Builder design-system imports now update the local Design system with indexed tokens instead of leaving placeholder values.
- Draw mode now needs Shift+Y, so a single stray keystroke can no longer switch the editor into annotate mode.
- Moving or scaling several objects at once keeps them all selected, so you can keep adjusting instead of falling back to one object.
- Inspector number fields keep focus after Enter, so the next keystroke edits the field instead of triggering a canvas shortcut.
- Pen: holding Alt on a new anchor now keeps the incoming handle where it was and stays broken after you release Alt.
- Finishing a pen path on the canvas board creates one vector instead of two, and leaves the Pen tool armed for the next path.
- Selecting another object keeps the Scale tool armed instead of dropping you back to Move.
- The shape tool now stays on the shape you picked — drawing an ellipse no longer resets the toolbar button to Rectangle.
- Pen paths, lines, arrows, polygons and stars drawn inside a frame now land where you drew them instead of jumping by the frame's position.

For the full list of updates, see the [changelog folder](./changelog/).
