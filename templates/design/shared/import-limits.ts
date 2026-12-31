/** The largest frame of HTML `import-design-source` accepts, in bytes. */
export const MAX_FIG_FRAME_HTML_BYTES = 2 * 1024 * 1024;

/**
 * The largest screen a .fig file import keeps. Saving an edited screen sends
 * all of its HTML, and hosted functions reject bodies over about 6 MB.
 */
export const MAX_FIG_FILE_FRAME_HTML_BYTES = 5 * 1024 * 1024;
