# OpenCode 2.7.0 and Pi 1.12.0

December 29, 2026. Both terminal apps used GPT-6.3 Astra at medium effort on the same subscription. Each pair started together on separate clean copies. Each app received one request per run. Three repetitions per app and task gave 18 runs. Only runs in clean directories outside the home folder count. Earlier trials omitted Node from one environment or included extra Claude skills from a parent folder. The videos illustrate the interfaces and are separate from the timed runs.

[Run data](runs.csv) includes elapsed seconds, token counts and independent check results. Total tokens include uncached input, cached input and output. The first request is part of the total. Median elapsed time and median token count are calculated independently. The cached portion of a bar comes from the run with the median total. These figures cannot establish subscription charges or performance on larger repositories.

## Record search

> Add a search box above the records. As I type, show only the records whose title or artist matches, ignoring upper and lower case, and update the record count. If nothing matches, show "No records found". Read index.html, app.js and styles.css first.

## Checkout

> Customers report three wrong totals. An order of exactly $50.00 is charged for shipping. An order that drops below $50.00 after a discount still ships free. SPRING10 on 100 stickers at $0.15 each takes off $2.00 instead of $1.50. Find the causes, fix them, and add a test for each one. Run the tests when you finish.

## Book status

> Add a reading status to every book: "to-read", "reading" or "finished". Books without one are "to-read". The API should accept status when adding a book, return it, and reject any other value with a 400 and the error "Status must be to-read, reading or finished". GET /api/books?status=reading should return only matching books. Show the status as a new last column on the page and in the CSV export. Update the README and the tests, then run the tests.
