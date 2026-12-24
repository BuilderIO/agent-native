# Website Store

Use the latest Desktop Store as the reference when changing listings, artwork or navigation. The website builds independently of the desktop checkout.

- Compare Discover, Apps and Mods with Desktop’s launcher. Check the apps actually offered on a clean installation before adding anything from the gallery. Match collection order, featured picks, visibility rules and public link slugs. Keep T3 Code browsable on the web. Installed state belongs to Desktop.
- In this directory, update the browse groups in `store-content.ts` and mod entries in `store-mods-data.ts`. Keep old app detail URLs working. Refresh the star snapshot with the catalog. Check the homepage shelves too.
- Use the same public screenshots and mod icons as Desktop. Inspect them for private data, keep credits with the files and update dimensions. Never import private code, account data or machine-specific paths into this site.
- Run the Store tests from `packages/docs` with `pnpm exec vitest run app/components/store-site`. Check category, app, mod and search links from Desktop in a clean session. Inspect narrow and wide layouts.

## Reviewing comparisons

Read the whole rendered article at desktop and phone widths. From the opening alone, can a newcomer explain the choice and why each tool might suit them? Introduce the problem before recommending anything. Compare the same everyday tasks side by side, then show an example that makes the difference visible. Put setup details, exceptions and FAQs where the reader needs them. Keep consequential limits near the decision they affect.

Check claims against primary sources and real use. Translate test findings into consequences for readers. Keep test procedures in the evidence. Read just the headings and highlighted phrases in order, then read the transitions aloud. Compare against a strong independent article and identify what this one helps a reader decide more easily. Revise the weakest part and inspect the full page again, including other guides that share the layout.

Give readers a reason to trust a recommendation. Where a feature table leaves a hard choice, walk through one familiar situation and explain what would change your pick. Distinguish a recommendation from a firsthand observation. Credit outside experiences directly. Skip the extra paragraph when the example or table already does that job.
