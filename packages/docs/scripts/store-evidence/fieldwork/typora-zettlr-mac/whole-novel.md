# Typing and searching in a whole novel

December 28, 2026

We opened _Moby-Dick_ as one Markdown file in Typora 1.14.18 (free trial), MarkText 0.24.0 and Zettlr 4.11.1. All three ran on one Mac with an M4 chip, 16 GB of memory, macOS 26.6.2 and a 60 Hz screen. There were three rounds, and the apps took turns going first.

| Median wait                           | Typora | MarkText | Zettlr |
| ------------------------------------- | -----: | -------: | -----: |
| Type one letter (60 per app)          |  56 ms |   106 ms |  50 ms |
| Longest letter                        |  82 ms |   123 ms |  73 ms |
| Find a word near the end (15 per app) | 231 ms |   237 ms | 120 ms |
| Longest search                        | 238 ms |   256 ms | 123 ms |

These times have no grades. Every wait was well under a second, and a grade needs at least three longer jobs.

- **Typing:** from pressing a key to the first screen picture showing the letter. We typed at the end of the same paragraph in the middle of the book.
- **Search:** we put the invented word “lanternz” in the Epilogue once. Typora and MarkText search as you type, so their clock starts at the last letter. Zettlr waits for Return, so its clock starts there. Its shorter time isn’t directly comparable.
- **Precision:** one reading is no finer than about 17 ms, so Typora and Zettlr were equal at typing, and Typora and MarkText at searching.
- **Adjusted readings:** in two of Zettlr’s 15 searches, the word was already highlighted when a toolbar changed later. We counted the highlight. Without that adjustment, its median is 122 ms.
- **Setup:** Typora used an existing profile, and the other two had new ones.

The book has 1,229,055 bytes and about 212,000 words (SHA-256 `79d0e3a7cd7cbe1d2043c0dc824c8cb8460dfd547da115ff2427de77e4cc67f0`). It comes from [Project Gutenberg](https://www.gutenberg.org/ebooks/2701). We left out its title page, contents list and transcriber’s note. This is one book, one Mac and one place in the text. Our other speed test uses a longer file with two novels, so its times aren’t comparable.
