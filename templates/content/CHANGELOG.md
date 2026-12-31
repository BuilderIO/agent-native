# Changelog

All notable user-facing changes to Agent-Native Content are documented here. Open it any
time from the command menu (Cmd+K → "What's new").

## 2026-12-31

### Fixed

- Content now reports when an approved source purge is no longer available instead of returning a server error.
- System collections now require selecting a Content space before they can be listed.

## 2026-12-25

### Fixed

- You can recover unsaved text from page History when an outside edit replaces it.

## 2026-12-24

### Fixed

- Finish created-page recovery when displaced edits are saved to Version History, offering an Open page action without leaving the current page.
- Keep typing saved when an agent edits the same page while a word is mid-save, and stop reporting displaced saves as applied.
- Opening a page no longer saves it when another tab or person is still editing it.

## 2026-12-23

### Fixed

- A word you delete while another tab is still saving it no longer comes back.
- When another tab's edit arrives while your page is saving, a save that has to be sent again no longer shows a false "could not be saved" message.
- An agent's edit no longer fails when someone's typing in another paragraph saves at the same moment.
- Editing a page while an agent writes to it no longer drops the agent's text or shows a false save error.
- Viewing an uneditable suggestion no longer saves unrelated page edits.

## 2026-12-22

### Fixed

- Document-only Generate prompts now reach the agent with their attached files.

## 2026-12-19

### Fixed

- PDF exports wait for page images to load before opening the print dialog.

## 2026-12-18

### Fixed

- Opening a page with a stale collection selection now gives a not-found response instead of an internal server error.

## 2026-12-15

### Added

- GitHub-linked rows and pages show which pull request carries your edits and why any newer edits are waiting.

## 2026-12-14

### Improved

- When an agent makes a page from Claude, ChatGPT or another MCP Apps host, the chat shows the page itself, read-only and with no sign-in, with a button that opens it in Content.

### Fixed

- Accepting a suggestion no longer erases typing that hadn't saved yet. If an editor's tab had gone quiet long enough that Content stopped showing anyone on the page, an Accept from an agent or from the suggestion card in Claude or ChatGPT could put back the last saved text plus the change, losing the newer typing. Now the suggestion stays pending and Content says the page may have edits that haven't saved yet, so you can open the page and accept it there, or reject it and make the edit yourself.
- Next and Previous in a grouped table preview follow the rows on screen and skip collapsed groups.

## 2026-12-11

### Added

- Page saving check, a new Lab: compare what Content saves as you type with what its new way of saving would save, without changing how your pages save.

### Improved

- A suggestion that rewrites code now shows its old and new lines whole on the page, like a code review: the lines it changes are struck through where they stand, and its new lines follow them. Before, old and new words were woven together, with a ↵ for each new line break. A rename of one name per line still marks just the renamed words.
- Analytics tables in a page keep their first column in view while you scroll sideways, so each row's name stays next to its numbers on a phone.
- A table cell's menu opens without a pause on pages with several tables, and picking a choice closes it at once instead of after the save.
- A page's ⋮ menu is easier to scan, with fewer dividers, Undo and Redo just above Move to Trash, and Connect Notion beside Export and Import, where the arrow keys now reach it.

### Fixed

- Words you select in a comment stay selected, so you can copy them, and selecting them no longer opens the reply box.
- A suggested edit inside a code block now marks just the words it changes on its card. Before, a rename across several lines struck through all the code between the renamed words, so unchanged code looked like it would be deleted.
- An agent's suggested edit inside a code block now accepts as one change, even when it touches several lines. Before, each changed line got its own Accept, so taking only some of a rename could leave code that doesn't run.
- Choosing how the AI responds to a comment keeps your cursor in the reply, without a stray focus ring
- Opening a comment thread shows its newest message whole above the reply box
- Redo now works after Ctrl+Z takes back an Accept: Ctrl+Shift+Z, Ctrl+Y or Redo in the page's More menu accepts the suggestion again, and Ctrl+Z takes it back again. Before, Redo left the suggestion pending. If the suggestion was edited, accepted or rejected in between, Redo leaves it as it is and says why.
- Reopening a column's icon picker starts with an empty search instead of the last one.
- Comment cards keep the author's name, Agent badge and time on one line, and a suggestion's Accept and Reject line up with the buttons on other cards.
- Table cells with several choices show whole ones and count the rest, and column headings start where their values do.

## 2026-12-09

### Added

- A collection can now show an Analytics panel's columns on the rows it already has, such as each article's pageviews next to the article. In the collection's sources, pick Analytics, paste the panel's copied link, and choose the key that matches its rows to yours. Content keeps up to 5,000 of the panel's rows, read-only, and reads them again when someone who can edit the collection opens it and they're over an hour old. A collection can't be shared more widely than the dashboard its panel comes from.

### Fixed

- Creating a property from a Builder source now preserves concurrent source changes.
- The Google sign-in button now shows a loading spinner while sign-in is starting.
- The page editor no longer crashes on document-level pointer movement.

## 2026-12-08

### Added

- A collection's webhooks can now send an event when a row is added, whether in the app, by an agent, through a form, as a duplicate or by a source sync, and once each time a connected GitHub source syncs new or changed rows or a connected Builder model syncs new rows. Collection admins can add and remove webhooks from the collection's settings.

## 2026-12-07

### Improved

- Pages open ready to type sooner, especially ones nobody has opened in the editor yet, like rows an agent wrote. Opening a page from the sidebar or a collection now asks for its live copy at the same time as the page, and the server builds a missing live copy from the saved text instead of waiting for your browser to build it and send it back.
- Analytics charts in a page now update on their own when someone who can edit the page opens it. A chart whose copy is over an hour old asks Analytics again, one chart at a time. The page saves the new copy only if the numbers changed, or once a day to keep the chart's date current, so its history doesn't fill up with refreshes. People who can only read the page see the last saved copy, and their opening never reaches Analytics.

### Fixed

- An agent can no longer accept one piece of a suggested edit on its own, such as half of a reworded sentence. It has to accept all of the edit's pieces together, as Accept on the suggestion card does, so a page never ends up with part of an edit.
- Suggestion cards now say what changed in plain words. Making words bold reads "Format “permit”: Bold", removing a link reads "Remove “park rules”" without its web address, deleting a code line names that whole line, and a group typed in Suggesting mode is titled "Suggestions". A new bullet typed above one you just lengthened is its own suggestion, drawn in its own bullet.

## 2026-12-06

### Fixed

- Undoing an accept with Ctrl+Z now brings the old words back already marked as suggested, with the card in place, instead of showing them unmarked for a moment beside a card that read "Highlight unavailable".

## 2026-12-04

### Added

- Dependencies, a new Lab: give a collection Blocked by and Blocking columns, link a row to what it waits on from either side, and get a clear refusal when a row would end up blocked by itself, directly or through other rows.

### Fixed

- Ctrl+Z right after you accept a suggestion now undoes the accept, and so does Undo in the page's More menu: the old words come back, and the suggestion and its comment thread are open again. Before, it skipped the accept and undid the edit you made before it.
- The page list that goes with every message now holds the titles of the pages in your spaces, as Your pages in "Agent gets" says. Before, it held only your spaces and a few loose pages, and counted the rest. A collection's rows still go as a count, without their titles.

## 2026-12-03

### Added

- Sub-items, a new Lab: give a collection a Parent column to nest rows under a parent row in Table and List views, see each row's sub-items on its page, and get a clear refusal when a row would be nested under itself or its own sub-item.

### Improved

- "Agent gets" now lists Your pages: the titles of the pages you can open, which go with every message so the agent can find a page you name. Only their titles go, not their text. When you leave out the pages a page is in, their titles leave that list too.
- Me in a person filter now means whoever opens the view, so one saved view such as My tasks shows each person their own rows, and a row added there is assigned to whoever adds it.

