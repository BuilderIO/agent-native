# Website Store

The website and Desktop's Apps & Mods show the same catalog and should look and work alike. The website builds independently of the desktop checkout.

## Reviews and X vs Y pages

Read [store-editorial](../../../.agents/skills/store-editorial/SKILL.md) first. Open with what makes the decision interesting. Give the recommendation in Quick take on comparisons and in The good and The bad on reviews. Compare both everyday interfaces side by side. A test fixture is evidence, never the overview. Put the biggest reasons to choose each tool, user feedback and development data on both sides.

## One template per page type

The mods list, mod page, app page, review and comparison page each have one shared template.

- Fix the template, so every page of that type changes. When two pages disagree, the latest product feedback decides, not the newest page.
- A page with less to show leaves parts out. It doesn't get its own layout, picture size or button.
- Before adding a condition on an app or mod ID, put the difference in that app's data. If it has to be a condition, say why beside it and when it can go.
- Comparison pages start with the alternatives, at least two of them, and end with the original app. Tables keep the original first.
- Installed copies of Desktop don't read this site. Changes in `packages/mods` and `mods/` reach it with a new pin in Desktop's `agent-native/mods/revision` and an app release. Clips, pictures and layouts kept in this directory need a matching Desktop change, so hand those over when they merge.

## Listings and links

