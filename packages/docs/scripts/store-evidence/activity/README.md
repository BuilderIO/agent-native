# Active development

The question is whether people still ship and work on the software someone is considering. It cannot predict whether a particular bug will be fixed.

A score of 90 is an A, 75 a B, 50 a C, anything above zero a D and zero an F.

## Open source

60% of the grade is how much work landed and 40% is how steadily, over June 29 to December 27, 2026 (26 weeks). A newer app is judged from the week of its first counted change, with four weeks as the shortest window.

- One landed change is one merged pull request, or one direct commit on the main branch. A pull request with many commits counts once. A merge that only brings together pull requests counts as those pull requests. Where a project adds a pull request's commits one by one, without a merge, each counts as a direct commit.
- Left out: bots, version bumps, dependency updates, reverts, moved files, spacing, and lock, generated, vendored, translation, document and image files. Anything left with under 10 changed code lines doesn't count.
- A change of 100 or more code lines is 1 point and one of 10 to 99 lines is half a point. Added and removed lines both count.

With N weeks in the window and p points in a week:

1. Cap each week at 20 points: c = min(20, p).
2. Average over every week, empty ones included: a = (sum of c) / N.
3. How much = 60 × min(1, ln(1 + a) / ln 7).
4. How steady = 40 × (weeks with p of 1 or more + half the weeks with p of 0.5) / N.
5. Score = how much + how steady, to one decimal.

Syncthing has 33.5 points over 26 weeks, with 16 full weeks, 6 half weeks and 4 empty ones: 25.5 + 29.2, a C.

Count every commit that reached the main branch in the window, not only first parents. In October 2026 Kdenlive merged `master` into `work/audiolevels` and then moved `master` onto it, so first parents alone skip seven weeks of work and give 77.1 instead of 96.7.

Pull requests opened and merged cover the same weeks and don't set the grade. We leave them off where they cover more than the app.

All of an app's main repositories count together. LilyPond and Frescobaldi share one guide entry, so their weekly points are added. An app that ships another project's program nearly unchanged is graded on that project.

Where the public code isn't where the work shows, we count the release notes with the closed-source rule: ONLYOFFICE publishes its code in batches, and draw.io publishes each release as one commit.

## Closed source

60 × min(1, improvements / 12) + 40 × min(1, month points / 6), over December 2025 to November 2026, from what the maker announced. A month with a real improvement is 1 point, and a month with only documented fixes is 0.5. A new version number alone, marketing, a price change or repackaging earns nothing. One yearly update with nothing else can't get above C. An F means the product has ended, or we read all 12 months and found nothing.

## Missing records

Records we couldn't read are not zeros. An app whose count is incomplete keeps its earlier grade.

## Data

- [Scores](scores.json) has each finished count: weekly counted changes and points for open source, and improvement and month totals with a source for closed source.
- [Earlier grades](kept.json) are what an unfinished app keeps.
