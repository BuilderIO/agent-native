import type { Dispatch, SetStateAction } from "react";

import { useMailSnippetList } from "../snippets/use-mail-snippets";
import { PaletteSnippetResults } from "./command-palette";
import { PaletteSnippetMetricsCommand } from "./command-palette/PaletteSnippetMetricsCommand";
import type { LocalMailSnippet } from "./LocalCompose";

export function MailSnippetCommandRegion({
  t,
  query,
  onInsertSnippet,
  closeCommandPalette,
  setSnippetMetricsOpen,
  showMetrics = false,
}: {
  t: (key: string, options?: Record<string, unknown>) => string;
  query: string;
  onInsertSnippet: (snippet: LocalMailSnippet) => void;
  closeCommandPalette: () => void;
  setSnippetMetricsOpen: Dispatch<SetStateAction<boolean>>;
  showMetrics?: boolean;
}) {
  const { snippets, loaded } = useMailSnippetList();
  return (
    <>
      <PaletteSnippetResults
        actionLabel={t("mail.compose.insertSnippet")}
        emptyLabel={loaded ? t("mail.workspace.paletteNoSnippets") : undefined}
        onSelectSnippet={(snippet) => {
          onInsertSnippet(snippet);
          closeCommandPalette();
        }}
        query={query}
        snippets={snippets}
      />
      {showMetrics ? (
        <PaletteSnippetMetricsCommand
          label={t("mail.workspace.paletteSnippetMetricsOpen")}
          onOpenMetrics={() => {
            closeCommandPalette();
            setSnippetMetricsOpen(true);
          }}
          query={query}
        />
      ) : null}
    </>
  );
}
