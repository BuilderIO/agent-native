# Active development

The question is whether people still ship and work on the software someone is considering. It cannot predict whether a particular bug will be fixed.

## Grade

We divide the months that had a public release by the full calendar months since the product first came out, counting at most the last 12. The window here is December 2025 to November 2026. One rule covers every product, the originals included. A score of 90 is an A, 75 a B and 50 a C. Until December 24, 2026, an app also needed at least six full months.

- **First release.** The clock starts when the public could first get the product, as a numbered version or as published source. That month is partial, so it counts only if the release was on the 1st.
- **What counts.** The maker’s dated release notes for the app, with or without a version number. For Mac apps this includes Mac App Store version histories. If the maker’s notes are inaccessible, we also accept public histories such as Homebrew’s that date stable app versions. Count version changes only. Ignore packaging edits, Intel-only fixes and betas. Check dates near month boundaries for delays between release and listing. If versions are missing, use a second source or mark the affected months unknown. We exclude blog posts, partial rollouts, mobile-only updates, community roundups, previews, code changes and releases of packages or libraries alone.
- **Newer apps.** An app with fewer than six full months also needs proof of steady work: two or more public, installable updates after its first release, at least two weeks apart. `updates` in the release list holds two such dates. Without them, or with no full month yet, the app stays “New”.
- **Coverage.** A complete release list with no entry in a month earns zero for that month. One unknown month rules out a grade.
- **Missing grades.** We mark discontinued apps “No longer available” and apps without a full month or enough updates “New”. We use “No dated releases” for public projects without dated app releases and “Couldn't check” for incomplete histories. Development then has no weight in Overall, and neither does a grade from fewer than six full months. An overall letter needs at least two counted grades and all counted categories complete.

[Release months](releases.json) lists the count and a source for each product. Regenerate it with `node scripts/import-development-grades.ts <grades.csv>` from `packages/docs`.

### SOLIDWORKS

The five dates come from the maker's service pack bulletins, saved by December 22, 2026. We have not reopened them. Each saved entry names both the release and its date:

| Release    | Date               |
| ---------- | ------------------ |
| 2026 SP1.1 | February 9, 2026   |
| 2026 SP2.1 | April 27, 2026     |
| 2026 SP3.2 | July 13, 2026      |
| 2026 SP4.1 | September 14, 2026 |
| 2027 SP0   | November 20, 2026  |

The other seven months stay unknown. There is no saved bulletin from December 2025, the saved ones skip from August 8 to September 14, and a reseller, GoEngineer, lists 2026 SP5.4 without a date. PLM Group, another reseller, supports version numbers only, not dates. Five of 12 months and 12 of 12 earn different letters, so there is no grade.

## Charts

The small charts show changes to each project's public code. They don't affect the grade. Products without public code have no chart.

- [Project mapping](repos.json) identifies the upstream repository and any shared scope. We count the whole default branch, including merges, bots, docs and other packages. We skip mirrors.
- [Snapshot](snapshot.json) has the branch, its latest commit, the date its repository was created and one commit count for each complete UTC month from June through November 2026. Commit dates can differ from push dates, and history can change after collection. A chart covers all six months when the repository is older than that. For a newer repository it starts at the first counted change. Zeros after that are months without changes.

To add a project, list it in `repos.json` and run `node collect.mjs 2026-12-20` here with an authenticated GitHub CLI. The argument is the first **excluded** UTC date. The same date only fetches projects that are missing. A new date fetches all of them, and writes the snapshot only after every repository has responded.
