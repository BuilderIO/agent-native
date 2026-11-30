---
record_type: "capability"
spec_version: 2
id: "content.comment.page-owned"
name: "Comments"
user_promise: "Threaded Comments stay owned by a Page while pointing at precise Blocks, one Property value, or the whole Page."
primary_user_job: "Give exact feedback that remains intelligible after the document changes or appears elsewhere."
kind: "primitive"
state: "approved_shape"
publicness: "public"
availability: "universal"
dependencies: ["content.object.page", "content.object.blocks-field"]
related_features: ["content.feature.collaborate-in-context"]
roadmap_boundary: "feature"
acceptance_summary: "Comments preserve authoritative Page context, thread identity, rich body, precise historical Block anchors, access, and resolution across references, embeds, edits, and deletion."
proof_requirements:
  [
    "Page-owned thread and multi-Block anchor identity",
    "Anchor repair and historical target behavior after edits/deletion",
    "Access, mentions, replies, resolution, and notification behavior",
    "Shared Action/UI, embed/reference, concurrency, and recovery tests",
  ]
evidence: []
superseded_by: null
last_reviewed: "2026-11-11"
---

# Comments

## Why this exists

Feedback should remain attached to the sentence, image, or Block it concerns, even when the work is embedded in another place. Otherwise discussion becomes a trail of vague ghosts.

## Example workflow

A reviewer comments on two Blocks in a brief, replies with a Page reference, and resolves the thread after revision. Later the brief is embedded elsewhere; the comment still opens under the original Page context and its historical target.

## Product contract

