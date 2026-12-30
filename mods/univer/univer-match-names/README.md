# Match names

Pair 'Acme, Inc.' with 'ACME Incorporated' across two lists and leave ambiguous matches for review.

- Select your first list of names, open **Match names** from the range context menu, and pick the second list using Univer’s native range picker (on the same sheet or another sheet).
- Corporate suffixes (`Inc.`, `LLC`, `Ltd.`, `Corp.`, `Co.`), punctuation, case, and ampersands are normalized cleanly before scoring token and fuzzy similarity.
- Clear matches, confidence percentages, and tied or borderline rows marked **Needs review** (with their top candidates) are written to a new **Matched Names** sheet. Neither source list is overwritten, and a single **Undo** removes the generated sheet.

Built for the pinned Univer Sheets 1.6.3 edition. Licensed under Apache 2.0, as described in [SOURCE.md](../SOURCE.md).
