# Active development

The question is whether people still ship and work on the software someone is considering. It cannot predict whether a particular bug will be fixed.

## Grade

We divide the months that had a public release by the full calendar months since the product first came out, counting at most the last 12. The window here is December 2025 to November 2026. One rule covers every product, the originals included. A score of 90 is an A, 75 a B and 50 a C.

- **First release.** The clock starts when the public could first get the product, as a numbered version or as published source. That month is partial, so it counts only if the release was on the 1st.
- **What counts.** Any dated, numbered version the public could get: a GitHub release, a version tag, a package registry, an app store or official release notes. Nightlies, release candidates and other previews don't count.
- **Unknown months.** A month we couldn't check is left out, not marked as missed. There is no grade when more than one month in five is unknown.
- **No versions.** A product that publishes neither numbered versions nor dated notes isn't graded.

[Release months](releases.json) lists the count and a source for each product. Regenerate it with `node scripts/import-development-grades.ts <grades.csv>` from `packages/docs`.

## Charts

The small charts show changes to each project's public code. They don't affect the grade. Products without public code have no chart.

- [Project mapping](repos.json) identifies the upstream repository and any shared scope. We count the whole default branch, including merges, bots, docs and other packages. We skip mirrors.
- [Snapshot](snapshot.json) has the branch, its latest commit, the date its repository was created and one commit count for each complete UTC month from June through November 2026. Commit dates can differ from push dates, and history can change after collection. A chart covers all six months when the repository is older than that. For a newer repository it starts at the first counted change. Zeros after that are months without changes.

To add a project, list it in `repos.json` and run `node collect.mjs 2026-12-20` here with an authenticated GitHub CLI. The argument is the first **excluded** UTC date. The same date only fetches projects that are missing. A new date fetches all of them, and writes the snapshot only after every repository has responded.
