# Skyline source

Skyline is an unofficial client for the Telegram network. It is not made, endorsed or supported by Telegram.

It is a modified copy of [Telegram Web A](https://github.com/Ajaxy/telegram-tt), licensed under the
GNU General Public License version 3 (the `LICENSE` file in this folder and in every Skyline download).

## Rebuild the offline test client

Never supply Telegram credentials to the build. Vite embeds them in the generated JavaScript.
The build produces an unconfigured client for offline verification.

Use Node.js 24 or newer and the `mods/telegram/` directory in the Agent-Native
checkout that matches your test archive. Run `bash build.sh <output-directory>` from that directory.
Choose a new output directory because the script replaces it.

The script fetches [Telegram Web A](https://github.com/Ajaxy/telegram-tt) at revision
`37a8b9bbb9e62ca712076eb5a40799ebfd5405e9` (13.0.6). It applies `001-private-agents.patch` for
the private agent panel and `002-branding.patch` for the Skyline branding, then copies the artwork
from `brand/`. The output includes the GPL, this guide and both patches in `source-patches/`.

This repository and its issue tracker are the contact for a source request.

## Telegram API terms

Skyline follows https://core.telegram.org/api/terms. The sponsored message surfaces in the chat list, the
search results, the message list and the bot ad pane are unchanged. No patch in this folder touches them, and
`SkylineSource.test.ts` fails if one does. Skyline shows no Telegram logo.

## What the private Claude panel sees

Only text typed into its own box. It has no access to chats, drafts, contacts, files, the open page or its
screen, and it never posts into Telegram. The `@` list gains one private entry that opens the panel and
removes the typed `@` text. Each request is answered by a fresh Claude run with no tools, connectors, hooks,
skills or stored session, and it is refused when that cannot be confirmed.