For mod descriptions, detail pages and galleries, follow [Mod listings](../../../.agents/skills/store-editorial/SKILL.md#mod-listings). Check which copy the page renders in each locale.

- Keep Get available for apps and their mods when a feature has a bug. Explain any workaround where the reader uses that feature. Fix the affected version upstream or with a tested installer patch, then check the saved result on the installed build.

- Compare Discover, Apps and Mods with Desktop’s launcher. Check the apps actually offered on a clean installation before adding anything from the gallery. Match collection order, featured picks, visibility rules and public link slugs. Keep T3 Code browsable on the web. Installed state belongs to Desktop.
- In this directory, update the browse groups in `store-content.ts` and mod entries in `store-mods-data.ts`. Keep old app detail URLs working. Refresh the star snapshot with the catalog. Check the homepage shelves too.
- Use the same public screenshots and mod icons as Desktop. Inspect them for private data, keep credits with the files and update dimensions. Never import private code, account data or machine-specific paths into this site.
- Run the Store tests from `packages/docs` with `pnpm exec vitest run app/components/store-site`. Check category, app, mod and search links from Desktop in a clean session. Inspect narrow and wide layouts.

## Reviewing comparisons

When editing a guide or a new page, jump straight to each changed section without reading the introduction. Can a reader name the app, see what they gain, choose the right edition and take the first step? Follow the link and check the destination and the named control. Repeat on the relevant promotion, detail page, website and Desktop paths. Keep a limit beside the action only when it changes the choice or the next step. Put setup, versions, exact timings, counts, grade scope and test exceptions in expandable details. Keep attribution with the example it covers.

Start each how-to guide with the exact search and the reader’s setup. Solve the task in the edition they use, including a browser or Docker. Say what to install, what the command downloads and where to run it. When the steps use a specific app, introduce it and place Get before the first command in that app. For a browser or Docker workflow, save Get for optional customization. Keep examples optional. Verify the steps in that edition. When a customization helps, show the optional change on the same work after the task. Use a short example prompt or a relevant mod. For Excalidraw, show technical diagrams or product flows across guides, mod listings and videos. Explain where the mods run and what carries over before offering the shared Get dropdown. Link the specific mods and the full review. Link back to the guide where a review raises the question it answers. Use comparison links only when the guide helps with the choice. Comparisons can include outside apps. Offer Get and review links only where supported.

Judge the words and the footage separately. A clear PhotoCraft demo still needs a label such as “Edit text in PhotoCraft” and a direct link to the standalone edition when that is the one readers need. Say what stayed editable in the finished example.

Read the whole rendered article at desktop and phone widths. From the opening alone, can a newcomer say why the choice matters? From Quick take alone, can they tell which tool fits their work? Read both together and cut any repeated pitch. Compare the same everyday tasks side by side. Say how good each app is at the job, compared with the app the reader knows, and who should care. Use an example only to back that judgment. Put setup details, exceptions and FAQs where the reader needs them. Keep consequential limits near the decision they affect.

For practical questions, lead with what to do and what happens next. Keep details that change the steps, the price or what the reader might lose. Put test versions, setup and execution steps in the method. Include a version in the answer when it matters, for example for a safety update or an installation requirement.

Check claims against primary sources and real use. Read the opening, comparison Quick take, verdict, FAQs and captions without the test script. Can a reader tell what worked, what failed and what to choose or do next? Replace sequences of actions and unexplained sample names with the result that answers that question. Keep the procedure in the evidence. Read just the headings and highlighted phrases in order, then read the transitions aloud. Compare against a strong independent article and identify what this one helps a reader decide more easily. Check the same issue in related comparisons, reviews, shared components and translations. Compare the result with the original in context. Keep the stronger wording when a rewrite loses a useful detail, a qualification or the writer’s voice.

Give readers a reason to trust a recommendation. Distinguish a recommendation from a firsthand observation. Credit outside experiences directly. Skip the extra paragraph when the example or table already does that job.

## Writing and pictures

These apply when writing or checking listings, mods, reviews, comparisons, rankings and their Markdown versions. Read the whole page as a buyer before calling it finished.

- Open an individual review with the app, its main use and the tradeoff that decides whether to choose it. Save small examples, test questions and chart figures for the evidence. Let The good and The bad cover the review summary. Only comparison pages get a Quick take beside the grades, with a concise pick by use case. Give each app its own line in `quickTake`, separated by `\n`. Keep any qualification with that choice, including in translations and Markdown. Use the later verdict to explain who should switch and who should stay. Give each section a distinct job. On listings, say what the app or mod does and who it suits. One unusual example or a lone warning isn’t an introduction.
- Start the section that compares how two apps feel with what will be familiar coming from the original. Save single shortcuts and settings for the details.
- When a review covers a free alternative to a specific product, name that product in the search title and H1. Use the full name a reader would search for and save individual controls for the body.
- Keep titles, subtitles, headings and summaries short, clear and consistent. Don’t list operating systems in them. If a platform limit changes the choice, explain it in the text.
- In performance openings, name the app that finished each real task faster, or say when the results were close. Explain what the difference means for the reader. Mention failures and major competitors left out of the timings. Keep file sizes, page counts, rounds and machines in the method.
- Call an app by its name. Mention a version, edition or platform only where it changes what the reader should choose, and record the rest in the method. Never let a result from one edition pass for another’s.
- Cover the range of work a heading promises, not one button or one scripted action. Narrow the heading if you’ve only checked one part. Drop sections that can only say the question went untested. A protected video sample proves playback of that sample, not a specific subscription service. Keep build numbers in the method. Label pictures with the task or the difference to look for, and name an edition when it changes the result.
- Keep sample sizes, exclusions and test conditions in the tables or method. In the text, give the result and what to do about it.
- Aim for two sentences or fewer in a paragraph. Never drop a limit, failure or safety warning to get there.
- Put the key takeaway in white with `**…**`, once in the opening text and once in each section. In the intro highlight just a few adjacent words that carry the stakes. In Quick take emphasize only the app name on each line. Elsewhere mark the shortest phrase that preserves the conclusion and its limits. Leave full sentences, labels and metadata unbolded. Read alone, the marked phrases should give a fair summary, limits included. Use the marks only where the page renders them with `Highlights`; elsewhere the asterisks show.
- Keep grade rows to labels and grades. Keep report counts with user feedback and file counts and edition notes in the details. Check that a full row fits on desktop and groups cleanly on phones.
- In “What users say” on listings, reviews and comparisons, lead with the benefits and problems the reports support. Leave individual stories to the quotes. When evidence is thin, describe the topic narrowly without implying agreement or frequency. Separate our tests from user reports and keep each quote exact. Set `emphasis` to a short verbatim phrase that carries the point, including any necessary qualifier. Keep source links secondary. Prefer distinct firsthand voices from different sites and discussions when they support the same takeaway. Never pad a sample for variety.
- In “What to expect” cells, use occasional `**…**` for a consequential limit or next step.
- Back every comparison with a specific difference you checked. If the original is the safer choice, name the feature that makes it so.
- On apps used by designers and developers, cover developer handoff. Say what each side offers, including MCP where it matters.
- Prefer what we saw by using the app or reading its code to “according to its docs”. Keep the attribution until someone has checked, and never present a claim from the docs as something we tested.
- A picture or clip must show what its heading and text claim, at a size people can read on the page. Use a clip for motion and a still for a result.
- Record the actual installed app or named mod doing the task. Never print, draw or simulate a missing interface or action for a demo. Start with the default interface and enable only the mod being demonstrated.
- Use real, relevant footage and photos with a recorded source and license. Avoid title cards and test charts. Show the action and hold the result long enough to read it. Leave out cleanup.
- Before playing a new clip, inspect decoded frames offscreen, including across the loop boundary. Reject flashes, rapid toggles, blank resets and abrupt jumps. Keep a stable still in place until a replacement passes. Check several loops in context at 390 and 1440 pixels for cropping, legibility and caption accuracy.
- For before-and-after videos across mods, listings and guides, hold the original view, then reveal the result with a smooth left-to-right wipe (about 0.65 seconds). Hold the result longer. Match the canvas, zoom and theme, keep the menus closed and check readability at card and page sizes. Show real motion when the action itself teaches the reader something.
- Keep questions and answers on the left and illustrations on the right throughout desktop reviews. On phones, stack the answer before its visual.
- Spread illustrated sections among the text-only ones where the order still makes sense, such as first and third of five. Keep a sequence that builds on itself, and keep each picture with the text it supports.
- Leave out notes that don’t help a reader decide, such as which build a picture came from. Keep warnings, sources, dates and required credits. If a picture shows something a mod adds, name the mod where you describe that feature.
- Fix a missing icon in the shared data and an uneven layout in the shared component. Check the layout with full, partial and missing data, such as when only one app has user quotes.

## Choosing what to show

- On the Store, keep category filters with their results. Open a listing with its icon, name, purpose, available action and gallery. Give the reader a concrete reason to try it before listing features and related mods. Show the host and the actual change on a mod page. Keep Get off retired items.
- Show both apps at the top when you have real, useful views. The gallery below can have fewer columns. Open with a familiar task and a visible result in the unmodified app. Reserve modified interfaces for named mod demonstrations. Show each result once. Cut repeated scenes, redundant stills and unrelated images. Caption what changed or where to look when the difference needs explanation.
- For browser galleries, show a familiar task on an attractive real site with meaningful content. Avoid placeholder blocks, local test pages and sample filler. Judge the first image or clip on its own at the size readers see. In a mod example, keep the content and default interface identical except for the named mod. Check every place the image appears, including the listing, review, comparison, poster, share image and Desktop card.
- Judge the work inside the app as carefully as its framing. Use polished, modern layouts, strong typography and clear visual hierarchy. Where photography helps, choose beautiful, relevant photos and verify usage rights. Check every caption, label, number and translation against the finished example wherever it appears, including comparison pages.
- Compare the same input and crop at the same scale. Label the original and each app’s output. Check that the difference is visible on a phone. Check the actual frames, poster and caption together at 390 and 1440 pixels.
- Keep the owl cutout and layered space poster for photo editors. Retire the brush loops and waves. Prefer the same sales workbook, newsletter, captioned film or code project on both sides of a comparison. Choose a legible work diagram for a whiteboard.
- Record at about 1280 pixels wide for a half-page example. Frame the changing area closely enough to read at 390 pixels. Start still, make one change and hold the result. Use a matching poster and a smooth return. Prefer four to eight seconds when the task fits. Preserve pause, reduced motion and data saving. Keep text and side-by-side results still. Put playback details in the controls or folded evidence, and keep required credit.
- Show one useful, available mod early when a recording demonstrates it. Make it clear what the mod adds. Keep other choices discoverable without repeating the clip.
- Give measurements their actual weight and explain missing evidence in the grade details. A measured zero and a missing observation are different. Use the shared calculator for rankings, reviews and text exports. Keep evidence dates and sources with the evidence.
- Show only the app in guide clips and posters. Keep the original recordings. Use a steady crop that excludes the Apple menu, macOS status strip, desktop, Dock and unrelated windows. Leave clean in-app menus alone. Keep the pointer, every click and open dialog in frame. Use a brisk, natural drag and hold the result. For native menu commands, show the open dropdown with the pointer and target visible and write the full menu path in the step. Regenerate the poster from the cropped first frame, match its aspect ratio and check playback at 390 and 1440 pixels.
- Research each Store app by name. Keep the query, source, date, volume and difficulty together. Open the leading results and identify what a demonstration could answer better. Rank by realistic organic clicks and match the title and format to the search. Existing mod coverage does not determine rank. Look for tailored mod opportunities where traffic is strong and conversion is weak. Fold one-line answers into existing pages. Record useful missing mods as product ideas and distinguish them from available features.
- In app demos, promos, guides and mod recordings, prefer real hand input in the app. Let pointer speed vary naturally. Show the pickup, slow down at the target and release. Avoid constant-speed glides and artificial jitter.
- When a homepage demo changes, follow its video and poster through Apps, Store details, the reviews index, individual reviews and comparisons. Check overrides, smaller posters, localized descriptions and credits. Keep a dedicated picture when it shows the task better. At phone and desktop widths, watch the visible edit and verify that the full frame fits after the carousel stops.
- After a template change or feedback on copy, media, mods or layout, identify the reader’s problem behind each example. Fix it on every affected existing page and new draft, including reused assets, other entry points, text versions and translations. Update tests that preserve superseded behavior. During the existing review, have someone independent of the edit start at the section on unfamiliar pages in other categories, including pages with little evidence. Check the writing and visuals together on phone and desktop. Record the build, sections checked and remaining work. Track isolated asset defects separately.

## Guide downloads

Use the shared guide actions (`<StoreActions guide type="app" ... />`) for reviews, comparisons and prices. Verify the publisher’s download URL for the edition readers need. Keep App only pointed at the publisher and explain Agent-Native customization before installation. Use “Open in Agent-Native” for the handoff. Name Apps & Mods only when directing readers to that specific section. Rewrite former Store references in context. Keep web links, source code and downloads distinct. If the tested and offered editions differ, explain any difference that affects the decision.

## Guide step videos

Use the real app icon above a compact, balanced H1. Explain the purpose before the example. Name each step for what readers do with their own file. If the heading stops making sense with a different example, put that action in the instructions or caption instead. Show how to adapt the result. End with the shared FurtherReading component and two or three distinct task-specific links. Open external documentation in a new tab with noopener.

Start in the reader’s existing project or vault. Preserve their settings and files. Show the smallest useful change, a visible result and how to undo it safely. Put optional practice files, sample setup and extra tools at the end. Label demo paths beside each clip. Run commands copied from the rendered guide in an independent project without the sample.

Put guide code, commands and configuration in task-snippets.ts and render each block with TaskCode. Use the site’s build-time Shiki highlighting. Check distinct token colors and legibility in light and dark themes at phone and desktop widths. Copy the rendered text into the real tool to verify indentation, line breaks and output.

Use the shared TaskStep player. Start muted, inline playback automatically when the step enters view and loop without a native control bar. Keep keyboard-accessible pause, play and replay controls. Respect reduced motion and data saving, and let the reader press Play if the browser blocks autoplay. At 390 and 1440 pixels, check that visible clips advance on load and after scrolling without a click or a test calling play(). Verify looping, a manual pause across scrolling, replay and both fallback paths.

Answer the task first. Explain the syntax, the result readers should see and how to fix a concrete failure. Keep examples optional. Mark shortcuts with kbd and spell out the Comma key. Use TaskCode with a file label for selectable config examples beside prose. Use the same TaskFrame for clips and stills, with matching icon-only playback controls. In code windows, keep filenames, omit generic terminal labels and reveal the Copy icon on hover or keyboard focus. Keep Copy available on touchscreens.
