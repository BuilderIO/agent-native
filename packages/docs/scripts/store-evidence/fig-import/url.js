export const fileURLToPath = (url) => new URL(url).pathname,
  pathToFileURL = (path) => new URL(path, location.href);
