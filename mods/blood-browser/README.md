# Blood Browser Local

**Testing only.** The Blood Browser engine has not had a security audit. Read the [upstream security guidance](https://github.com/context-dot-dev/blood-browser/blob/v0.1.14/SECURITY.md) before use. Keep credentials and sensitive content out of the app.

This is an independent Apple silicon interface for the [Context.dev headless engine](https://github.com/context-dot-dev/blood-browser/tree/v0.1.14). Electron draws the window and controls. Blood renders each document, handles events and produces the image shown in the window. The Chrome style and Arc sidebar change the controls. Neither layout launches the corresponding browser or connects to a personal browser profile.

## Offline testing edition

Use the guide links, open another tab, or choose **Write** to render a short article from plain text. Compare the page with the extracted Markdown, copy the Markdown or save the PNG. The article is held in memory. Chrome style can import user-selected bookmark or Takeout history exports as metadata. Test with synthetic data. Local bookmarks, imports and tab state persist in the managed profile.

The release excludes the web broker and its sandbox profile. Blood runs with a minimal environment in a separate macOS sandbox without network access. The optional local control socket supports reading and navigating the bundled guide after a session grant. The socket cannot inspect imports or articles. Turning the grant off or quitting revokes access.

The experimental development host also has a trusted public HTTPS mode. In that mode, the host checks public DNS answers and pins the connection to a validated IPv4 address. Blood receives responses over a private pipe. Grants last until cleared or the app quits. Pages can run JavaScript, send GET requests within their grants, and see your public IP. Forms, credentials, cookies, typed page input and ordinary cross-site redirects are unsupported. Opening a different site requires consent. Some pages lose styling, fail to load or crash. Reloading, resizing or switching tabs can reset a page. The active page expires after five minutes.

## Packaging

Use macOS 15 or later on Apple silicon and Node 24. From this directory, run the following in a clean checkout with an empty output directory.

```sh
npm ci --prefix host --ignore-scripts --no-audit --no-fund
node host/node_modules/electron/install.js
node host/package.mts "$out"
node release/bundle.mts check "$out/Blood Browser Local.app"
```

The packager checks the upstream archive, unpacked executable and both license files. To verify cached inputs, run `node host/package.mts --verify-inputs "$inputs"`. For an offline package, append `--offline "$inputs"` to the packaging command.

The manual release workflow on main signs and notarizes the app and disk image, verifies the mounted copy, and runs `host/smoke.mts` in an isolated managed profile. The signed engine has a new digest. The signing step pins that digest inside the app before signing the outer bundle. The default workflow produces test artifacts. Publishing a versioned testing prerelease is a separate workflow option. Desktop needs the verified release manifest before it can offer the app.
