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
    heroLabel: s(
      "heroLabel",
      "Connect Claude, browse the Store and customize FigCraft, Mail and T3 Code using prompts and mods.",
    ),
    connect: s("connect", "Connect your AI"),
    connectInfo: s(
      "connectInfo",
      "Use your existing ChatGPT or Claude subscription to customize apps. Your plan’s usage limits apply.",
    ),
    explore: s("explore", "Explore without AI"),
    ready: s("ready", "Claude is ready to use."),
    next: s("next", "Continue"),
    get: s("get", "Get"),
    open: s("open", "Open"),
    store: s("store", "Store"),
    discover: s("discover", "Discover"),
    installed: s("installed", "Installed"),
    myApps: s("myApps", "My Apps"),
    apps: s("apps", "Apps"),
    more: s("more", "More apps"),
    newChat: s("newChat", "New chat"),
    recent: s("recent", "Recent"),
    searchMods: s("searchMods", "Search mods"),
    install: s("install", "Install"),
    installing: s("installing", "Installing…"),
    ask: s("ask", "Ask anything"),
    editing: s("editing", "Updating the app…"),
    promptLabel: s(
      "promptLabel",
      "Ask Claude to add one-click PNG export to FigCraft.",
    ),
    installLabel: s(
      "installLabel",
      "Install Simple Sidebar and Inbox together in T3 Code.",
    ),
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