### Fixed

- Agents adding an edit to a review of suggested edits now get the review's summary back to reuse, and a plain reason when an edit can't join a review, instead of a failed attempt that said only "Proposal does not match this request".
- Suggesting mode no longer keeps an extra empty line under text someone else types into the page's empty last line, so your next edit saves without a stray suggestion to add one.

## 2026-12-02

### Fixed

- Owners can ask the agent to remove a stale local-folder workspace after unlinking it, deleting its cached pages and source metadata from Content without deleting files on disk.
- Working copies an agent opens in Agent-Native Desktop now stay on that computer, show only their own files, and close with a notice when their folder is removed.

## 2026-12-01

### Added

- Agents connected to Content through MCP can now find and use its tools for page versions and properties, copying and moving pages, Trash, collection sources and forms, Builder and Notion syncing, comments on Clips, imports, exports and local component files. They ask you first before deleting a comment, property or workspace, removing collection rows, importing files, replacing or disconnecting a collection's source or changing how it joins, turning on Builder writes, sending changes to Builder or Notion, pulling a Builder doc over a page, linking or unlinking a Notion page, transcribing media, writing a local component file, changing whether a page shows in search, or moving or copying a page into another workspace.

## 2026-11-30

### Added

- Have an Automation run on each new record in a collection you own, such as each answer to its form: ask Content's agent for one and say what it should do.
- Put a collection's form on any page so its readers answer it there, see which form each record came through, and filter a view to one form's answers.
- Share a collection's form by link: choose who's answering and the thank-you message, and anyone the link lets in answers it on a page that shows only the form.
- Show an existing collection on any page as a linked view, with its own tabs, filters and sorts, and open it full screen on the tab you're looking at.

### Improved

- A greyed wiki link now turns into a real link by itself when a page with that name arrives in the workspace, whether it's created, imported, or renamed into the name. Agents writing Markdown from a notes app such as Obsidian can ask for the same `[[link]]` handling, and can record the file name or aliases a page answers to.
- On a page with many commented passages, comment cards that would pile up far below their text now fold into a stack beside it, so each comment stays near what it's about.

### Fixed

- Clicking a commented passage or posting a comment no longer scrolls the page; only the margin moves to line the comment up with its text.
- A collection's Filter menu no longer closes the moment it opens when the collection sits inside a page.

## 2026-11-28

### Added

- A collection's form is now a page you write in Content's editor, with questions among your headings, text, images and clips; each new question becomes a column named after its wording.
- Wiki links in imported Markdown, such as `[[Note]]`, `[[Note|label]]` and `![[diagram.png]]`, now open the page they name, whether it came in the same import or is already in the workspace. A link to a page that isn't in Content yet stays greyed with a dashed underline, and exporting the page writes it back as `[[Note]]`.

### Improved

- Numbers in a collection's table now line up on the right under their column's name, with a cell's comment button on its left, clear of the digits. A column's drag handle shows only when you point at or tab to its header, or always on a touch screen, and the column names fade at the table's right edge along with the rows.
- On a phone, Content's sidebar drawer now has Pinned, Recent and Files tabs and remembers the last one you opened, wraps long page names with one actions button per row, and leaves more of the screen to the list.
- Collection table columns now fit what they hold: checkbox and option columns open narrow and shrink to their checkbox or widest option, double-clicking a column's edge fits it to its values, long text wraps by default while links stay on one line, and the row checkboxes take less room when rows can't be dragged.
- The agent's message box now says what goes with your message: "Agent gets", the open page by name, and how many more things go with it. Open it to see one short line for each, in the order the agent gets them, such as the page, the pages it's in, and your instructions, and click a line for the detail. It replaces the "Document" chip.

### Fixed

- A comment card in a collection row's preview now stays below the preview's controls at the top right, so its resolve and close buttons are never hidden behind them.
- When a file from a linked local folder changes outside Content while it's open, the change now shows in place and your cursor, focus and scroll stay where they were. A file in a folder chosen in the browser shows the change when you come back to the page.
- A page from a folder on another computer now shows each version that computer syncs while you have it open, instead of keeping the text it opened with until you reload.
- When a folder on your computer is the primary copy of a space, its pages can be changed only from the device that holds the folder, and each page saves only to its own file.

### Changed

- When a file in a folder linked from your computer is deleted, its page moves to Trash and says the file is no longer available, and it comes back if the file returns.

## 2026-11-27

### Added

- You can now name a version of a page in Version history, find named versions first, and compare any version with the current page.
- See the pages that link to or mention a page in its Info panel, under Linked from. The count by the page's title opens the list.

### Improved

- Inline code now takes the color of the text around it instead of red, code colors are easier to read in light mode, and a code block whose lines run past its edge fades there until you scroll to the end.
- A collection row's preview now keeps its controls in one small group at its top right and shows the title once, and the table tints the row that's open.

### Fixed

- An HTML block's hidden source no longer opens on its own when you leave full screen or click beside the block.

## 2026-11-26

### Added

- Checks can look at each section on its own, and Only where narrows each section or each paragraph to the ones under a heading you name, like headings that start with "Step", or headings at one level. The add box says how many match before you save.

### Improved

- A collection's form now lists every answer that needs fixing at once, and refuses values the collection itself wouldn't take, such as an email address with no @.
- Empty Trash now lists the workspaces with nothing to delete on one line, instead of a 0 eligible, 0 blocked line for each.
- The block menu now opens beside the block instead of on top of it, and it looks like the slash menu.

## 2026-11-25

### Added

- Checks can ask a yes/no question too, like "Opens with something that happened to a developer". Content shows the question it will ask and the model that answers it before you save, lets you choose how sure it must be before it marks a place, and never switches models on you.
- A Mail notes collection in your Personal space holds the notes you write about people in Mail, one private page per person with a dated line for each note.
- Put a check on a page, like "Under 120 words", and Content marks each part that doesn't pass with a dot in the margin. Checks count words, sentences and paragraphs, run a few seconds after you stop typing, and never change your text.

### Improved

- Sorts and filters now live in the toolbar's Sort and Filter menus instead of a row of tiles above the table.
- Each bulleted, numbered and to-do item is now a block of its own, with its own handle and menu, as in Notion. Drag one item, or drop any block between two items. Turn into, colors, comments and Markdown shortcuts change just that item, the selection toolbar can make lists, Ctrl+Enter ticks a to-do, and Tab tucks the line below a list into its last item.
- The agent reads the pages above a page before it drafts there, so writing rules on a folder page apply to the pages inside it.
- Trash now works like a collection: it fills the page, filters with the same chips (people, workspace, location, deleted date), restores pages from a hover arrow or several at once, opens a real row menu, and empties every workspace in one step.

### Fixed

- AI answers follow-up questions in a comment thread again, and Retry works after someone replies while it was working.
- Overlapping comments each keep their own highlight. Clicking words two comments share opens the smaller one, and the paragraph's stack lists every comment there.
- Ticking a check mark on a phone or tablet no longer scrolls the page to the top.

### Changed

- A daily job now permanently deletes pages that have been in Trash for over 30 days; pages already in Trash get 30 days from this update.

## 2026-11-24

### Added

- Put something to click or play with on a page: an Interactive HTML block runs a small web page in a sealed frame, such as a calculator, a chart with controls or a game. Ask an agent to make one or write the HTML yourself, open it full screen, send its own link, and read or copy its source. On pages other people share with you it waits until you click Run.

### Improved

- Review diff now opens as soon as you click it, even on large collections.

### Fixed

