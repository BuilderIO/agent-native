import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

function shouldRetryWithJiti(filePath: string, err: unknown): boolean {
  if (!filePath.endsWith(".ts") || !err || typeof err !== "object")
    return false;
  if ("code" in err) {
    if (err.code === "ERR_UNKNOWN_FILE_EXTENSION") return true;
    if (
      err.code === "ERR_MODULE_NOT_FOUND" &&
      "url" in err &&
      typeof err.url === "string" &&
      err.url.startsWith("file:") &&
      err.url.endsWith(".js")
    ) {
      return existsSync(new URL(err.url.slice(0, -3) + ".ts"));
    }
  }
  return (
    "message" in err && /Unknown file extension ".ts"/.test(String(err.message))
  );
}

export async function importRuntimeSourceModule(
  filePath: string,
): Promise<Record<string, any>> {
  try {
    return await import(/* @vite-ignore */ pathToFileURL(filePath).href);
  } catch (err) {
    if (!shouldRetryWithJiti(filePath, err)) throw err;

    const { createJiti } = await import("jiti");
    const jiti = createJiti(pathToFileURL(filePath).href, {
      interopDefault: true,
    });
    return (await jiti.import(filePath)) as Record<string, any>;
  }
}