- A Comment thread is owned by one Page and may target one or several Blocks or ranges in its Blocks fields. A thread with no quoted text, no Block, and no Property is a page comment about the whole Page. It is in no Blocks-field tab, so it never counts toward a tab's open comments, and a new thread in a tab must quote text from it or point at one of its videos. Where Discussion groups or filters by tab, page comments sit with the page body, as Property comments do; every thread, page comments included, lives in the Page's Discussion (`content.discussion.page`).
- A thread can point at a whole video instead of text. Each video keeps a stable id in the saved body, so the thread follows it through edits, moves, undo, and reload, and a copy pasted in the editor gets an id of its own. The thread records the id, not a quote, and shows the video's name in the reader's language. Its margin card sits beside the video and shares a stack with text threads in the same Block; clicking the card scrolls to the video and marks it. Once the video is deleted, the thread says its highlight is unavailable rather than moving to another video. A thread from before videos had ids quoted only the word "Video": it points at the Page's video when the Page has exactly one, and with more, nothing says which, so it keeps reading as quoted text. An agent, or any caller but the live editor, starts one with `add-comment` and the id saved in the video's tag, and `list-comments` returns it; a video saved without an id needs one written with `edit-document` first, since the id it goes by until then can pass to another video with the same source. It never goes by an id another video saved, so a video added above one doesn't take that one's thread. A new thread on text keeps the text around its quote, so it never reads as one of those older video threads; a quote the Page or tab doesn't have is refused rather than saved without it, unless it comes from the live editor, which can be ahead of the save. Clicking or resting on the video opens or fronts its thread, as on a highlight. Anyone who can comment can start a video thread, including a reader who can't edit: they see only the video's Comment control, on a video that goes by an id, and their tab posts that id without writing it. No edit gives two videos one id: `edit-document`, `update-document`, `set-document-property`, the database block actions and row migrations refuse a write that would give a second video an id the page already uses, whoever sends it, and a suggestion can't change a video at all. `create-document` and form submissions don't check, since a new Page or row has no thread on a video yet, so `duplicate-page`, clones, a recovery draft saved as a separate Page and a submitted form keep the ids they're given. `restore-document-version` and file syncs bring a pair in as it is. A copy pasted in the editor gets its own id, even of a video that shares one, and when two videos do share one, a thread on it shows on neither rather than on whichever comes first, and no one can start a new one on it, until one of them gets a new id; commenting on one gives it its own.
- A person can also start a thread on a whole image or audio clip from its Comment button. The thread shows the word Image or Audio in the reader's language, and its card and mark behave as a video thread's do. An image or audio clip has no id saved in the page: it goes by one derived from its file and how many copies of that file come before it, so replacing the file, or adding or removing a copy of it above, leaves the thread on no block or on whichever copy now has the id. An agent can't start one, since the page has no id for it to name; it quotes text beside the block instead.
- A Clip placed in a Page, while the `content.clip-embed` flag is on, is the exception to Page ownership: its comments live in Clips, so every Page holding the Clip shows the same ones and a duplicated Page shares them. Each open thread on the Clip is its own card in the Page's margin beside the Clip, reading the moment of the video it is at, and the Clip's threads stack as a Block's do, except that a folded Clip stack shows the thread the playhead last passed. Clicking a card moves the video to its moment; clicking a marker on the video's scrubber opens its card. The player's Comment button pauses the video and opens a composer that shows that moment before anything is typed; a posted thread shows at once as a card and a marker, and is taken back if Clips refuses it. Replies and Resolve are saved in Clips, which lets a thread's author and the Clip's editors resolve it; a resolved Clip thread leaves the margin. When the Clip's comments are off, there is no Comment button and only the Clip's owner sees its comments. A signed-out reader of a public Page sees them as the scrubber's markers and never comments. Clip threads take no mentions or Ask AI, and the Discussion panel doesn't list them. Agents use `list-clip-comments`, `add-clip-comment`, and `resolve-clip-comment`, which check Page access before asking Clips.
- A thread on a Collection row can instead target one Property value, such as Status or a date. It records the Property's name and the value it had when the thread started. Relations, rollups, and formulas are the exception: what they show depends on who is reading, so the thread records no value and each reader sees their own current one. Once a recorded value changes, the thread shows what it was; once the Property is deleted, the thread says so. It never moves itself onto the newer value. A Property thread has no quoted text, and replies follow the ordinary thread rules.
- A Collection table shows how many open threads each row has, and marks each cell whose Property has an open thread. The row's count opens the row's Discussion. A cell's marker opens a card on the cell with that Property's open threads, where they can be read, replied to, and resolved without leaving the table, and the card can open the row at any of them. Any cell also offers a Comment button to anyone who can comment on the row, which starts a thread on its Property in the same card; on touch screens, where nothing hovers, the button shows on a selected row and starts the thread in the row's peek, or on the row's full page when the Collection opens rows as pages. Counts include only rows the viewer can read, so a row they cannot open adds nothing. One Action reads every open thread in a Collection, with each thread's row and target, so an agent need not read row by row.
- On a row's Page, Info keeps a Property's threads with the Property. Its count of open threads sits at the end of the Property's name and opens or closes those threads right under its row, where they can be read, replied to, and resolved; one Property's threads show at a time. With none open, a Comment button appears after half a second's hover and starts a thread there. Info stays open throughout. A new Comment stays under its row until it is posted or cancelled, and if Info closes with words in it, it waits there rather than moving beside the Page. One is written at a time: with words in one, under another Property or beside the Page's text, Comment on a Property goes back to it, opening a folded line that holds it. Starting a Comment on the Page's text, a block or a Clip brings back one waiting under a Property the same way, opening Info, and opening a suggested edit, by selecting it or from a link, leaves it there. If its Property is deleted meanwhile, the next new Comment replaces it. If the Page's Properties can't be read, Info keeps it in view below the error, named by its Property. Someone who can't manage the schema still finds a hidden Property under the line of more Properties while a Comment on it is written or its threads are open. A link that starts a Comment on a Property opens Info with it under the row.
- In a Page's comment margin, a Block with two or more open threads folds into one stack. It shows the thread last clicked or rested on, else the one with the newest comment, with its reply count and the other threads' authors. Clicking the stack, or any highlight in the Block, opens it in place on that thread; Collapse or a click elsewhere folds it with that thread in front, and only one stack is open at a time. The thread opened on, or a new comment's draft, sits level with its text, with the threads before it above it when they fit and after it when they don't, so the stack's Collapse row stays in reach. When another thread comes to a folded stack's front, its card comes up over the one it replaces, and the stack keeps its size. A new comment on a folded stack opens on top of it without opening it, and once posted it is the stack's front. Cards that would pile up down the margin fold the same way: laid out one after another, a card that would start more than a folded stack's height below its text joins the card or stack above it, so no card or stack rests further than that below its passages, and clicking any of its highlights opens it on that thread, level with its text, without moving the page. A card stays folded until it would rest well nearer its text, so a reflow doesn't fold and unfold it by turns. Deleting the thread opened in a stack opens the next one in its place, as resolving it does, and Escape folds the stack with focus on it. Each Blocks-field tab keeps its own stacks; Property threads, page comments, suggested edits, Clip threads, the Discussion panel, and the narrow-screen popover never stack with other Blocks.
- Rich Comment bodies use the shared Blocks-field grammar; replies and mentions retain the same Page authority.
- A Comment, reply, or edit can carry up to five images (PNG, JPEG, GIF or WebP, up to 10 MB each), pasted, dropped, or picked with the composer's image button. Each shows as a thumbnail that opens full size, and text is still required. An image is private to the Page: until its Comment is sent only its uploader can load it; afterward people who can read the Page can too, until the Comment is deleted or the Page is in Trash, while the uploader keeps their own upload. A Comment takes only images its writer uploaded to that Page, and an agent can keep a Comment's images but not attach any. Without private file storage the image button is off and says why. Agents that read Comments get each image with an expiring link, and notification emails count a Comment's images instead of showing them.
- Anchors follow stable Block identity where possible and preserve historical target context after deletion rather than attaching to plausible new text.
- Resolve, reopen, edit, reply, and notification operations use shared Actions and record attributable change.
- Comments submitted through MCP or the in-app agent's Action tools retain the authenticated account as their author and separately persist their submission source. The UI and notifications identify them as posted via AI on that person's behalf; this describes submission, not a claim that AI wrote every word. Replies record their own source, edits preserve the original submission attribution, and historical comments without provenance remain unclassified.
- A structured `@AI` or connected-model mention in the Comment composer explicitly invokes AI. The inline model tile shows the selected provider and model and is where the model is changed; a Comment addresses at most one model, while people can be mentioned freely. Send offers Auto, Reply in thread, Suggest changes, or Apply changes and resolve. Auto resolves one of those three bounded intents before execution; Suggest changes uses the existing suggested-edits availability and access rules.
- A sent Comment keeps who each `@Name` means: the person's email or the agent's model, stored beside the readable text. Each one renders as the chip the composer showed, with an avatar for a person and a provider logo for an agent. Comments from before mentions carried identity, and `@` text with no stored identity, stay plain text.
- One identity card opens from a mention, an author's avatar, or an author's name. A person shows their name, email, and workspace role. An AI author shows its model, thinking effort, and when it ran, and the requester can open the agent conversation that wrote it. Effort, time, or a conversation that was never recorded shows as not recorded rather than guessed.
- Every AI request binds the authenticated requester, Page body, original root Comment and thread, submitted conversation, revision, exact agent thread and initial turn. A scoped run can use only that intent's dedicated operation; targeting and write authority do not come from chat history or model-written arguments.
- Each explicit AI Send keeps its source Comment, submitted mode, resolved intent, operation, agent thread, provider/model identity, and reasoning attempts distinct. Unrelated Page edits trigger a bounded contextual refresh or exact-target reanchor; changed feedback, ambiguous targets, and partial saves remain typed, recoverable states on the original thread.
- Comment AI runs stay out of the active chat until a person explicitly opens them. Progress and the resulting response appear on the source Comment; an AI-addressed follow-up continues that exact agent thread, while a newly requested mutation starts a separately scoped operation. Open AI conversation reveals the exact authorized session with a Comment-specific prefill.
- Reply adds an AI-attributed answer to the original thread without editing or resolving. Suggest creates a native proposal linked in both directions and reviewed as a card inside the source thread. Accepting or rejecting it decides only the proposal: the thread stays open until someone resolves it, and acceptance moves the thread's quote onto the accepted text. An AI-addressed follow-up asking for a different change posts the reply to that thread first, then adds a revised proposal there that supersedes the requester's earlier pending one from the same thread. Apply-and-resolve verifies the saved edit and unchanged source conversation before resolving; conflicts and partial success remain available for review. The resolved thread shows a bounded before/after of what changed. In the margin, about five seconds after the pointer and keyboard focus leave it, or at once on a click elsewhere, it folds into a Resolved by AI mark, which holds a few seconds and fades out; a pointer or keyboard focus on the card or mark holds it, coming back during the fade brings it back, and clicking the mark reopens the result. Done dismisses it, and the narrow-screen popover keeps it until closed. Its requester can undo the change, which reverses the exact saved edits and reopens the thread, only while the changed text is still as AI left it.
- Retrying one request recovers its retained operation and result. It does not silently replace its intent, duplicate a reply or proposal, or reapply a saved edit. Unknown historical authorship is not retrospectively labeled AI.
- References and embeds display the authoritative Page-owned thread; they do not clone or re-home it.
- A person or agent with comment access can react to a Comment or reply with one emoji at a time through the shared reaction Action. Each person reacts with a given emoji at most once, reactions inherit the Comment's access, and deleting the Comment removes them. Suggested-edit discussions present reactions the same way while keeping their own storage.

