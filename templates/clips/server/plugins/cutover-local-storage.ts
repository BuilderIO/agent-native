import { registerFileUploadProvider } from "@agent-native/core/file-upload";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";

import { writeFile } from "node:fs/promises";
import { extname, join } from "node:path";

export default () => registerFileUploadProvider({
  id: "cutover-local",
  name: "Cutover local files",
  isConfigured: () => !existsSync(".cutover-storage-disabled"),
  async upload({data, filename}) {
    const id = randomUUID() + extname(filename ?? ".webm");
    await writeFile(join(process.cwd(), "public/cutover-media", id), data);
    return { id, provider: "cutover-local", url: "http://127.0.0.1:41867/cutover-media/" + id };
  },
});
