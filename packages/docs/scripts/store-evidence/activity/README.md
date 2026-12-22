# Active development

The question is whether work continues on the software someone is considering adopting. We count weeks with a commit so a single burst of work, a popular launch or a large backlog cannot earn a high grade by itself. This is a measure of activity. It cannot predict whether a particular bug will be fixed.

## Reproduce the snapshot

With Node and an authenticated GitHub CLI, run `node collect.mjs 2026-12-20` here. The argument is the first **excluded** UTC date. Review the diff before publishing. A refresh writes the snapshot only after every repository has responded successfully.

- [Project mapping](repos.json) identifies the upstream repository and any shared scope. We count the whole repository, including merges, bots, docs and other packages. We do not attribute shared work to one app. We skip mirrors and products with no public repository. For [Google Chrome](chrome-releases.json) we separately grade weeks with stable Mac release announcements in the same 12-week window. We exclude Early Stable and Extended Stable and use the publication dates of the linked Chrome Releases posts. A release can include work from earlier weeks.
- [Snapshot](snapshot.json) records the branch, latest commit and one commit date or null for each of 12 consecutive seven-day periods, oldest first, ending December 19 UTC. Commit dates can differ from push dates. GitHub's current default branch history and repository state can change after collection.
- Each monthly row covers one complete UTC calendar month from June through November 2026. Columns in order are issues created, issues still closed by closing date, pull requests created, pull requests merged, and default branch commits. GitHub search counts issues separately from PRs. A closure can concern an older report or a duplicate. Reopened issues are excluded. Counts are flows, not a resolution rate. A zero may predate the project, and disabled issue tracking is shown separately.
- [Examples](fixes.json) are manually selected merged changes, linked by pull request number. Check their scope and date on refresh. Merging does not establish release or independent validation.

## Grade

PhotoCraft is graded on public releases. We take the full calendar months since its first public release, at most the last 12, and score the share that had at least one. [Monthly counts](releases.json) come from its GitHub releases, nightly builds included, collected December 22, 2026 and dated in UTC. PhotoCraft first shipped during October 2026, so that month is partial and November is the only full month so far. It had ten releases, three of them nightly builds. The rest of this section covers every other product.

The first applicable rule wins. Archived repositories receive D. A requires at least ten active weeks including one of the latest two. B requires at least six including one of the latest four. C means at least one other active week. D means none. See [grading code](../../../app/components/store-site/store-development.ts). The adjustable ranking uses the active fraction directly, with archived repositories at zero.
