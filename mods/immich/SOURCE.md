# Immich for Agent-Native Desktop

This unofficial edition runs the upstream [Immich v3.4.3 release](https://github.com/immich-app/immich/releases/tag/v3.4.3)
locally. It uses the matching Svelte web app and server in the
[official image](https://github.com/orgs/immich-app/packages/container/immich-server/1782126780?tag=v3.4.3).
The original project and its contributors retain their copyrights and trademarks.

## Source and license

[Download the corresponding upstream source](https://github.com/immich-app/immich/archive/3cda48cf1587ab1d7bece6a52418bc78b4f98789.tar.gz)
or inspect [the pinned tree](https://github.com/immich-app/immich/tree/3cda48cf1587ab1d7bece6a52418bc78b4f98789).
The upstream build recipe is in `server/Dockerfile`. Its web stage compiles
`web/` with the matching SDK, translations and lockfile. The final image includes
the web build in `/build/www`. Get pulls public images by digest. Desktop does
not bundle a rebuilt Immich executable.

Immich and the changes in this directory are available under the [GNU Affero
General Public License version 3](LICENSE). Agent-Native added the following
optional web changes on 2026-12-17. Their editable files are their complete
source. There is no compile step. Load the selected styles as stylesheets and
scripts as deferred scripts in the page head, then load `source.js` to provide
the sidebar source offer.

- `rank-sharpness/mod.js` ranks the current duplicate group by local edge
  contrast. It changes display order only. Noise can also increase the score.
- `compare-details/mod.js` links zoom and pan in the Photos viewer. Select
  two images, open the menu and choose Compare details. Click a pane to
  make it the target of Favorite. Escape returns to the selection.
- `selection-focus/mod.css` dims unselected photos in the native grid.
- `thumbnail-privacy/mod.css` blurs unfocused thumbnails in the grid. A blur
  is a display preference and provides no access control.
- `library-shortcuts/mod.js` activates existing sidebar links with Alt +
  Shift + 1, 2 and 3. It leaves editing, dialogs and active selections alone.

With a mod enabled, expand **Immich source (AGPLv3)** in the sidebar for the
upstream archive address and the exact active files. Preserve notices and
supply matching source, including modifications and build instructions, with
redistributed versions. If offering a modified version over a network, provide
a prominent free source offer to its remote users under section 13.

## Local library

A local Docker Engine on x64 Linux and Compose 2.23.1 or later are required.
The [release Compose definition](https://github.com/immich-app/immich/blob/3cda48cf1587ab1d7bece6a52418bc78b4f98789/docker/docker-compose.yml)
supplies the PostgreSQL/VectorChord and Valkey image pins. The Desktop project
publishes no container ports, mounts no host photo folders and disables
network-dependent features including map tiles and machine learning. The
file-based configuration makes server-wide settings read-only.

Create the first administrator in Immich and sign in there. The guest has its
own browser storage. Desktop checks the public server version before opening
the tab. Uploads, originals, albums and sign-out use Immich's authentication
and permission checks. The server, database and queue run only for the tab's
session under normal shutdown.

Removal keeps the guest profile, library identity and Docker volumes for
media, PostgreSQL, Valkey and private database configuration. Reinstall with
the same profile and Docker engine to reopen the library. Preserve the profile
and volumes together. Removing Docker data can permanently destroy the library.
