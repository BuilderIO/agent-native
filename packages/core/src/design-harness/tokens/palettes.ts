// Optional tokens for new screens. Each accent doubles as text on both surfaces.
function palette(
  primary: string,
  surface: string,
  text: string,
  muted: string,
  accent: string,
) {
  return {
    "--color-primary": primary,
    "--color-surface": surface,
    "--color-text": text,
    "--color-text-muted": muted,
    "--color-accent": accent,
    "--color-accent-text": accent,
    "--color-on-accent": primary,
    "--color-border": muted,
  };
}

export const palettes = {
  clay: palette("#fff9f2", "#f6e9dc", "#2d1e12", "#70513e", "#983513"),
  signal: palette("#0d1b2b", "#182b41", "#f6faff", "#b9cde1", "#ffc147"),
  traffic: palette("#ff682c", "#ff8857", "#190e08", "#3c1c10", "#25134e"),
  glacier: palette("#edf6fc", "#ffffff", "#0d1c2d", "#425e79", "#025990"),
  ultraviolet: palette("#111122", "#1d1e3a", "#f6f4ff", "#c2bae4", "#6ef5ff"),
  cobalt: palette("#ffffff", "#eef3ff", "#0b1c36", "#465878", "#134ed4"),
  orchard: palette("#f9faec", "#eaefdc", "#162317", "#4b6147", "#385721"),
  grove: palette("#102d26", "#203e37", "#f2ffec", "#c2d9be", "#b2e675"),
  brick: palette("#401912", "#5c251c", "#fff2dd", "#f2c2ac", "#ffbf6d"),
  lilac: palette("#fbf5ff", "#f0e6f6", "#2b1933", "#655075", "#853570"),
  mist: palette("#edf0ff", "#ffffff", "#191835", "#4d5273", "#423eaf"),
  carbon: palette("#ffffff", "#f3f3f3", "#151515", "#595959", "#101010"),
  apricot: palette("#1d1919", "#322928", "#fff6ec", "#d2bdb5", "#ffab8b"),
  gilt: palette("#1e1c19", "#35312b", "#fff9e5", "#d6c9a5", "#e8bc66"),
  lagoon: palette("#f3fffd", "#e1f6f5", "#0d2632", "#3d5f68", "#00655c"),
  rose: palette("#fff4f6", "#fbe0e7", "#291724", "#684555", "#a21d43"),
  saffron: palette("#ffcf40", "#ffdf7c", "#1c1302", "#5b4217", "#85260c"),
  lime: palette("#deff68", "#edffa6", "#1e230c", "#464e1f", "#134f35"),
  ember: palette("#271b12", "#402914", "#fff8ef", "#ecc6a0", "#ff9f37"),
  phosphor: palette("#0b1b17", "#112f27", "#e1fff4", "#a0cfbf", "#61ffa6"),
  dusk: palette("#211830", "#302344", "#fff2fe", "#d2b9dc", "#ff9fce"),
  plum: palette("#fffaff", "#f5edff", "#2a1040", "#695277", "#6624b1"),
  cosmos: palette("#1d154a", "#2d2367", "#f3f1ff", "#cfc6f6", "#c5afff"),
  steel: palette("#eeefeb", "#ffffff", "#1b201f", "#505855", "#9e2716"),
  sand: palette("#fff9ec", "#f4ead6", "#282316", "#655433", "#6d4702"),
  parchment: palette("#f8f4ea", "#fffdf7", "#22221e", "#59594a", "#15386a"),
};
