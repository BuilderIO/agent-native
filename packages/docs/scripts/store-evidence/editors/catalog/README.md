# Extension availability in VS Code (OSS)

On December 20, 2026 we checked every recommended extension in three public projects. This sample represents web and editor development. Seven recommendations come from VS Code itself, so Microsoft tooling has a large influence on this result.

| Project                                                                                                                     | Marketplace | Open VSX |
| --------------------------------------------------------------------------------------------------------------------------- | ----------: | -------: |
| [VS Code](https://github.com/microsoft/vscode/blob/281d13b6dbb0010824c5a15b782d9f71639e9008/.vscode/extensions.json)        |         7/7 |      3/7 |
| [TypeScript](https://github.com/microsoft/TypeScript/blob/fa381208a351c8293d38ea796aed80374e92b87a/.vscode/extensions.json) |         2/2 |      2/2 |
| [Vue](https://github.com/vuejs/core/blob/f6d7e14af7f5c581dff512dc510a6b3be4de25fa/.vscode/extensions.json)                  |         1/1 |      1/1 |

The [Store build uses code-server](https://coder.com/docs/code-server/FAQ), which defaults to Open VSX. The compatibility score is the share of these ten unique IDs listed there, 60 out of 100. We did not install the extensions, compare their code or test activation. Other catalogs, manual VSIX installation, alternative extensions and publisher permissions are outside the test.

## Repeat the lookup

1. Read only the recommendations array in each pinned file. Deduplicate publisher and extension IDs ignoring case. Keep the full ID for each request.
2. Check each ID at `https://marketplace.visualstudio.com/items?itemName=ID`. Verify status 200 and the listing title.
3. Split each ID at its first dot. Request `https://open-vsx.org/api/PUBLISHER/EXTENSION` and compare the returned namespace and name with the ID, ignoring case. Check misses independently with `https://open-vsx.org/api/-/query?extensionId=ID`. All four misses returned both a 404 on the direct lookup and zero matches on the query. Treat timeouts and other service errors as unresolved.
4. Compare against [the saved responses and versions](./results.json). Both catalogs can change.
