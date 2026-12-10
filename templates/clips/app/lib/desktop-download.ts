// oracle-change(templates/clips/app/lib/download-release-channel.test.ts): The stable desktop installer replaces the download channel selector.
export const desktopDownloadPath = "/download";
export const desktopReleaseRepository =
  "BuilderIO/agent-native-desktop-releases";
export const desktopDownloadAsset = "Agent-Native-arm64.dmg";
export const desktopDownloadUrl = `https://github.com/${desktopReleaseRepository}/releases/latest/download/${desktopDownloadAsset}`;
