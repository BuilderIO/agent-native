# Community mods for the desktop app

Reviewed source mods that the desktop app lists in its Store. Everything in this directory is public, and nothing here is published automatically.

## Layout

```
community-mods/t3/<base>/<id>.t3mod.json
community-mods/t3/<base>/guest-preview-picker-v1/<id>.t3mod.json
```

- `<base>` is the 40-character app revision the mod was made against. The app only lists mods whose base matches the revision it ships with.
- Use the `guest-preview-picker-v1` folder only for edits that require the Desktop browser picker bridge. Earlier clients skip this folder even when their app revision matches.
- `<id>` is the sha256 of the base plus the patch, as written by the app's export.
- `manifest.json` lists every reviewed file with its size and git blob id. The app reads it from `raw.githubusercontent.com`, so Refresh works on shared networks without GitHub API limits. A file that is not listed is never shown.

## Submit a mod

1. In the desktop app, open your mod and choose **Submit for review**. The app saves a `.t3mod.json` file and opens GitHub's upload page for this directory.
2. Fork this repository from your own GitHub account, add the file under `community-mods/t3/<base>/`, and open a pull request.
3. A maintainer reviews the patch. The app never uploads anything for you and never needs access to private code.

## Review

`.github/CODEOWNERS` assigns this directory to the maintainers, and normal pull request review applies.

- Before merging, run `node community-mods/t3/build-manifest.ts` on the pull request branch and commit the updated `manifest.json`.
- Merged means listed. The next Refresh in a compatible app shows the mod.
- Closed means rejected. Nothing is listed.
- A mod must be a plain git diff that touches only text files under `apps/web/src`, stay within the size limits the app enforces, and say what it changes in its `instructions`.

The app validates every downloaded file again before showing it, so a malformed file is skipped rather than installed.
