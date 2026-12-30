# How many extensions does each gallery list?

On December 20, 2026, at 18:41 UTC, the [Visual Studio Marketplace](https://marketplace.visualstudio.com/vscode) reported **163,494** VS Code listings and [Open VSX](https://open-vsx.org/) reported **25,477**. The [saved counts](gallery-counts.json) cover all categories. Each bar starts at zero and uses the same scale.

Catalog size alone can’t tell you whether your extensions are available. Our [separate check of ten recommended IDs](README.md) determines the compatibility score. Neither check tests installation or browser support.

## Repeat the count

Send the same public gallery request to both services. The request targets VS Code without a category or search term. Read the total in the response metadata, even though the page contains only one result.

```sh
for url in \
  'https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery?api-version=7.2-preview.1' \
  'https://open-vsx.org/vscode/gallery/extensionquery'
do
  printf '%s\n' "$url"
  curl -fsS \
    -H 'Accept: application/json;api-version=7.2-preview.1;excludeUrls=true' \
    -H 'Content-Type: application/json' \
    -d '{"filters":[{"criteria":[{"filterType":8,"value":"Microsoft.VisualStudio.Code"}],"pageNumber":1,"pageSize":1,"sortBy":1,"sortOrder":2,"pagingDirection":2}],"flags":914}' \
    "$url" |
    jq -e '.results[0].resultMetadata[] | select(.metadataType=="ResultCount") | .metadataItems[] | select(.name=="TotalCount") | .count'
done
```

## Limits

Microsoft’s count varied from 163,494 to 163,496 during repeat requests. Open VSX returned 25,477 each time. Requesting 100 entries returned 100 distinct extension IDs from each service.

An invalid target returned zero results from Microsoft. Open VSX returned its full gallery count even with that target. [Open VSX specializes in VS Code extensions](https://github.com/eclipse-openvsx/openvsx). Its [separate search API](https://open-vsx.org/api/-/search?size=1) reported 25,570 listings. We used the gallery endpoint for both products. We couldn’t establish why the search index differed by 93 listings.

Each service decides which listings it exposes. The counts don’t measure how many extensions the two catalogs share.