- Links published to Builder keep the underscores and asterisks in their addresses, which used to turn into italics and break the link.
- Refreshing a Builder collection no longer gets in the way of new articles. A page Builder doesn't have yet can still save on its own after a refresh. A page with the same title as an existing article is no longer linked to it, so its edits can't save over that article. An article saved while a refresh is running stays linked to its own Builder entry.
- A new Builder article now saves the body you write after its first automatic save. Before, an article first saved with only a title kept showing "Saved" while its body never reached Builder. If Content hasn't read the article's body from Builder yet, the row now shows "Waiting" and says why. If that read failed, it shows "Save failed" with a Retry.
- Files navigation remains consistent while linked folders are syncing.
- Find more available destinations when moving pages.
- Linked files in subfolders stay in their source folders when browsing grouped views.
- Linked folder files no longer offer invalid moves when revealed in grouped Files.

## 2026-11-23

### Improved

- Suggestion cards in the margin now say each change as a sentence, such as Replace “five” with “seven”, and quote a rewritten passage whole: the old words struck through, then the new ones.
- When you ask the agent to address a page's comments with suggested edits, each suggestion now links back to the comment it answers, like an Ask AI suggestion does.

### Fixed

- Review messages now accurately report when an AI operation reaches its attempt limit.
- Saving a page from a local folder now changes only the lines you edited. The rest of the file keeps its own Markdown, blank lines and frontmatter.

## 2026-11-21

### Added

- Every block's menu now has Copy link, which copies a link that opens the page at that block and highlights it. The link keeps pointing at the block when you rewrite it, change its type or drag it, and says so if the block was deleted.

### Improved

- A synced collection's Sources panel now reads the same for GitHub, Builder and Notion: where the pages come from, whether they're up to date, how editing works, Sync now, and Unlink…, with the branch, Builder's edit modes and Notion's matching rule folded under More.

## 2026-11-20

### Added

- Paste a screen's link from Design into a page to pin a picture of it there, with a link back to the screen, a note when it has changed in Design, its open comments, and a Refresh button for editors.

### Fixed

- Settings → Appearance now has a Theme row with System, Light and Dark, and System follows your computer when it switches between light and dark. The command menu's Toggle theme now changes the same setting.

## 2026-11-19

### Added

- Pasting a Design, Slides or Clips link on its own line now makes a card with its title, shown to everyone who can open it

### Improved

- Agents connected over MCP can pass a collection's write target exactly as a read returned it, a repeated row patch says its values are from the original write, and the main page and collection reads now publish the shape of what they return.
- AI suggestions in comment threads now show the AI's whole note, list up to three edits and step through longer sets, and keep Accept and Reject in view.
- Only a page's owner can now link it to Notion or push it to Notion; shared editors can still pull updates from a linked page.

### Fixed

- Comment boxes no longer say "Unavailable" when the AI model you last asked in a comment isn't connected anymore. A comment that addresses that model now names it and says to click its name to choose another, and @AI finds the default model until you pick one.
- Everyone with a page open now sees the AI's comment replies, suggested edits and applied edits as they happen, without reloading.

## 2026-11-18

### Added

- Every block's menu now has Move to, which adds the block to the end of another page and removes it here. Pick the page from Recent or search by title; a block someone edits while it moves stays where it was.
- New hosted signups now set up a Builder account automatically, so AI features are ready on first load.
- Select text and press the pencil in its toolbar to suggest an edit to it, even on pages you can comment on but not edit.

### Fixed

- Content opens reliably in browsers missing newer JavaScript features.
- Suggest formatting for side-by-side table cells, or for text on both sides of a callout's end, in one draft
- The selection toolbar now fits on phones as narrow as 360 px, with every button in reach.

## 2026-11-17

### Added

- Search (Cmd+K) can show only the pages one person edited last: a new chip picks you, anyone in your organization, or an email you type, and agents can pass the same filter over MCP.

### Improved

- Collections synced from a GitHub folder, a Builder model or a Notion database now share one status line above the table (where the pages come from, when they last updated, progress, and a fix button when something is wrong), one banner on each synced page, and the same Sync now and Unlink… words; you can also sign in to Notion right from Sources.

### Fixed

- Failed comment AI retries show an error instead of failing silently
- Keep comment highlights and suggestion previews in place while editing a page

## 2026-11-16

### Added

- Comments can now carry screenshots. Paste, drop or pick up to five images (PNG, JPEG, GIF or WebP, up to 10 MB each) on a new comment, a reply or an edit; click a thumbnail to see it full size. Only people who can read the page can open them, and they stop loading once the comment is deleted or the page is in Trash.
- Import a Notion export by dropping or picking its zip: pages keep their subpages, callouts and toggles, links between them point at the new pages, images and PDFs come along, and databases are listed for a later import. The preview also says when the same files were imported before.

### Improved

- Agents connected to Content over MCP can now see what one History entry changed on a page and undo just that entry, such as another agent's edits, while every change made since stays. Blocks a later edit touched are left as they are and listed in the reply, and the undo shows in History as an entry of its own, so it can be undone too.
- History can now show what an entry changed: expand it and choose View changes to see the page before and after, with the differences marked. An agent's changes can be undone from there while everything written since stays. Blocks someone edited after the agent are left as they are, and History shows what the agent had changed in them.
- Code blocks now have a bar at the top, which shows when you hover over one or put the cursor in it. Pick the block's language from a searchable list, or leave it on Auto to have the colors guessed; turn on line wrapping so long lines stay in view; or copy the whole block. Readers of a page get the Copy button too. The language and the wrapping are saved with the block. Markdown export keeps both; Notion keeps the language only.
- Move to and your first pin now show in the sidebar the moment you click, instead of a second or two later, and a move that fails puts the page back where it was.
- Every block's menu now has Insert block above and Ask agent, which opens the agent with the block attached and sends nothing until you write. Columns, synced blocks, components and Notion embeds now say what they are in the menu's title, and on a phone the menu opens as a sheet from the bottom of the screen with rows big enough to tap, where Turn into and Color open in place with a Back button.
- Agents connected to Content can list your most recently edited pages first, so asking what you worked on last takes one call instead of reading your whole library.
- Agents now read a page with far less data: its text comes back once, and fields leave out the editor's display details.
- Link previews for public pages and databases (in Slack, for example) now show the description from the page's Info panel, or else its first paragraph, and name Agent-Native Content as the site. A public database with no description is called a database rather than "a public document". A link to a page that isn't public still gets the plain Content card, which shows none of the page's own title or description, unless the link itself carries access, as an agent's access link does.

### Fixed

- A collection read no longer reports every row's page as empty: agents get no page text unless they ask for it, and then get each page's text, up to 25 rows at a time.
- A GitHub folder synced into a Personal space now keeps its images, stored privately in the workspace it was linked from, instead of leaving them out and saying file storage isn't set up
- Rows an agent adds or edits in a table, and the properties and views it changes, now show within seconds for everyone who has that table open, instead of at the next idle check a minute or more later, or not until a collaborator reloads.
- Disconnecting a collection from Builder while it's still syncing no longer leaves rows saying their content is still syncing from Builder.
- Importing names an image that couldn't be uploaded, instead of showing only the reason

## 2026-11-15

### Fixed

- Property type changes are blocked to protect existing values.
- Conflicts involving protected workspace references now show a localized explanation.

## 2026-11-14

### Improved

- The command menu (Cmd+K) now opens as a short list for the page you're on: search inside it, copy its link, pin it, move it or add a sub-page, followed by your recent pages. Start typing and it widens into search, with filters and a preview of the highlighted result. Before you type, press Tab to search only the open page; Backspace goes back to the whole workspace. When nothing fits, the last row asks the agent.

### Fixed