## Boundaries and non-goals

- Filtering, sorting, and the page-comment composer belong to the Discussion (`content.discussion.page`); this record covers the threads themselves.
- A comment does not create a Page, Collection membership, or independent share policy.
- This capability does not define named Version access, although Comments retain Version context.

## Acceptance stories

### React without replying

Given an open Comment, when a commenter adds 👍 twice and 🎉 once, the thread shows one 👍 and one 🎉 marked as theirs; removing 👍 leaves only 🎉, a person without comment access cannot react, and deleting the Comment removes its reactions.

### Know who a mention means

Given a Comment that mentions a teammate and Claude, when it is sent, both names render as chips with the teammate's avatar and Claude's logo, and hovering or focusing either one shows who it is. An older Comment whose `@Sam` was saved as text still reads `@Sam`. Hovering the AI reply's author shows its model, effort, and time, and its requester can open the conversation that wrote it.

### Show what you mean with a screenshot

Given a commenter who pastes a screenshot into a new thread, its thumbnail shows in the composer while it uploads, and Comment waits until it has. Once posted, the thread shows the thumbnail, and clicking it opens the image full size. The Page's owner still sees it after a reload; someone without access to the Page gets nothing from its link. A PDF, a 12 MB image, or a sixth image is refused with a notice, and the text stays. After the thread is deleted or the Page goes to Trash, the image stops loading for everyone but the commenter. An agent listing the Page's Comments gets a link that opens it.

