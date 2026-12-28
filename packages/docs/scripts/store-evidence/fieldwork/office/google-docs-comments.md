# Comments and suggestions from Google Docs

December 28, 2026

We wrote a short document with invented text in Google Docs. It had one comment, one suggested insertion and one suggested deletion. We downloaded it as a Word file (.docx) and checked the file first. All three were in it, so Google Docs lost none of them.

We then opened a copy in each app on one Mac with an M4 chip, 16 GB of memory and macOS 27.2. The only change to the copies was the author’s name, which we replaced with “Reviewer”.

| App                               | Comment on the right words | Suggestions shown as changes | After accepting one, rejecting the other, saving and reopening |
| --------------------------------- | -------------------------- | ---------------------------- | -------------------------------------------------------------- |
| LibreOffice Writer 26.8.4.1       | Yes                        | Both                         | Correct                                                        |
| ONLYOFFICE Desktop Editors 10.0.0 | Yes                        | Both                         | Correct                                                        |
| WordCraft 0.21.0, web edition     | Yes                        | Both                         | Correct                                                        |
| GenOffice Docs 0.15.893           | Yes                        | Both                         | Correct                                                        |

In each app we could edit the text. We accepted the insertion, rejected the deletion, saved a new Word file and opened it again. The comment was still attached to the same words, no changes were left open and the text was right.

- WordCraft is the web edition Get installs from Agent-Native Desktop 0.2.2470. We ran it in Chrome with a fresh profile, not inside Agent-Native Desktop. It showed the comment’s time as “Just now” instead of the original date, though the saved file kept the date.
- Writer’s saved copy leaves out one of the file’s comment parts, `commentsExtended.xml`. We didn’t test what that changes.
- We didn’t test replies, resolved comments, moved text or suggested formatting. We also didn’t try rejecting the insertion and accepting the deletion, or compare the page layout.