- When Content can't check whether Clips in pages are turned on, a Clip now says so and offers Try again, instead of saying Clips are turned off.
- A comment whose text was deleted no longer jumps to the same words somewhere else on the page. It shows Highlight unavailable with its quote, unless the text around those words matches what was around the comment's own, as when the paragraph was moved.
- Personal database view updates now refresh for the account that owns them.

## 2026-11-11

### Added

- Mermaid code blocks now show their drawn diagram; click the diagram to edit its source and watch it redraw as you type.

### Improved

- People who can view or comment on a collection now get each row's ⋯ menu, with Open page, Copy link and, for commenters, Comment.

### Fixed

- A `<br>` typed in inline code now stays text after you save, instead of becoming a line break. Pages synced with Notion keep Notion's line breaks inside inline code, but a tag typed there still becomes a line break once it reaches Notion. On other pages, a line break saved inside inline code before this change now shows as the tag.
- A page whose unsaved changes can't be saved now opens and keeps those changes, instead of loading forever.
- The Files sidebar, the breadcrumb menu and the Move dialog stop showing a space's pages once you lose access to it, and wait for the app to confirm who's signed in before they read. The Move dialog also leaves out a page until its create has reached the server, so you can't pick a destination a move would fail to reach.
- Times Content's database fills in on its own now use the same format as every other time, so pages and rows sort in the right order by when they were created or edited.
- Typing -> or => inside code no longer turns into an arrow symbol, so Mermaid edges and code stay as typed.

## 2026-11-10

### Fixed

- Content's agent is now told to keep a Mermaid diagram's source when asked to draw it, instead of replacing it with an image.
- Images you pick from Assets now show for everyone who can read the page, not only people with access to your Assets library.

## 2026-11-09

### Added

- People can set agents to Can view on a page, so agents can read it but not comment, suggest or edit, and agents at Can comment can no longer change the page's icon.

### Improved

- Share controls use a consistent compact layout.
- More save failures now say why, such as being offline or lacking permission.

### Fixed

- When someone else types in the paragraph you're typing in, your cursor stays after your own last letter, so your words no longer get mixed into theirs.
- Keep app loading and offline caching compatible with privacy-safe script names

## 2026-11-08

### Improved

- Moving a page to another workspace now brings the collections in it, with their rows, properties, values, row order and views, instead of refusing.
- Ask AI works on comments in every Blocks field tab, and its edits there are suggestions on that tab
- Builder sources now read and write only through your Builder.io connection, so deploy keys no longer reach them; the Builder docs sync still uses keys.
- Collection sort menus name each direction for the column's values: Old → new for dates, Low → high for numbers, A → Z for text, and Unchecked → checked for checkboxes.

### Fixed

- Agent and script edits to a collection page no longer overwrite newer text saved in the meantime.
- The agent links every page it creates in its reply.
- An open collection row page now updates when that row is edited elsewhere, such as by an agent or in another tab, and a retried row edit returns the first result instead of a conflict error
- Pages created over MCP now appear in the Files sidebar without a reload.
- Sorting a collection by a checkbox keeps empty boxes with the unchecked rows, and ascending lists unchecked rows first.
- Suggested edits from an agent or a collaborator now reach a page you have open within seconds, instead of at its next idle check or your next reload.
- A suggested replacement reads clearly: the old text stays struck through while selected, the new words start a little apart from it, and the card shows the new text whole instead of underlining scattered letters.

## 2026-11-07

### Added

- Paste a panel's link from an Analytics dashboard into a page to keep its chart there, with a link back to the dashboard and a Refresh button for editors.
- Collection row menus now offer Copy link and Comment, view menus offer Copy link to view, and the row ⋯ and add-view + show on touch screens.
- Pick "This page" in the search menu to search the open page and everything inside it: its sub-pages, its collections, and their rows.

### Improved

- A row's hidden properties now sit behind one line that opens in place, replacing the separate Hidden in this view line and Hidden properties menu.
- Search answers much faster, most of all for queries with several common words.
- The search menu shows matching page titles as you type, without waiting for the server.

### Fixed

- A brief failure loading a collection row's Properties no longer flashes an error or replaces the editor, and Retry now keeps the row open.
- A search could fail with an error if it was the first thing a newly started server was asked to do.
- Accepting a suggestion no longer fails with "The Page is busy" while other pages in Content are being created, edited, moved or deleted.
- A truncated collection column header shows its full name again when you reach it with the keyboard, not only on hover.
- An AI reply in a comment thread shows as soon as the AI finishes, and so does a change it applied to the page, without waiting for another comment or a reload.

## 2026-11-06

### Added

- Columns have widths you can drag or set with the arrow keys, the slash menu inserts two, three or four columns, and a column set left with one column turns back into ordinary blocks.

### Fixed

- Suggesting mode now shows edits other people make to the page, and the next suggestion saves instead of failing with "Could not create suggestion".

### Changed

- Making a page public makes its sub-pages public too, and the share menu says how many; making it private again takes them with it. Public pages are hidden from search engines

## 2026-11-05

### Improved

- Failed saves now show a clear error message instead of failing silently.

### Fixed

- Notion setup now waits for connection status and lets you retry if the check fails.

## 2026-11-04

### Improved

- The agent finds the right Content action more often when you say page, column, or revert instead of the action's own terms.

### Fixed

- Accepting an edit with a line break or a new block no longer shows a syncing line or moves the page.
- Replacing a collection source avoids a false error after the change is saved
- Agent block edits work on collection rows using live editing
- Submitting an unchanged page body no longer makes it look newly edited.
- Switching a page to live editing preserves unsaved text, including intentional clears.

## 2026-11-03

### Improved

- Clicking another row while a row's panel is open switches the panel to that row instead of closing it, and the panel's toolbar, title and properties stay in place as rows change.

### Fixed

- A new line added to a code block while suggesting now works like any other line: what you type stays on it when accepted, and Backspace and the arrow keys start from it, instead of acting on the line above
- After you drag a block down by its handle, the caret stays on that block instead of landing in the one below it.
- An expanded image, video or audio file shows above the dimmed page instead of under it, and clicking it or its toolbar no longer closes it

## 2026-11-02

### Improved

- Toggle titles are now page text, so you can comment on them, format them and link from them, and Toggles follow Notion's keys, markers and Turn into menu.
- A row opened from a view lists its properties in that view's order, with the ones the view hides under a Hidden in this view line, in the row panel and on full pages.

### Fixed

- Set up Notion in a document's menu now starts the Notion connection directly instead of sending you to an Integrations page that already shows Notion as connected.
- Fixed a video an agent uploads into a page over MCP saving as a Clip that can't play
- Empty Trash now explains that you need to pick a workspace in the filter when you have several.

## 2026-11-01

### Fixed

- Accepting suggested edits on a page an agent wrote no longer shows a false save error, and a new comment shows your profile name from the moment you send it.
- One busy signed-out reader of a public page no longer stops its Clips playing for everyone else: each reader's network gets its own request budget.
- Cleared pages stay empty when another editor opens them after a saved version has been synchronized.
- Edited collection rows close without a save error after their changes have saved
- A list item with a second paragraph or a line of code under its first line keeps all its text beside the bullet, instead of squeezing it into a narrow column.

## 2026-10-31

### Added

- A comment thread that asked an agent for changes has an Accept and resolve button that accepts them all and resolves the thread in one click.
- Agents connected over MCP can upload a video file into a page as a Clip, which follows the page's sharing like one you upload

### Improved