### Comment on one Property value

Given a Collection row whose Status is Blocked, when a commenter starts a thread on Status from the row's peek, the thread reads "Status · Blocked" with no "Highlight unavailable" warning, and the Status cell in the table shows a marker that opens that thread. When Status later changes to Done, the thread reads "was Blocked"; when the Property is deleted, it reads "Status (removed)". A thread started on a Property that is not on the Page, or on a Property and quoted text at once, is rejected.

### Read a busy paragraph

Given a paragraph with five open threads and another with one, the margin shows one stack beside the first paragraph, with the newest thread in front and "+4 more", and the single thread's card unchanged beside its own paragraph. Resting the pointer on another highlight in the first paragraph brings its thread to the front. Clicking it opens the stack on that thread with a Collapse row above; Collapse folds it again with that thread still in front. Commenting on new text in that paragraph opens the composer on top of the folded stack, and the posted comment becomes its front.

### Read a page commented paragraph by paragraph

Given thirty short paragraphs that each carry a thread of long comments, the margin shows a column of folded stacks of two or three threads, each beside its paragraphs, instead of cards running thousands of pixels below the text. Clicking a paragraph opens its stack on that thread, level with the paragraph, with the Reply box focused and the page where it was; posting a reply or a new comment on a paragraph between them keeps the page still too. On a page whose cards fit beside their text, nothing folds but a paragraph's own stack.

