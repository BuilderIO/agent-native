# What we tested in Preview and Stirling PDF

December 28, 2026, on Macs with macOS 26.6.2. Neither app is in the feature table on the Acrobat page.

## Preview 11.0

| Job                                                                                | Result                                                                                                                               |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Fill in forms                                                                      | Yes. We filled in a name and a checkbox on an IRS W-9, and both were in the saved file. We didn’t test older XFA forms.              |
| Change existing text                                                               | No. Preview only adds text on top.                                                                                                   |
| Comments and markup                                                                | Yes. A highlight and a note were saved as standard PDF annotations. The note carries the name of your Mac account.                   |
| Rearrange pages                                                                    | Yes. We deleted, rotated and inserted pages.                                                                                         |
| Join PDFs                                                                          | Partly. All the text arrived. The first file kept its bookmarks and the second lost them.                                            |
| Make a scan searchable                                                             | It didn’t work in our test. We exported a scanned page twice with Embed Text turned on, and the copy had no text. We don’t know why. |
| Read text in a picture                                                             | Yes, in a PNG, including the accents in “José Álvarez”. It didn’t work on our scanned PDF.                                           |
| Redact for good                                                                    | Yes. The redacted line was gone from the saved file, and the bookmarks were still there.                                             |
| Scan from a scanner                                                                | Not tested. The menu has Import from Scanner, but we had no scanner.                                                                 |
| Sign with a certificate                                                            | We found no such tool. Preview adds a drawn or photographed signature, which we didn’t test.                                         |
| Export to Word, correct recognized text, compare versions, add a trusted timestamp | We found no menu item or tool for these.                                                                                             |

We also turned the first page and deleted the second in 23 public IRS forms and publications. All 23 saved copies kept both changes. We compared 784 remaining pages with the originals and saw no difference. We used the Mac’s own PDF software for that comparison, which Preview also uses. We didn’t open the copies in Acrobat. These aren’t the 23 files we used for the apps on the page, so the counts can’t be compared.

## Stirling PDF 3.6.3

We used the Mac app from the maker’s GitHub page without an account.

| Job                     | Result                                                                                                                                                                                                                      |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fill in forms           | Yes. It can also add a form field.                                                                                                                                                                                          |
| Change existing text    | Yes. The lines around the change don’t move to fit.                                                                                                                                                                         |
| Rearrange pages         | Yes, with a catch. Saving from Page Editor dropped all 17 bookmarks. The separate Rotate and Remove Pages tools kept them.                                                                                                  |
| Join PDFs               | Yes. Each file got a bookmark, but its own bookmarks were flattened to one level.                                                                                                                                           |
| Redact for good         | Partly. The default setting refused because it couldn’t verify the result. Convert to PDF-Image removed the text by turning every page into a picture, and the file grew from 40 to 314 MB. We didn’t try manual redaction. |
| Sign with a certificate | Yes, using the panel’s Save button. A copy made with Save a copy had a broken signature. We saw that once and didn’t repeat it.                                                                                             |
| Add a trusted timestamp | Yes. It needs an internet connection.                                                                                                                                                                                       |
| Make a scan searchable  | Not without an account.                                                                                                                                                                                                     |
| Work offline            | Yes. We joined two files with the app’s network access blocked.                                                                                                                                                             |

The main Save button replaces your original without asking. Save a copy doesn’t.

We turned every page and removed the first in 23 other public PDFs. All 23 kept both changes, and their text, comments and bookmarks matched the originals. These aren’t the files we used for the apps on the page either.