- Pages you've opened before appear at once and take typing right away, catching up with the server behind the scenes
- Search forgives typos: when nothing matches, a misspelled word also finds pages whose titles or descriptions have the word you meant.
- A suggestion that is still loading shows a placeholder in its thread, with a Retry if it fails to load, and the page slides over when the comment margin opens instead of jumping.
- Agents sign their comment replies with their full model name, and the @ menu lists people first and each agent once.
- When an agent rewrites most of a paragraph, its suggestion shows the old paragraph and the new one instead of a strike every few words.
- Reloading a page you've opened before starts sooner: Content keeps its app code on your device, so the page draws without waiting on the network for it.
- Adding a filter on a status, select, multi-select or person property that already has a chip now opens that chip, so a second value joins it, and two chips that mean the same thing fold into one.

### Fixed

- Accepting an agent's suggestions no longer moves the comment card, scrolls the page, empties the card, or breaks up the highlight while the change saves.
- A comment on a Clip in a page is saved once, even when you post it again after an error, and no longer shows an error while its emails send
- Expanding or double-clicking an image, video or audio file opens it full screen again instead of crashing the page

## 2026-10-30

### Added

- Public pages have a reader view for people without an account, with the page's path, links to its public sub-pages, and a way to sign up or sign in

### Fixed

- A copied link to a page that isn't public no longer calls it a public document in the browser tab or in link previews.

## 2026-10-29

### Added

- The agent can copy a table view to another view with its own filters

### Improved

- Images you paste, drop or upload into a private page load only for people who can open that page
- Large Collection tables stay responsive while agents write to them: filter chips open six to nine times faster, and a live update redraws only the rows that changed.
- Sharing is one panel: invite people and your organization's agents from one field, see everyone with access in one list, and find Copy link and Send to at the bottom.

### Fixed

- Opening and closing an unchanged row no longer attempts to save its page.

## 2026-10-28

### Improved

- Content menus use consistent text-only actions.

### Fixed

- Comment AI can shorten selected paragraphs on pages with large images while preserving surrounding content
- Choosing Use saved after an interrupted recovery no longer lets the discarded edits come back later
- Renaming a page while an agent edits it no longer stops your typing from saving or undoes the agent's edit on reload

## 2026-10-27

### Improved

- Suggest edits works in every Blocks field tab, and accepting a tab's suggestion changes only that tab
- A public page's link opens a read-only copy for people who aren't signed in, instead of asking them to sign in
- An AI suggestion in a comment thread uses the same group as suggested changes in the margin: its summary, edit count, Accept all and Reject all come first, and opening it shows each edit with the usual check and X.

### Fixed

- Edits to a public page reach its readers within a minute, and making it private or moving it to Trash takes it down just as fast
- Two collections connected to the same Builder model can no longer push over each other's changes to the same entry at the same moment.
- Restoring page history preserves text without exposing unauthorized private callout images
- An agent's Accept on words someone is still typing in returns the suggestion to pending instead of failing with a server error
- Opening a page you can't access goes straight to the no-access screen without a brief error first, including when you come back to it

## 2026-10-26

### Improved

- A comment sent to AI says what it asks for on its send button (Reply, Suggest or Apply), and while the AI works, the thread names the model doing it.

### Fixed

- Opening another comment thread while you're writing a new comment keeps what you wrote.
- When the AI answers in a long comment thread, the card shows the start of its answer instead of jumping to the end, and scrolling past either end of a card no longer scrolls the page.
- Document reads preserve bodies containing ordinary prose about starting an embed.

## 2026-10-25

### Fixed

- A GitHub folder linked into a Personal space now fills its collection, instead of saying GitHub isn't connected for the person who linked it
- Changes an agent makes at the end of a page, such as adding an item to a closing list, now stay when you have the page open instead of being saved over. So does a block an agent adds right before or after one you're editing.
- In Suggesting mode, Accept and Reject show at once on a suggestion you just typed or added to, and the session's other suggestions stay on screen
- Web addresses in collections and page properties open in a new tab when you click the link, and clicking the rest of the cell still edits them.
- While suggesting, the struck-out word no longer blinks off with each keystroke

## 2026-10-24

### Added

- Agents can register webhooks that send a signed event when a property changes on a collection row or page, or when a comment is created or resolved.
- Agents can write a property only while it still holds the value they read, even when someone changed it and changed it back in between. Each value also carries a change ID, so an agent can act once per change.
- Pick Published or Draft in a Builder entry's status to stage a publish or unpublish; the source review sends it.

### Improved

- Content responds sooner after a quiet spell, because a newly started server loads and prepares less code before its first response

### Fixed

- A copied block that holds data, such as an inline database, keeps its data when pasted instead of disappearing on save.
- Cmd+Z and Cmd+Shift+Z undo and redo a change to a toggle's title while you're typing in it.
- Deleting a property no longer leaves filters or sorts on it in shared views or your personal views, so a filter on a deleted property no longer hides every page.
- Document saves no longer mistake closed editor sessions for active editors
- Refreshing a Builder collection keeps edits Content has not pushed yet, and the review flags the ones Builder changed too.
- Resolving a comment from its card in the margin closes the card. In a stack of comments, the next one opens in its place.

## 2026-10-23

### Added

- Builder collections show each entry's Builder status (Published, Draft, or Unpublished changes) in the table, board, and page info.

### Improved

- A folded comment stack's new front card now comes up over the old one, and an opened stack's clicked comment sits level with its text

### Fixed

- A comment on a video now stays attached to that video, sits beside it in the margin, and opens it when clicked, instead of showing Highlight unavailable.
- A local-folder sync no longer overwrites an edit saved while it runs or leaves that edit out of a conflict it reports, and a file that comes back to the folder no longer offers to unlink its page.
- Public pages show each block's name while the page is still loading, instead of the block's source.
- Pushing a Builder update from a large collection now ends on Pushed instead of Checked and Ready to send to Builder.
- You can comment on text selected across paragraphs and other blocks, and its quote reads with a space where the blocks meet.

## 2026-10-22

### Added

- Outside assistants can open shareable local-file copies in Content, with approval before creating or refreshing the copy.
- Collection filters add does not contain, starts with, ends with, on or before, and on or after. Date filters can use relative days like today, and is within picks a range the way Notion does, such as the past 2 weeks or this month. A date without a time now counts as the whole day, so "on or before today" keeps rows from later today.
- Blocks with several comment threads fold into one stack in the margin, which opens in place when you click it or a highlight

### Improved

- Shareable local-file copies open inline with document editing and sharing controls in compatible agent hosts.
- Approval links from a connected agent, such as Claude Code, now open the review inside the app, in its own theme.
- Tables get Header row, Header column and Fit to width in their block menu, colours for rows and columns, and menus that close the moment you press Escape.
- The block menu turns a block into another kind, colours it and comments on it, filters as you type, and shows each action’s shortcut. It says why a locked block can’t be duplicated or deleted, and a click beside the page lets go of a selected block.
- A big GitHub folder fills its collection much faster, and keeps filling while the collection is open rather than waiting for the next background sync
- Collections with large select or multi-select properties open faster and use less memory, because each property definition is sent once instead of with every row
- Pressing Escape while writing a comment, reply or edit cancels it, and asks first if you've written something.
- A collection linked to a big GitHub folder fills faster, and pushes to other linked collections aren't held up while it does
- Accept remaining and Reject remaining show the result for every suggested edit at once
- Accepting a group of suggested edits saves faster and adds one page version

### Fixed

- Pages using the live copy keep unsent edits through a refresh, closed tab, or lost connection.
- A comment on the start of a block no longer highlights blocks added just above it.
- Saving a Builder entry from Content no longer snaps back on the next refresh, and draft entries get a plain save that Builder shows right away.
- The Page stays editable while Accept, Reject, Accept remaining, and Reject remaining save, and a failed save returns only that decision to pending
- A GitHub folder sync keeps going when file storage fails, filling pages without their images and adding them on a later sync
- Opening a page no longer saves an edit again after another open tab's save already stored it.
- Changes made from a menu or popover, such as an image's alt text, are always saved.
- Agents can read saved page titles and text after an unrelated icon change fails.
- Text an agent writes inside a callout, column or synced block without indenting it now shows on the page and survives your edits.