### Comment on a video

Given a Page with a paragraph and a video, when a commenter clicks Comment on the video and posts, the margin card reads "Video" beside it with no "Highlight unavailable", and clicking the card scrolls to the video and outlines it. After a reload, or after the video moves below the paragraph, the card is still beside it. A copy of the video pasted below carries no thread. A comment on text in the same Block folds into one stack with it. An agent that reads the Page gets the video's id and can start the same kind of thread with `add-comment`.

### Comment on a moment of a Clip

Given a Page with a Clip whose video has two open comments at 0:04 and 0:09, the margin shows one stack beside the Clip that reads "At 0:04" while the video is before 0:09 and "At 0:09" once it plays past it. Clicking a card moves the video to its moment. Pausing at 0:06 and choosing Comment opens a composer reading "At 0:06"; once posted, a card and a scrubber marker appear at once, and the comment is saved in Clips. When Clips refuses it, both go away and the draft comes back. Replying or resolving from the card goes to Clips. With the Clip's comments turned off, a reader who doesn't own the Clip sees no comments and no Comment button.

### Comment across paragraphs

Given a selection from the end of one paragraph into the start of the next, when a commenter chooses Comment, the composer accepts the comment and posts one thread whose highlight covers the selected text in both paragraphs. After a reload the highlight still covers both parts, and where the thread's quote shows, it reads with a space where the paragraphs meet.

### Comment on a cell from the table

Given a Collection table and a commenter who cannot edit its rows, when they hover a row's Due cell, a Comment button appears. Posting from the card it opens starts a thread that reads "Due · Nov 2, 2026" without opening the row, and the cell then shows a marker and the row's count goes up. Clicking the marker reopens the card on that thread, where it can be answered, and Open row opens the row's peek on it. When an editor resolves the thread from the same card, the marker and the count clear, and an editor who clicks the cell itself still edits its value.

### See open Comments from a Collection

Given a Collection where one row has two open threads and a private row has one, a viewer who can read every row but the private one sees "2" beside the first row's name and no count on the private row. Clicking the count opens that row's peek with its Discussion showing. Resolving the last open thread clears the count. An agent listing the Collection's Comments in one call gets the same threads, each naming its row and target, and nothing from the private row.

### Preserve a deleted anchor

Given a Comment on a Block range, when the range and Block are deleted, then the Comment remains resolvable and opens authorized historical context instead of moving to a new nearby range.

### Keep one authoritative thread across an embed

Given a Page with a Comment thread is referenced or embedded elsewhere, when a viewer opens the thread from either occurrence, then they see the same Page-owned thread and access decision.

### Keep concurrent AI work attached to its source

Given AI is mentioned in two Comments while the Page is also edited, when both operations reason and commit, then each uses a distinct operation and agent thread, preserves its submitted mode and resolved intent, tolerates unrelated changes, and leaves any true source or target conflict open with a typed recovery state.

### Choose how AI handles feedback

