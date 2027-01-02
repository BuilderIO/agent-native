---
name: store-editorial
description: Write or review Store mod descriptions, listings, demos, galleries, guides, reviews, alternatives and comparisons. Use when adding a mod, updating copy, planning footage or changing a Store template.
---

# Store editorial

## Mod listings

Read the card and the opened page separately. Can someone who has never used the mod tell what improves, where it works and how to try it?

- **Card.** Give the mod a recognizable name and one short sentence about the outcome. Save the steps for the detail page.
- **Detail page.** Lead with the benefit in the host app. For a mod that changes several things, give each meaningful improvement a concrete example. “Resize a large image” misses the point if the same mod also opens layered files and exports PNGs faster. Say which controls people already know, what happens automatically and which setting matters. Mention a tradeoff where it affects the choice.
- **Demo and gallery.** Show the result in the running app. For speed, show the same input and settings side by side in real time, with clear labels and clocks that stop independently. Use a matching still for the poster. Let the next gallery items show different jobs or measured results. Keep setup and methodology with the evidence. Check that every number describes the operation on screen.

In `packages/docs/app`, check `i18n` for `store.modNames`, `modSummaries` and `modGuides`. The [detail page](../../../app/components/store-site/store-mod-detail.tsx) can show different copy from the card and package README. For several benefits, use the existing [benefits entries](../../../app/components/store-site/store-mod-benefits.ts) with `intro`, `points` and `howTo`. Check translations in `i18n/guides/<locale>/mod-benefits.json` and the guide fallback (`task`, `workflow` and image descriptions). Keep the fallback useful on its own.

Open the actual listing from the card at phone and desktop widths. Read the heading and first screen without playing the clip, then play it and step through the gallery. Check a translated page too. If the page still sells only one example, trace which fields the template rendered.

## Start with the reader's decision

Choose a real question a product designer, developer or product manager asks. Name the job, the app they already use and the payoff worth showing. Check search demand and existing coverage. Drop topics whose answer depends on switching away from the app in the query.

## Draft the advice before choosing evidence

Choose the questions people ask before reading test notes. Once you have checked the facts, close the notes and tell a friend how well each app handles the job, where it falls short and who should care. Build sections from that advice. A clip can show the steps while the writing explains the consequence.

| Test note                                                                    | Useful takeaway                                                                                                |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| We opened the file, moved the logo and checked the text.                     | Your designer can still edit the headline. Check the alignment before printing because type can shift.         |
| We typed coordinates, then clicked where the lines crossed.                  | Wait for the intersection marker or you could dimension the wrong point.                                       |
| The local run took 2.1 seconds versus 6.8. The shared run took 45 versus 48. | The edit feels faster locally. Teammates wait about as long either way because syncing takes most of the time. |

Use these as examples of reasoning. Verify each actual claim separately. Once the point is clear, stop. A second sentence replaying the test weakens it. Keep timings in the chart and method. Keep a number in prose when the amount itself changes the decision.

After checking facts, compare the final copy with the earlier draft. Did a correction replace advice with the steps that proved it? Narrow the claim to the supported edition or use case and move the rest to the method. Read each section, caption and proposed summary in isolation. What would someone do differently? If the answer is only a list of things the author did, rewrite from the reader's question.

## Review the first screen before polishing

- Read the title, search description, lead and headings alone. The first sentence should make someone want the result. For example, “See how eight Ghostty shaders change the same terminal, then pick one to try.” Keep versions, licenses, installation, sample sizes, methodology and caveats out of the intro.
- Challenge the outline, table columns and shot list as an impatient reader. What can go? Can you see the benefit before scrolling past setup? Review the first rough page with the actual MP4s. Repeat on mobile and check inherited text.
- Prefer one heading, one useful point and one visual. Cut self-description, badges, metadata rows and filters for short lists. Put a limitation beside the action it changes. Fold testing notes, sources, versions, sample limits and uncertainty into a small disclosure with the site chevron.

## Show the workflow

- Show a person using the product from action to visible payoff. Record the edit, scrub or interaction in the hero and app sections. Give each placement a distinct moment. Save rendered output for comparing results. A settings window, idle prompt or command picker alone cannot demonstrate the job.
- Follow the published steps from a clean start. Use real inputs and tools. Check the mode label, last frame, caption, privacy and readability. Match inputs and scale across paired clips. Compare motion at several points. Reset between theme captures and check a known token in both diff states. For color claims check saturated colors and the saved export.
- Use stills for static choices. Keep previews sticky beside long desktop lists and balance initial heights before Show more. Use the shared light and dark code windows, app Get picker and disclosure chevrons.
- When sharing motion for review, pair the MP4 with a screenshot cropped to the surrounding section. Avoid repeated full-page previews for small changes.