## 2026-10-21

### Added

- Agents' suggested edits show inline in MCP Apps hosts like Claude and ChatGPT, where you can accept or reject them
- The Comments panel is now **Discussion**: comment on a whole page without selecting text, and sort and filter every comment on the page by status, type, what it points at, or who wrote it
- List rows can show the first lines of each page under its title: pick **Page text** for Line 2

### Improved

- Suggested edits show an agent's whole reason: open a group to read past the first two lines, and lone edits show the reason above the change

### Fixed

- Undoing a slash command now turns the block back in one step, keeps its text, and leaves the caret where it was
- Blocks fields keep unconfirmed saves visible, and agent reads handle changing collection fields and older editors reliably
- Compact HTML table row groups keep their cells, and unsupported block colors are reported during Markdown checks.
- Suggestions keep refusing unmatched emphasis in stored Markdown
- Organization favorites include documents shared with the current member

## 2026-10-20

### Improved

- The advanced filter and each filter group inside it have their own And/Or, so a view can match rows like "Status is Done and (Owner is me or Owner is empty)".

### Fixed

- Suggested edits that add, remove, split, or merge paragraphs, line breaks, and list items now show where the break goes and save as one clear suggestion
- Builder content sync keeps read and write status accurate when API responses fail.
- HTML table cells preserve a trailing backslash when opening Markdown.
- Preserve empty paragraph colors and refuse unsupported inline image and oversized math formatting before content is stored.

## 2026-10-19

### Added

- List rows can be customized: start from a preset like **Checklist**, then choose what shows before, under, and after each title

### Improved

- You can comment on text in any Blocks field tab; each tab shows its open comments, and the Comments panel groups and filters them by tab
- Database views can filter one property more than once, number filters add ≥ and ≤, and filter chips name their operator, like "Status: is not done".

### Fixed

- Fresh document reads require confirmation from every open editor before returning saved content.
- List views no longer run off the side of the screen on phones
- Edits made from a block's menu or a table's row and column menus, such as deleting a table, adding a row or turning off the header row, are now saved instead of coming back after a reload
- Starting a comment puts the cursor in the comment box, ready to type.
- Table row and column options now appear for the row or column under the pointer, Escape selects the cell before leaving the editor, wide tables keep their add-column control on screen on phones, and a tap near a table's edge on a touch screen edits the cell there instead of adding a row or column

### Changed

- Apps no longer keep server functions and databases warm by default; set `AGENT_NATIVE_ENABLE_KEEP_WARM=1` to opt in.

## 2026-10-18

### Added

- Fill a collection from a GitHub folder through its Sources settings, which an empty collection links to from under its title and which say up front when GitHub can't link and what to do instead. A short preview comes before linking, the collection shows where its pages come from and when they last updated, with a link back to its folder in Sources, and unlinking asks first
- Connected AI assistants can make a collection from a GitHub folder, or link an empty one: each Markdown file becomes a view-only page, and a sync brings in the latest pushes
- Make a collection from a GitHub folder in the sidebar's New menu, or fill an empty one from its Sources settings, which say up front when GitHub can't link and what to do instead. A short preview comes before linking, the collection shows where its pages come from and when they last updated, and unlinking asks first
- Connected AI assistants can link a new collection to a GitHub folder: each Markdown file becomes a view-only page, and a sync brings in the latest pushes

### Improved

- Collections linked to a GitHub folder bring in pushes on their own within about a minute, and open pages update in place for everyone reading them
- Collection pages with more than one Blocks field show each field as a tab you can rename or delete
- Block text and background colors use Content's own palette, and colored backgrounds are now readable in dark mode

### Fixed

- Blocks fields preserve literal whitespace and support hosted agent reads and edits
- Renaming a Blocks field from a collection's column menu saves the new name again
- Word counts can save open Blocks fields before counting on hosted deployments

## 2026-10-17

### Improved

- Connected AI assistants can read a page with the edits still open in your editor

### Fixed

- Builder Content avoids retrying a write when Builder accepted it but the response could not be saved.
- Agents reading a page you have open no longer wait or fail when your edits are already saved

## 2026-10-16

### Improved

- Opening a page you can edit no longer rebuilds its editor once the live copy connects, so the page holds still and keeps your scroll position.

### Fixed

- Accepting a suggestion on a Page that changed since it was suggested no longer shows "Something went wrong"
- A page open in a tab that shows it's in the trash reopens within seconds when someone restores it.
- A page restored from Trash returns to its place in its collection, and edits to a page in Trash are refused
- Agent-written Markdown keeps nested lists indented with spaces, underscore bold and italics, and escaped punctuation
- Pages moved or imported at the same time can no longer end up under their own sub-pages, under a page in Trash, or with stale sharing
- Re-importing a Markdown export of a page brings it back as it was, without reporting it as lost, and the import report names any other page fields it leaves out.
- Saving a page or restoring one of its versions no longer fails when the page is restored or moved to Trash at the same moment, and a page in Trash can't be saved over
- Opening a page in a new tab while another tab is still saving no longer sends a second save or files a copy to History.
- Typing steadily in one tab no longer makes another open tab show "This page changed elsewhere" after its edits saved.
- Reopening a page after someone else renamed it no longer adds a copy of your edits to Version History

## 2026-10-15

### Fixed

- The comment @ menu lists each AI model once, instead of once per provider when Builder.io and a provider key are both connected.

## 2026-10-12

### Improved

- Pages open faster in a fresh browser

## 2026-10-11

### Improved

- Comment mentions of people and agents now stay as avatar and logo chips after sending, hovering a mention or author shows who it is, including an AI author's model, effort, and run, and someone newly mentioned in an edit gets an email
- AI comments use the dedicated agent icon for the author fallback and send control.

### Fixed

- Share and copy buttons stay the same height in the editor

## 2026-10-10

### Improved

- ChatGPT and Codex widgets use the app's standard document layout, with a normal-size Share button.
- The ChatGPT and Codex widget no longer pins a formatting toolbar to the top of the page; formatting appears on a text selection and from the slash menu, as in the app.

### Fixed

- Accepting a suggested edit in a comment thread no longer shows a false save error or briefly loses the thread's highlight, and the Comment tooltip and Cancel button display correctly.
- Content keeps acknowledged edits when a stale collaborator snapshot arrives
- The Share and Copy link actions are clearly separated in the document toolbar.

## 2026-10-09

### Added

- AI suggestions from a comment now appear in that comment thread, where accepting or rejecting them leaves the thread open, and replying to the AI there revises the suggestion
- ChatGPT and Codex widgets show the document's top bar with a working Share button and the full formatting toolbar for bold, italic, headings, lists, links, and undo.

### Improved

- Pages open faster and recover more reliably from loading failures.
- Format Content documents directly in ChatGPT widgets
- Pages without a collection open faster.

### Fixed

- Content widget documents remain editable after reopening a chat.
- Document icons save when edited from a ChatGPT widget.

## 2026-10-08

### Added

- Agents can update page and database descriptions and read their full saved guidance.

### Improved

- The Content editor fits ChatGPT's panel sizes and supports direct edits to documents and database rows in the widget.
- Edits an agent makes now show up in an open page about two seconds sooner when you aren't typing.

### Fixed

- Collection rows remain readable through MCP even when descriptions and saved views are long
- New blank documents open ready to edit without an unrelated collection prompt.
- The sidebar hides empty Pinned sections and aligns the workspace selector and search with the navigation sections.
- Unsaved edits stay attached to the latest title when another tab renames a page

## 2026-10-07

### Improved

