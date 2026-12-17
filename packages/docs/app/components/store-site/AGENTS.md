# Website Store

Use the latest Desktop Store as the reference when changing listings, artwork or navigation. The website builds independently of the desktop checkout.

- Compare Discover, Apps and Mods with Desktop’s launcher. Check the apps actually offered on a clean installation before adding anything from the gallery. Match collection order, featured picks, visibility rules and public link slugs. Keep T3 Code browsable on the web. Installed state belongs to Desktop.
- In this directory, update the browse groups in `store-content.ts` and mod entries in `store-mods-data.ts`. Keep old app detail URLs working. Refresh the star snapshot with the catalog. Check the homepage shelves too.
- Use the same public screenshots and mod icons as Desktop. Inspect them for private data, keep credits with the files and update dimensions. Never import private code, account data or machine-specific paths into this site.
- Run the Store tests from `packages/docs` with `pnpm exec vitest run app/components/store-site`. Check category, app, mod and search links from Desktop in a clean session. Inspect narrow and wide layouts.
