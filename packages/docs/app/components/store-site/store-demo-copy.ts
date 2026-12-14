import { useT } from "@agent-native/core/client/i18n";

/**
 * Copy for the homepage demos. Every string has an English fallback, so the
 * demos read correctly in any locale until translations land.
 */
export function useSceneCopy() {
  const t = useT();
  const s = (key: string, defaultValue: string) =>
    t(`store.scene.${key}`, { defaultValue });
  return {
    storeTitle: s("storeTitle", "App Store"),
    search: s("search", "Search apps"),
    figSummary: s("figSummary", "Design, edit and share"),
    photoSummary: s("photoSummary", "Edit photos"),
    deckSummary: s("deckSummary", "Build slide decks"),
    codeSummary: s("codeSummary", "Code with agents"),
    drawSummary: s("drawSummary", "Sketch diagrams"),
    audioSummary: s("audioSummary", "Record and mix"),
    videoSummary: s("videoSummary", "Cut video"),
    noteSummary: s("noteSummary", "Write and organize"),
    heroPrompt: s(
      "heroPrompt",
      "Make the poster say Sunset and warm up the colors",
    ),
    heroHeadline: s("heroHeadline", "Sunset"),
    heroLabel: s(
      "heroLabel",
      "In the app store, Claude is connected and FigCraft is installed. A prompt changes the poster headline, then three mods from the Mod Store change FigCraft's look and layout.",
    ),
    connectClaude: s("connectClaude", "Connect Claude"),
    claudeConnected: s("claudeConnected", "Claude connected"),
    get: s("get", "Get"),
    open: s("open", "Open"),
    modStore: s("modStore", "Mod Store"),
    modsSearch: s("modsSearch", "Search mods"),
    modsTab: s("modsTab", "Popular"),
    modMidnight: s("modMidnight", "Midnight"),
    modMidnightBy: s("modMidnightBy", "@maya"),
    modMidnightBody: s("modMidnightBody", "A dark theme for the whole editor"),
    modDock: s("modDock", "Left Dock"),
    modDockBy: s("modDockBy", "@devon"),
    modDockBody: s("modDockBody", "Tools float in a slim bar on the left"),
    modFocus: s("modFocus", "Focus Mode"),
    modFocusBy: s("modFocusBy", "@priya"),
    modFocusBody: s("modFocusBody", "Hide the left panel and keep the canvas"),
    installThree: s("installThree", "Install 3 mods"),
    installLabel: s(
      "installLabel",
      "Before and after: T3 Code with its default sidebar, then with the Simple Sidebar mod installed from the Mod Store.",
    ),
    installBefore: s("installBefore", "Before"),
    installAfter: s("installAfter", "After"),
    installButton: s("installButton", "Install"),
    installing: s("installing", "Installing"),
    installed: s("installed", "Installed"),
    sidebarThreads: s(
      "sidebarThreads",
      "Migrate billing tables|Draft release notes|Update docs|Fix export timeout|Choose app icon|Review signup copy|Test checkout",
    ).split("|"),
    promptLabel: s(
      "promptLabel",
      "A prompt adds a text tool to FigCraft and edits the poster headline.",
    ),
    promptCaption: s(
      "promptCaption",
      "Describe a change and your agent builds it into the app.",
    ),
    promptText: s(
      "promptText",
      "Add a text tool and lock the poster so no one edits it by accident",
    ),
    promptBuilding: s("promptBuilding", "Building your change"),
    promptDone: s("promptDone", "Poster locked"),
    agentLabel: s(
      "agentLabel",
      "A comment in FigCraft asks Claude to update the poster and add it to the deck in DeckCraft.",
    ),
    agentCaption: s(
      "agentCaption",
      "One agent works across your apps and the data they share.",
    ),
    comment: s(
      "comment",
      "@Claude make the poster say Sunset and add it to the Q3 deck",
    ),
    working: s("working", "Updating the poster..."),
    replied: s(
      "replied",
      "Done. The poster says Sunset and it is in the Q3 deck.",
    ),
    deckAdded: s("deckAdded", "Added to Q3 deck"),
    layers: s("layers", "Layers"),
    layerNames: s("layerNames", "Headline|Subtitle|Sun|Sea|Background").split(
      "|",
    ),
    posterTitle: s("posterTitle", "Summer Fest"),
    posterTitleNew: s("posterTitleNew", "Sunset"),
    posterSub: s("posterSub", "Live music by the sea"),
    doc: s("doc", "Poster"),
    locked: s("locked", "Locked"),
    modsButton: s("modsButton", "Mods"),
    deckTitle: s("deckTitle", "Q3 review"),
    deckName: s("deckName", "Q3 deck"),
  };
}

export type SceneCopy = ReturnType<typeof useSceneCopy>;