- Documents opened in a chat side pane now fill the whole pane, with no sidebar, menu, or toolbar above the page.

### Fixed

- A page moved to Trash now shows as trashed for everyone who has it open, without a reload.
- Keep the latest peer title with an unsaved page recovery draft.
- ChatGPT widgets identify a stalled Content editor instead of keeping its body skeleton onscreen.
- ChatGPT widgets open document content without a cookie session
- Content documents now open in ChatGPT widgets with their full body
- Text two people type at the same spot now reaches the saved page for both of them, so readers and agents see it
- ChatGPT widget previews show saved document bodies without a Content session.
- Documents opened in ChatGPT show their saved content right away.
- ChatGPT widgets show saved document bodies in read-only mode without a Content session.
- Fixed Content pages that opened to an error in ChatGPT widgets

## 2026-10-06

### Added

- Import Markdown files as pages from the page menu or by dropping them on a page, with a preview of anything that won't come across and one-click undo
- External agents can now move a page and its sub-pages to recoverable Trash, list Trash, and restore it through Content's MCP tools.

### Improved

- Opening Content from Home shows your last page sooner
- Pages you open from Home appear without waiting on the unsaved-draft check
- ChatGPT can open Content document and database editors in the existing workspace, and document links use the right label.

### Fixed

- Connecting Notion no longer leaves its used authorization code in the address bar.
- Documents and databases opened from ChatGPT load in the Content editor without a separate sign-in.
- ChatGPT Content widgets load database views correctly.
- Reopening a ChatGPT Content widget restores the editor for its saved document or collection.
- Content preserves collaborator renames when a save is delayed
- Filtered collection views work after you reopen the ChatGPT app.
- Generated documents from ChatGPT open in the full Content editor.
- Keep adopted collaborator titles when recovering an unsaved page
- Keep collaborator title recovery aligned across rapid renames and local journal failures
- Page recovery keeps local title edits when a collaborator renames the page.
- Preserve the editor's authored base until external edits reach the editor, and hold database saves when collaboration delivery is pending
- Sign-in pages show the ocean wave without a fallback flash and keep it clear of the marketing copy.

## 2026-10-05

### Added

- The Share dialog's Agents tab can add Content to Cursor or VS Code in one click, so an agent there can read the page you share

### Improved

- A page opened from a link or a refresh starts loading sooner
- On phones, a collection's sort and filter chips stay on one line you can swipe, so the table no longer jumps when they load
- Commenting on text you suggested now replies on that suggestion instead of leaving a comment that loses its place.
- Collection pages keep selected rows visible through failed refreshes, and review space stays in place while comments refresh.

### Fixed

- Content keeps its text column readable as panels open; sharing and keyboard focus remain available when toolbar controls fold or panels move.
- A paragraph suggested just before a heading, list, quote, or code block now shows as a suggestion.
- Accepting a suggestion whose surrounding text changed now says so and keeps it pending, and separately saved suggestions on the same line now all land.
- Agent links copied from a document are shorter, so Claude can fetch them without hitting its URL length limit.
- Editing a page an agent wrote in two tabs no longer drops one tab's words or files them in Version History.
- Long comments now scroll inside their card instead of jumping the page or running off the screen
- Refreshing a page after a save failed no longer asks which of two identical versions to keep.
- Sign-in and signup pages now share the animated Agent-Native wave.
- Suggested edits now save as you type, so they no longer disappear when you stay in Suggesting mode.
- Suggested edits that rewrite a phrase show as one replacement instead of scattered letters
- Suggesting mode now stays on until you switch it off, a reload reopens the page in the mode you left it in, and a change from another tab or an agent while you suggest no longer turns your suggestions into direct page edits.
- Typing in two tabs on one page no longer shows "This page changed elsewhere" when the tabs' edits merge cleanly.
- Typing in two tabs on one page, or switching between them, no longer loses or doubles words.
- Collection view context now survives quick page changes when the saved summary fits.
- Exact saved-view links keep the collection retry available when rows fail to load
- Expanding a Files folder now shares one navigation read across open branches, and legacy owner shares retain their row controls.
- Files navigation retries temporary failures consistently
- Shared page owners keep edit and manage controls in Files, and newly opened folders populate faster.
- Tagging an AI in a comment works again instead of failing right away with "AI request failed".
- The home loading shell keeps the layout of your last opened page.
- Typing `>` and a space, or inserting a toggle or callout, no longer freezes and crashes the page on a Mac.

## 2026-10-03

### Fixed

- A malformed Lab preference no longer blocks unrelated editor commands.

## 2026-10-02

### Added

- You and agents can now suggest edits to the text inside tables, callouts, toggles, and columns, including new paragraphs in callouts, toggles, and columns, while their rows, icons, and titles stay as they are.
- You can now request access to a page you don't have access to, with an optional note. The owner gets a notification and an email, and can allow you with the role they choose or decline, from the request link or the page's Share dialog. Once they allow it, the page opens for you without a reload.

### Improved

- The sidebar, comments and agent panel share the window: the sidebar folds to a rail, then a drawer, before the page or an open comments list runs out of room, comments stay beside the text instead of covering it or the agent panel, and the header keeps the page title readable
- A page link you can't open now says whether the page exists. "You don't have access to this page" means it does and hasn't been shared with you; "This page doesn't exist" means there's nothing there. If you could open a page that's in the trash, its link says so, with Restore when you're allowed to restore it.
- Collections fit phones, tablets, and open side panels: view tabs use the full width, narrow column headers stay readable, and a long press selects rows on touch screens
- After a refresh, the Files sidebar shows the open page's folders in one load instead of one level at a time
- Builder.io setup instructions now use consistent action language across editor workflows.
- Large collections open faster
- Pages with open comments and collections with sorted or filtered views no longer jump while they load

### Fixed

- Comment and suggestion headers keep the author's name and time readable in narrow columns
- While you suggest edits, images and other blocks that suggestions don't support yet are read-only, and an agent that tries to suggest a change to one gets a clear message instead of "Internal server error".
- A page link you can't open now says so, with the account you're signed in as, instead of opening another page. People who can open a private share link no longer see "This document is private" first.
- Comment edits and deletions now refresh collaborators with the document open.
- Pages stay inside the window at every width: long inline code and links wrap, and wide tables scroll inside their own frame instead of crushing their columns
- Suggest edits works on pages written by agents, including pages with Markdown tables, instead of refusing to start or rejecting each edit; suggestions inside a table cell are still not supported
- While you suggest edits, tables and other blocks that suggestions don't support yet are read-only, and an agent that tries to suggest a change inside one gets a clear message instead of "Internal server error".

## 2026-10-01

### Improved

- Home opens the page you were last on sooner
- Pages and the sidebar load in place instead of jumping around

### Fixed

- Fixed Content's ChatGPT connector guidance so it refers only to available actions.
- Accepting or rejecting suggested edits keeps desktop comments in place without opening an extra panel.
- Suggested edits stay visible across paragraphs, and Suggesting opens without false formatting warnings.
- Suggestion retries keep desktop comments open and failed decisions restore each draft change only once.
- Suggested edits replace whole words on pages with bold, italic, code, or links, so a changed date reads as one word instead of scattered letters
- Accepted suggestions stay visible once after another person edits the page, and reviewing your amended suggestion no longer shows a false conflict.
- The editor no longer shifts focus to another document when you switch away from suggested edits.

## 2026-09-30

### Added

- Connect ChatGPT to draft documents and organize workspace records in Content.

### Improved

- Search stays fast in large workspaces and finds parts of code names and links, plus Japanese, Chinese, and Korean text.

### Fixed

- Pending suggested edits keep their highlights when nearby edits are accepted
- Recent page icons update immediately when changed or removed
- Suggestion review controls remain reachable beside long author names.
- Chat stays ready for your next draft while a message is being sent.
- Page edits and comments save reliably