Given an open Page-body Comment and an unfinished human reply, inserting or removing the AI mention tile preserves the draft and dispatches nothing. AI Send with Reply adds one AI answer to that same thread. Suggest creates a reviewable proposal without changing accepted text. Only Apply changes and resolve may change accepted text and resolve, and only after both the saved revision and original feedback have been checked. Auto must first persist a finite resolved intent and then obey the same boundaries.

### Review an applied AI change

Given AI applied and resolved a Comment while the Page is open, the thread stays beside the changed text with what it replaced, Undo, and Done while the pointer or keyboard focus is on it. About five seconds after both leave, it folds into a Resolved by AI mark without a click, and the mark fades away; resting the pointer on the mark while it fades brings it back, and clicking it reopens the result with Undo. Undo restores the original text and reopens the thread; if the changed text was edited since, Undo changes nothing and says why.

### Recover partial AI work

Given an edit was saved but its receipt or resolution failed, reopening the Page exposes that partial result. Retrying the same request reuses the saved edit receipt and attempts only unfinished work. If the Page or feedback changed in the meantime, the thread stays open for review.

## Current evidence

`document_comments` schema and editor Comment UI/actions provide anchored threaded-comment substrate. Stable multi-Block anchors, rich universal fields, historical repair, and embed authority are not fully proven; this remains `approved_shape`.

The anchored editor workflow includes document-session drafts, author text editing,
readable resolved conversations, and optimistic comment mutations with scoped
refreshes. Behavioral coverage lives in `CommentsSidebar.interaction.test.tsx`,
`comment-drafts.test.tsx`, `DocumentEditor.layout.test.ts`,
`use-comments.mutations.test.ts`, and `update-comment.test.ts`. These cover draft
retention, responsive sizing, failed and overlapping mutations, and existing
commenter/editor access. They do not establish the broader multi-Block,
historical-deletion, notification, or embed contracts above.

The action/runtime substrate now persists isolated Comment AI operations and
attempt-specific Page and discussion bases. Database-backed concurrency coverage
proves distinct operations across Comments, one active operation per source
Comment across simultaneous starts, bounded reply refresh, disjoint apply commits,
typed overlapping-target and discussion conflicts, idempotent receipts, lifecycle
status reconciliation, and agent model attribution. The editor now starts these
sessions without changing the active chat, keeps per-Comment progress and recovery
state, renders attributed replies on the source thread, and allows an explicit
same-thread continuation or handoff. Live local acceptance proved distinct hidden
threads, concurrent loading, unchanged navigation, fresh retry identity, and
recoverable failure UI; a successful model/tool completion and inline continuation
remain required integration proof.

A Comment AI proposal now renders in its source thread in place of the receipt reply, with Accept and Reject, and leaves the margin. `thread-suggestions.test.ts` covers thread grouping and receipt matching; `comment-reanchor.test.ts` covers moving the quote onto accepted text and declining to invent one across Markdown syntax. A live local run proved the full loop with a real model: comment, proposal in thread, an "actually, make it X" reply, a revised proposal superseding the first, acceptance with the thread still open and its highlight intact, then a separate resolve.

A thread can target one Property value. `content-database-comments.db.test.ts` proves the recorded name and value survive a value change, a relation's linked rows are never recorded for other readers, invalid targets are rejected, per-row and per-Property open counts follow row access and resolution, and the Collection-wide Comment read returns only readable rows. `comment-property-target.test.ts` covers how each Property type reads as text. Rich-text Property values do not yet offer a Property target; they keep body-style quoted Comments.

