# Agent-Native Docs

This package builds the public docs site for Agent-Native.

For Store changes, use the [page standards](app/components/store-site/AGENTS.md) and [comparison evidence](scripts/store-evidence/README.md).

## Source

- App routes and UI live in `app/`.
- MDX docs are loaded from `../core/docs/content/` by `app/components/docs-content.ts`.
- The left nav is `app/components/docsNavItems.ts`.
- Template landing-page metadata comes from `app/components/TemplateCard.tsx`.
- `scripts/generate-source-index.ts` builds `public/source-index.json` and the
  raw `public/docs-source-index.json` used by server-side documentation actions
  before production builds.
- `app/vite-sitemap-plugin.ts` generates the `sitemap.xml` index and one
  `sitemap-<locale>.xml` per locale during `pnpm build`.

Search is built at runtime from the loaded docs. Public `.md` mirrors are generated from the MDX source for crawlers, agents, and copy-as-markdown. There is no generated `searchIndex.ts` source file.

Public pages hydrate their navigation and controls, but load the assistant sidebar and question composer only when requested. Page content stays mounted while the sidebar loads beside it. Search questions wait for the sidebar before submitting, and panel requests, shortcuts, and chat deep links still activate it. Route warmup is disabled so passive visits do not download JavaScript for neighboring pages.

## Desktop downloads

The [download page](https://www.agent-native.com/download/?utm_source=github&utm_medium=referral&utm_content=readme) offers the Apple silicon Mac installer. Visitors can [join the Windows or Linux waitlist](https://www.agent-native.com/download/?utm_source=github&utm_medium=referral&utm_content=readme#platforms) with an email address. The shared Forms inbox distinguishes those requests by the `desktop_windows_waitlist` and `desktop_linux_waitlist` source values.

## Development

```bash
pnpm --filter @agent-native/docs dev
```

The dev server runs through `agent-native dev` on port 3000.

## Testing

```bash
pnpm --filter @agent-native/docs test
node scripts/guard-template-list.mjs
```

The template-list guard enforces that public template surfaces only include allow-listed templates from `packages/shared-app-config/templates.ts`.

## Build

```bash
pnpm --filter @agent-native/docs build
```

Build output goes to the docs package `dist/` directory. The build also refreshes `public/source-index.json`, `sitemap.xml`, and the per-locale `sitemap-*.xml`.

Set `VITE_APPS_DOMAIN_CUTOVER=true` in the production docs build environment to switch the `/apps` cards and home showcase to the launch apps, each linking to the desktop download page at `/download/`. Every app detail page and its call to action also lead to `/download/`; the site never links people to the hosted apps. Use `?appsCutover=1` to preview the cutover locally with the variable unset.