### Changed

- Search matches page text from the start of each word. Titles and descriptions still match anywhere.

## 2026-09-29

### Added

- Connected agents can give up to 250 collection rows different values, such as a new rank for each row, in one atomic call.

### Improved

- Content search ranks similar titles faster.
- Content block prompts stay editable while AI setup completes.
- Related pages can be loaded past the first 25 results

### Fixed

- Suggested edits work on pages created through MCP that have blank lines between paragraphs or a dollar sign
- Chat prompts clear immediately while the assistant thinks.
- Duplicated rows and restored document versions keep collaborators' uploaded icons.
- Text typed just before leaving a page and coming back is no longer lost or reported as a failed save
- Inline prompts no longer show temporary status rows.
- Sent chat prompts clear immediately, while reply progress appears in the conversation.

## 2026-09-28

### Added

- Link rows across collections with relation properties

## 2026-09-26

### Improved

- Command search now shows matching titles instantly from documents already loaded in the sidebar, filling in richer results as the server responds.

### Fixed

- An empty Recent list now loads without an error after first run.

## 2026-09-25

### Added

- Ask the agent to turn comment, reply, and mention emails on or off.
- Chat messages can be reverted to their autosaved version, including a shortcut to restore the start of a chat.

### Improved

- Suggested edits now highlight only the changed words and punctuation. Related edits appear together, with controls to review each edit or the whole proposal.

## 2026-09-24

### Fixed

- Suggest edits on pages inside collections, with the same review flow as other pages.

## 2026-09-23

### Added

- Every page in the sidebar now has a "…" menu to rename, duplicate, move, copy its link, open it in a new tab, or move it to Trash, and it shows who last edited the page. Duplicate copies sub-pages too, and Move can take a page and its sub-pages to another workspace after warning you that its sharing will change.

### Improved

- The sidebar is easier to scan: the page you're on is highlighted wherever it appears, nested pages show guide lines and Trash stays in reach below the page list.

### Fixed

- Edits to different parts of a page from multiple tabs save together without asking you to choose a version.
- Tables inserted in the visual editor now let you resize columns.
- Markdown tables with aligned columns now open as editable tables in pages, keeping column alignment and all cell content.
- The Trash view no longer highlights a document that is not in Trash.

## 2026-09-22

### Fixed

- Comments, replies, and suggested-edit decisions now appear immediately without leaving duplicate text in the composer while they save.

## 2026-09-21

### Added

- Choose Tabler icons, any emoji, or uploaded images for pages, collections, properties, views, callouts, and workspaces.

### Improved

- Search now ranks exact and partial title matches above incidental matches in document bodies.

## 2026-09-18

### Improved

- Mention a connected AI model in a comment, choose how it should respond, and keep the work in that thread.

## 2026-09-16

### Fixed

- Content now combines non-overlapping edits from another tab or agent automatically, while recovery choices stay attached to the exact draft and saved page version you reviewed.

## 2026-09-15

### Fixed

- Google sign-in and Notion connections now open reliably in embedded browsers

## 2026-09-14

### Added

- Ask AI conversations now stay with the comment that started them, with inline progress, replies, recovery, and an explicit option to open the full conversation.

### Improved

- Trash now uses table-native metadata filters to find nested Pages, preview their content, and empty reviewed scopes with progress that survives navigation.
- Search is now available from the Content sidebar, with clearer date filters and keyboard-friendly calendar navigation.

### Fixed

- Pages created in agent conversations now appear in navigation and open when they are ready.
- Cmd+K now opens the command menu while writing in a page.
- The block drag-handle menu now always opens beside the block instead of sometimes jumping to the corner of the window.
- Pasting a checklist from Notion or GitHub now keeps its checkboxes instead of turning into plain bullets.
- Asking the agent about Notion no longer reports "not connected" when the Notion MCP server is connected — it now names the account connection and the MCP connection separately.

## 2026-09-13

### Fixed

- Tables now export as real tables. Downloading a page as PDF or HTML keeps rows, columns, header rows, header columns, and cell line breaks instead of flattening the table into plain text. Callouts, toggles, and column layouts survive the same export path, and printed tables repeat their header row across page breaks.
- Suggestion previews and highlights stay aligned when editing text near lists.

## 2026-09-12

### Improved

- Search with quoted phrases, exclusions, OR, and intitle: operators, search all workspaces, pick a modified date from the calendar, and see snippets anchored at the matching sentence deep inside long pages.

### Fixed

- Setting up Notion from a document now opens the Integrations settings, where Notion can actually be connected.

### Changed

- Databases are now called **collections** across Content — same pages, views, and sharing, friendlier name.

## 2026-09-10

### Fixed

- Opening a page link your account cannot read now lands on a page you can open and says why, instead of stopping on a "Document unavailable" screen — so a brand-new account no longer arrives on a dead end after signing up.

## 2026-09-09

### Added

- Connected agents can set up ordinary databases, configure fields and table views, and recover them from Trash with verified results.

### Improved

- Search pages and databases with scoped filters, result previews, and keyboard navigation across result pages.

### Fixed

- Sidebar Search opens the command picker, icon controls have accessible names, and the sidebar can be resized with the keyboard.
- First title edits no longer hit a stale-version conflict, open databases recover after agent Trash and restore actions, and database settings preserve keyboard focus when closing or returning to Add property. Source-managed database fields stay read-only in tables, page property editors, and agent actions, while local fields remain editable. Property editors stay inside mobile Info so edits can be saved without closing the panel.
- Remote collaborator cursors in the document editor now stay compact above the text instead of expanding into full-width color bars.

## 2026-09-03

### Fixed

- Database records can be added even when older rows use legacy positions.

## 2026-08-28

### Fixed

- Builder Publish connections made in Settings can now discover, attach, and refresh read-only database sources without separate legacy keys or Builder write access.
- Delegated Content requests now stay on Content's own actions for every authorized caller, including managed Slack channels.

## 2026-08-26

### Fixed

- Shared pages now show retryable load failures instead of leaving their content indefinitely loading.

## 2026-08-24

### Fixed

- Database columns keep their chosen order across reloads, visibility changes, and newly added fields

## 2026-08-22

### Fixed

- Code and code-tabs blocks inserted from the slash menu no longer get stuck on "Loading…"
- The sidebar page tree no longer flashes empty for a moment after creating a new page

## 2026-08-18

### Added

- Database exports can be configured and downloaded as CSV

## 2026-08-14

### Fixed

- Images fill the page width by default and remain visible when more images are added
- Images inserted from the slash command stay saved after upload
- SVG files can be selected reliably from the image picker

## 2026-08-13

### Fixed

- Blocks field conflicts now keep the newer saved version visible instead of leaving a rejected edit on screen

## 2026-08-12

### Improved

- Toggle blocks now follow Notion-style Enter and Shift-Tab behavior while preserving summaries and nested paragraphs.
- Shared Content documents now keep viewers read-only and let commenters add comments without editing the document.

### Fixed

- Image uploads now confirm the image can be displayed before reporting success

## 2026-08-11

### Improved

- Content opens your last page on return and gives new users a private welcome page.

### Fixed

- Chrome no longer offers to install Content as a desktop app.
- Content mutations delegated from verified Slack DMs now use the member's exact Personal scope and return verified row receipts.

## 2026-08-10

### Added

- Agents can safely insert, update, upsert, delete, and reorder one stable block in a database Blocks field.

### Improved

- Database Blocks fields now keep logical block identity through editing, reordering, deletion recovery, and reloads
- Database row actions now validate exact schemas and safe retries before changing data.

For the full list of updates, see the [changelog folder](./changelog/).