A Block with several open threads stacks in the margin. `comment-stacks.test.ts` covers how threads group by Block and which one fronts a stack; `CommentsSidebar.stacks.test.tsx` covers folding, hover, opening from the card or a highlight, Collapse and focus, one open stack, new comments on folded and open stacks, the opened thread sitting level with its text, and the front change; `CommentsSidebar.stack-layout.test.ts` covers where an open stack's cards go; `CommentStack.motion.test.ts` covers rapid front changes settling on the latest; `CommentsSidebar.stack-tabs.test.tsx` covers Blocks-field tabs and Property threads. A recorded local run walked the "Read a busy paragraph" story with fake data. Cards that would pile up fold by `foldMarginCards` and `joinCommentStacks` in `comment-stacks.ts`; `comment-stacks.test.ts` covers the threshold, the bound down a page of tall cards, cards that can't fold, the hysteresis, settling at once, and run keys, and `CommentsSidebar.stacks.test.tsx` covers folding, a sparse page folding nothing, opening a folded thread from its text without scrolling, Escape, deleting the opened thread, and a selected thread whose card folds after it was selected. A local run of the "Read a page commented paragraph by paragraph" story with fake data measured the worst card 9,072px below its paragraph before and 201px after, with the page still on every click and post.

A thread can point at a whole video. `VideoBlockIds.test.ts` covers ids on insert, on a video saved without one, through a resize or move, on a copy pasted above or below, through undo and redo (a shared page's too), and none written by a suggesting tab or for another tab's change; `nfm.spec.ts` covers the id surviving a save. `CommentHighlight.spec.ts` and `VisualEditor.comment-highlights.test.tsx` cover the mark following the video and the one-video rule for older threads; `CommentsSidebar.stacks.test.tsx` covers the card's place, its label, and stacking with text threads; `comment-block-target.db.test.ts` covers `add-comment` and `list-comments`, refusing an agent, the CLI, an HTTP call, an automation and a call with no caller a video id the page doesn't save, and the text kept around a new thread's quote; `comment-block-anchors.test.ts` covers a new thread on the word "Video" staying on that word and the thread under the pointer on a video. An id two videos share names neither (`comment-block-anchor.spec.ts`, `comment-block-anchors.test.ts`); the editor leaves it on both, through a move or resize too, rather than keeping it on the first, gives a pasted copy of either a new id the save accepts, and commenting on one gives that one a new id (`VideoBlockIds.test.ts`, `VisualEditor.comment-highlights.test.tsx`); `_document-edit-mutation.db.test.ts`, `comment-block-target.db.test.ts`, `content-database-block-actions.db.test.ts`, `document-history.db.test.ts` and `migrate-content-database-rows.db.test.ts` cover the refused writes, from the app's own caller too, `suggest-document-edit.db.test.ts` a suggestion that would copy or re-id a video refused when it's made, `move-page-to-space.db.test.ts` and `document-history.db.test.ts` a duplicate and a restore keeping a pair, `clone-creative-context-document.db.test.ts`, `preview-document-draft.db.test.ts`, `submit-content-database-form.db.test.ts` and `comment-block-target.db.test.ts` a clone, a recovery draft saved separately, a submitted form and a new page created with one, and `add-comment`'s refusal of a shared id to people and agents alike. `comment-block-target.db.test.ts` also covers refusing those callers a quote the Page doesn't have, a person's such quote saved as before, and a retry replayed after its quote left the Page; `VisualEditor.comment-highlights.test.tsx` covers the Comment control on a video for a reader who can comment but not edit, posting the saved or derived id and writing none, and none on a video that goes by no id; `MediaNode.suggestion.test.ts` covers Comment showing only where the video can have a thread, and media edits following the suggestion policy. An agent's write that adds a video without an id above one whose derived id the page saved is accepted; the added video takes no id and the thread stays where it was, while a page with no saved ids keeps the ids it derived (`comment-block-anchor.spec.ts`, `comment-block-anchors.test.ts`, `_document-edit-mutation.db.test.ts`, `comment-block-target.db.test.ts`). A Notion page has no place for the id, so a push or pull gives each video back the id it went by, matched by its source, caption, and the text beside it, and gives a new id to a video it can't match rather than another video's (`comment-block-anchor.spec.ts`, `notion-sync.spec.ts`), and Ask AI on the thread is told which video it is on (`comment-ai-flow.test.ts`). A thread can also point at a whole image or audio clip, by an id derived from its file and how many copies of that file come before it, which nothing writes into the page; replacing the file, or adding or removing a copy above it, moves the id. `comment-block-anchor.spec.ts` covers the ids, video ids staying as they were, and Notion matching leaving images alone; `comment-block-anchors.test.ts` covers the labels and the one-video rule ignoring images; `VisualEditor.comment-highlights.test.tsx` covers the Comment control on an image and an audio clip starting a block thread and writing nothing; `comment-block-target.db.test.ts` covers `add-comment` saving a person's thread on an image and refusing an agent the derived id.

A Clip's comments show in the margin. `clip-comments.test.ts` covers margin threads from a Clip's comments, who may resolve them, a Clip placed twice, and the thread a playhead last passed; `use-clip-comment-writes.test.tsx` covers a new thread, reply, and resolve showing at once and being taken back when Clips refuses them; `ClipEmbedBlock.test.tsx` covers the Comment button, a marker opening its card, a card moving the video, and an owner seeing comments that are off; `clip-embed-actions.test.ts` covers the three actions' access checks and Clips' answers, and the Clips side's `content-clips.test.ts` covers the open-threads list and writes on the existing peer route.

A thread can quote text across Blocks. Its stored quote and anchor context join each Block's text with nothing between, as every anchor does, so the editor, reload, and the server's anchor following all read it the same way; the Comments margin and panel show a space where the highlight crosses a Block. `BubbleToolbar.test.tsx` covers quoting such a selection and `CommentsSidebar.layout.test.ts` covers how its quote reads. Outside the open Page, as in a Collection's Comments or over MCP, the quote reads joined.

A text thread whose quoted text was deleted doesn't move onto the same words elsewhere on the Page. A copy counts as the thread's own only while at least 12 characters of the text the thread kept beside its quote, both sides together, still sit beside it (all of that text, where the thread kept less, as on a short Page); otherwise the thread reads "Highlight unavailable" with its quote. A copy that keeps the text around it, such as the paragraph moved elsewhere, takes the thread back, as does undo; a whole-Block quote that moves takes new text on both sides, so it doesn't. Saving the Page leaves such a thread's stored anchor as it was, rather than moving it onto the copy that remains. `comment-anchors.spec.ts` covers the editor; `comment-reanchor.test.ts` covers the anchor following on save.

A Comment can carry images. `comment-images.db.test.ts` covers who can load a Comment's image before and after it is posted and after the Comment is deleted or the Page is trashed, a Comment row filed under another owner or holding an image uploaded to another Page, refusing images the writer didn't upload to the Page, other file types, and images from an agent, the five-image limit with repeats counted once, edits that keep, add, or remove images, including an editor adding their own to someone else's Comment, the image count in an edit's mention email, and agent links from `list-comments` that open the image until its Comment is deleted or the Page is trashed. `shared/comment-images.test.ts` covers the stored shape and refusing anything but a private image path, `private-media.post.spec.ts` the upload, `comment-notifications.spec.ts` the image count in emails, and `CommentComposer.images.test.tsx` focus after removing an image, Enter while one uploads, and an upload still running when the box moves on to another Comment. A live local run with private storage proved paste, drop, the keyboard path, the full-size view, refusals and failed uploads, a failed send keeping its images, edits, a reader and an outsider, deletion and Trash, storage turned off, and an MCP agent's links.

## Proof plan

1. Create, reply, mention, resolve, reopen, edit, and delete Comments through UI and Actions.
2. Test anchors through Block editing, move, split, deletion, restore, and named-Version context.
3. Verify references, embeds, access changes, notifications, agents, and exports.
4. Exercise concurrent replies/resolution, reload, keyboard, and assistive technology.

## Open questions

Anchor matching heuristics may evolve, but they may never silently claim a new target is the old one.