## Reviews and comparisons

Apply the same editorial standard to alternatives and head-to-head pages, including StoreVersus. Give each part a different job.

- **Opening.** In one or two short sentences, introduce a familiar decision and a consequence the reader would care about. Leave the choice open. A question works when the reader cares about the answer. Avoid a feature inventory, a narrow test anecdote or a generic “Which is better?” Highlight only a few adjacent words once.
- **Quick take.** Give one practical recommendation per line, emphasizing only the app name. Keep a dealbreaker with the choice it changes. Individual reviews use The good and The bad instead.
- **Body.** Lead each section with its finding. Show what feels familiar, where the experience changes and why it matters. Save the later verdict for the cost of switching or a reason to stay. Keep the opening’s suspense out of instructions and evidence. Captions and section intros say what the reader can do. Recording names and steps belong in alt text or the method.
- **Approved openings.** Check the guide source files for the five approved English openings instead of duplicating stale text: [figma.ts](../../../app/components/store-site/guides/alternatives/figma.ts) (leaving when teammates stay and designs risk losing details), [google-chrome.ts](../../../app/components/store-site/guides/alternatives/google-chrome.ts) (surprising reversal: leaving Chrome to keep Chrome extensions), [notion.ts](../../../app/components/store-site/guides/alternatives/notion.ts) (easy note export versus databases, relationships and workflows), [google-docs.ts](../../../app/components/store-site/guides/alternatives/google-docs.ts) (easy solo writing versus shared comments, suggestions and tables), and [photoshop.ts](../../../app/components/store-site/guides/alternatives/photoshop.ts) (files open cleanly until you try editing them). When updating an approved opening, verify the exact wording against rendered English copy and any synced locale updates.
- **Review.** Find the relevant reader feedback and compare the earlier and revised versions of a similar published page. Carry forward the reason for the edit, even when the template differs. Read the title, intro and Quick take together on desktop and phone. If the intro answers its own question or either paragraph could replace the other, rewrite it. Scan the highlights alone, then read the full page for repeated claims, qualifications lost in edits and captions that promise more than the footage shows. Report the before and after with the reason for the change.
- On head-to-head pages, follow the grades with paired interfaces, features, then the two app sections. Use the same layout on both sides. When both have a desktop app and CLI, lead with desktop and offer a terminal view.
- Check each interface and current upstream docs before calling a feature missing. Give the good, the bad and sourced user quotes. Copy quotations directly from the linked original and check the surrounding context. Use research notes to find the source, never as quoted speech. Reuse the feedback bars for counted samples. Separate an individual's experience from a measured trend.
- Compare like with like. Apply identical grading criteria to both apps. Leave narrow stress tests and model-free overhead ungraded. Show the useful benchmark result and what it means. Keep methods behind the chevron. Put concise pricing, including team costs, in the usual pricing section once.

## How-to pages and customization

- Lead with the easiest path in the reader's app. Show the result and the next click. Prefer the built-in picker or a direct link. If a command is necessary, say where to run it. Keep platform links simple. Put manual setup and hardware details below the main path.
- Link from the relevant review paragraph. Near the end, show how to customize the app with your own agent. Link Agent-Native in a new tab and put one specific prompt on its own line. Reuse the shared grid with two featured mods, images above text and actions, then smaller choices as available. Check the Get destinations.

## Best-of lists

- Rank by everyday job. Keep the table to job, linked name and scope. Add one useful signal such as sourced GitHub stars or a user feedback grade when available. Stars, installs and public configurations do not measure active use.
- Check built-ins and maintainer-recommended replacements. Verify that each pick can perform its core job from a clean start. Show the benefit, a drawback and genuine linked user quotes where available. Put compatibility advice in the affected pick. Drop entries you could only install.
- Put a copyable install snippet in each section. Keep removal, updates and telemetry separate. For visual picks, use a borderless grid with a picture above the linked name and one reason to choose it.

When feedback changes a rule, replace conflicting advice and update the affected pages. Use wording tests for detectable regressions and read the finished article for judgment calls.
