# OpenCode 2.7.0 and Pi 1.12.0

December 29, 2026. Both terminal apps used GPT-6.3 Astra at medium effort on the same subscription. Each pair started together on separate clean copies. Each app received one request per run. Three repetitions per app and task gave 18 runs. Only runs in clean directories outside the home folder count. Earlier trials omitted Node from one environment or included extra Claude skills from a parent folder. The videos illustrate the interfaces and are separate from the timed runs.

[Run data](runs.csv) includes elapsed seconds, token counts and independent check results. Total tokens include uncached input, cached input and output. The first request is part of the total. Median elapsed time and median token count are calculated independently. The cached portion of a bar comes from the run with the median total. These figures cannot establish subscription charges or performance on larger repositories.

## Record search

> Add a search box above the records. As I type, show only the records whose title or artist matches, ignoring upper and lower case, and update the record count. If nothing matches, show "No records found". Read index.html, app.js and styles.css first.

## Checkout

> Customers report three wrong totals. An order of exactly $50.00 is charged for shipping. An order that drops below $50.00 after a discount still ships free. SPRING10 on 100 stickers at $0.15 each takes off $2.00 instead of $1.50. Find the causes, fix them, and add a test for each one. Run the tests when you finish.

## Book status

> Add a reading status to every book: "to-read", "reading" or "finished". Books without one are "to-read". The API should accept status when adding a book, return it, and reject any other value with a 400 and the error "Status must be to-read, reading or finished". GET /api/books?status=reading should return only matching books. Show the status as a new last column on the page and in the CSV export. Update the README and the tests, then run the tests.

## Pi development

[Pi source](https://github.com/earendil-works/pi/tree/d5c6ac060b2949b62a0ff274da7e27fb10ed0cbb/packages/coding-agent). Applied the [activity rules](../../activity/README.md) to packages/coding-agent from June 29 through December 27, 2026 UTC. Counted code changes in the package, including tests, excluding the rest of the monorepo. Counted merged pull requests once using the first-parent diff and direct changes by commit. Both projects had qualifying changes in all 26 weeks. The graphs measure activity, not stability.

## Pi user feedback

Searched Hacker News comments by date for pi.dev, pi-coding-agent, pi-mono and pi coding agent. Of 55 distinct comments from November 8 to December 26, 2026, 22 expressed a firsthand opinion. Excluded questions, bare links, secondhand accounts and comments about a provider alone. This sample represents one developer forum. Quotes in the article illustrate the products and are separate from the count.

- Positive (19) [51025728](https://news.ycombinator.com/item?id=51025728), [51012819](https://news.ycombinator.com/item?id=51012819), [51004580](https://news.ycombinator.com/item?id=51004580), [51003268](https://news.ycombinator.com/item?id=51003268), [50954675](https://news.ycombinator.com/item?id=50954675), [50940684](https://news.ycombinator.com/item?id=50940684), [50859946](https://news.ycombinator.com/item?id=50859946), [50857714](https://news.ycombinator.com/item?id=50857714), [50751648](https://news.ycombinator.com/item?id=50751648), [50690922](https://news.ycombinator.com/item?id=50690922), [50605022](https://news.ycombinator.com/item?id=50605022), [50546972](https://news.ycombinator.com/item?id=50546972), [50501275](https://news.ycombinator.com/item?id=50501275), [50464996](https://news.ycombinator.com/item?id=50464996), [50454536](https://news.ycombinator.com/item?id=50454536), [50421037](https://news.ycombinator.com/item?id=50421037), [50419852](https://news.ycombinator.com/item?id=50419852), [50413835](https://news.ycombinator.com/item?id=50413835), [50411505](https://news.ycombinator.com/item?id=50411505)
- Mixed (1) [50414054](https://news.ycombinator.com/item?id=50414054)
- Negative (2) [50858762](https://news.ycombinator.com/item?id=50858762), [50715573](https://news.ycombinator.com/item?id=50715573)
