import { defineAction } from "@agent-native/core/action";
import { resolveAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { getDb } from "../server/db/index.js";
import {
  trackDesignExported,
  withDesignExportFailureTracking,
} from "../server/lib/design-export-tracking.js";
import {
  buildStandaloneHtml,
  exportFilename,
  trySaveExportFile,
} from "../server/lib/design-export.js";
import { readDesignFilesInEditorOrder } from "../server/lib/design-file-order.js";
import { savedTweakCssVars } from "../server/lib/export-tweaks.js";
import { isBoardFile } from "../shared/board-file.js";
import "../server/db/index.js";

const trackHtmlExportFailures = withDesignExportFailureTracking<{ id: string }>(
  "html",
);

export default defineAction({
  description:
    "Export a design project as a standalone HTML file with Tailwind CSS and Alpine.js included via CDN. " +
    "Bundles HTML, CSS, and default-exported React JSX components into a single page. Components can import React and its JSX runtime. " +
    "Returns the HTML string and suggested filename.",
  schema: z.object({
    id: z.string().describe("Design ID to export"),
  }),
  mcpTool: "search",
  run: trackHtmlExportFailures(async ({ id }, ctx, facts) => {
    const access = await resolveAccess("design", id);
    if (!access) throw new Error(`Design not found: ${id}`);
    facts.designId = id;

    const row = access.resource;
    const db = getDb();

    const files = await readDesignFilesInEditorOrder(db, id);
    const exportFiles = files.filter((file) => !isBoardFile(file.filename));
    facts.fileCount = exportFiles.length;

    const hasJsx = exportFiles.some((file) => file.fileType === "jsx");
    const filesForHtml = hasJsx
      ? (
          await import("../server/lib/standalone-jsx-export.js")
        ).prepareStandaloneJsxFiles(exportFiles)
      : exportFiles;
    const html = buildStandaloneHtml({
      title: row.title,
      files: filesForHtml,
      screenLayout: "stacked",
      tweakCssVars: savedTweakCssVars(row.data),
    });

    const filename = exportFilename(row.title, "html");
    const saveResult = await trySaveExportFile(filename, html);

    trackDesignExported(
      { ...facts, exportFormat: "html", status: "completed" },
      ctx,
    );

    return { html, filename, ...saveResult, fileCount: exportFiles.length };
  }),
});
