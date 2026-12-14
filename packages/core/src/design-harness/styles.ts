import { z } from "zod";

import { palettes } from "./tokens/palettes.js";

function typeSet(heading: string, body: string, caption: string, data: string) {
  return {
    "--font-heading": heading,
    "--font-body": body,
    "--font-caption": caption,
    "--font-data": data,
  };
}

const typography = {
  atlas: typeSet(
    "Archivo Black",
    "Public Sans",
    "Public Sans",
    "Fragment Mono",
  ),
  editorial: typeSet(
    "Newsreader",
    "Source Sans 3",
    "Source Sans 3",
    "IBM Plex Mono",
  ),
  atelier: typeSet("Fraunces", "Karla", "Karla", "Inconsolata"),
  stencil: typeSet("Anton", "Archivo", "IBM Plex Mono", "IBM Plex Mono"),
  transit: typeSet("Barlow Condensed", "Barlow", "Barlow", "Barlow Condensed"),
  ledger: typeSet(
    "Zilla Slab",
    "Source Serif 4",
    "Source Sans 3",
    "Source Code Pro",
  ),
  formal: typeSet("Bodoni Moda", "DM Sans", "DM Sans", "DM Mono"),
  gallery: typeSet(
    "Cormorant Garamond",
    "Alegreya Sans",
    "Alegreya Sans",
    "Fira Mono",
  ),
  geometric: typeSet("Sora", "Manrope", "Manrope", "Space Mono"),
  workshop: typeSet(
    "Chakra Petch",
    "IBM Plex Sans",
    "IBM Plex Mono",
    "IBM Plex Mono",
  ),
  dispatch: typeSet("Space Mono", "IBM Plex Sans", "Space Mono", "Space Mono"),
  swiss: typeSet("Archivo", "Public Sans", "Public Sans", "Public Sans"),
  rounded: typeSet(
    "Bricolage Grotesque",
    "Nunito Sans",
    "Nunito Sans",
    "DM Mono",
  ),
  display: typeSet("Dela Gothic One", "DM Sans", "DM Sans", "DM Mono"),
};

const corners = { square: "0px", slight: "4px", soft: "12px", round: "24px" };
const depth = {
  flat: "none",
  edge: "4px 4px 0 var(--color-text)",
  lift: "0 4px 16px color-mix(in srgb, var(--color-text) 12%, transparent)",
  float: "0 16px 48px color-mix(in srgb, var(--color-text) 18%, transparent)",
  inset:
    "inset 0 2px 6px color-mix(in srgb, var(--color-text) 16%, transparent)",
};

const imagery = {
  none: "Let type, spacing and rules carry the hierarchy.",
  diagram:
    "Keep geometry and labels editable. Anchor callouts to the parts they describe.",
  aerial:
    "Show the route or boundary from above. Keep the scale and key visible.",
  reportage:
    "Show a person at work in their real surroundings, with room for a caption.",
  landscape:
    "Frame a wide establishing view. Crop toward the subject on narrow screens.",
  specimen:
    "Isolate the subject against a neutral ground with a visible reference for scale.",
  detail:
    "Pair a complete view with a magnified crop of the material or mechanism.",
  sequence:
    "Repeat a viewpoint across stages so a reader can see exactly what changed.",
  illustration:
    "Carry the same characters, line weight and limited inks across scenes.",
  product:
    "Show the actual task in editable UI with an input, a selection and its result.",
  collage:
    "Arrange cutouts at distinct scales and leave a clean reading area for facts.",
  material:
    "Give forms one light source and preserve crisp labels on an opaque plane.",
  light:
    "Keep the brightest color away from controls and test text against the final field.",
};

function choices<T extends Record<string, unknown>>(values: T) {
  return Object.keys(values) as (keyof T & string)[];
}

const options = {
  palette: choices(palettes),
  typography: choices(typography),
  corners: choices(corners),
  depth: choices(depth),
  imagery: choices(imagery),
};

const allParams = z.strictObject({
  palette: z.enum(options.palette).describe("Surface, text and accent colors."),
  typography: z
    .enum(options.typography)
    .describe("Heading, body, caption and data font pairing."),
  corners: z
    .enum(options.corners)
    .describe("Corner radius for controls and surfaces."),
  depth: z.enum(options.depth).describe("Elevation treatment."),
  imagery: z.enum(options.imagery).describe("Image or diagram direction."),
});
export const styleParamsSchema = allParams.partial();
export type StyleParams = z.infer<typeof styleParamsSchema>;
type Defaults = z.infer<typeof allParams>;

function preset(
  id: string,
  name: string,
  composition: string,
  palette: Defaults["palette"],
  typography: Defaults["typography"],
  imagery: Defaults["imagery"],
  corners: Defaults["corners"] = "square",
  depth: Defaults["depth"] = "flat",
) {
  return {
    id,
    name,
    composition,
    defaults: { palette, typography, imagery, corners, depth },
  };
}

export const DESIGN_STYLES: readonly ReturnType<typeof preset>[] = [
  preset(
    "flight-path",
    "Flight Path",
    "Trace a route across a full-width map. Align its stops with a narrow itinerary.",
    "grove",
    "atlas",
    "aerial",
  ),
  preset(
    "orbit",
    "Orbit",
    "Wrap a moving path around a fixed title. Use its turns to mark milestones.",
    "cosmos",
    "geometric",
    "material",
    "soft",
    "float",
  ),
  preset(
    "contact-sheet",
    "Contact Sheet",
    "Give each stage an equal crop. Use one margin for notes about the changes.",
    "carbon",
    "swiss",
    "sequence",
  ),
  preset(
    "makers-mark",
    "Maker’s Mark",
    "Pair a workshop portrait with a short maker’s note and a strip of material details.",
    "clay",
    "atelier",
    "reportage",
    "slight",
  ),
  preset(
    "exploded-view",
    "Exploded View",
    "Pull a mechanism apart along one axis and label each piece in assembly order.",
    "cobalt",
    "workshop",
    "diagram",
  ),
  preset(
    "signal-board",
    "Signal Board",
    "Lead each row with an oversized time. Align platform numbers and isolate exceptions.",
    "signal",
    "transit",
    "none",
  ),
  preset(
    "broadsheet",
    "Broadsheet",
    "Span the page with a heavy headline. Run a lead photograph flush against its rule.",
    "steel",
    "stencil",
    "reportage",
  ),
  preset(
    "street-grid",
    "Street Grid",
    "Separate sign-sized cells with thick shared gutters. Let one word occupy two cells.",
    "lime",
    "display",
    "none",
  ),
  preset(
    "block-print",
    "Block Print",
    "Stack square posters. Give each a short line in large fixed-width lettering.",
    "traffic",
    "dispatch",
    "none",
    "square",
    "edge",
  ),
  preset(
    "bound-volume",
    "Bound Volume",
    "Keep a vertical title strip beside the reading column. Number chapters along that edge.",
    "brick",
    "ledger",
    "none",
  ),
  preset(
    "invitation",
    "Invitation",
    "Set a formal title in capitals and let one handwritten flourish lead into the date.",
    "gilt",
    "formal",
    "detail",
  ),
  preset(
    "fan-deck",
    "Fan Deck",
    "Center one short promise above overlapping product states with the active one in front.",
    "mist",
    "geometric",
    "product",
    "soft",
    "float",
  ),
  preset(
    "reading-list",
    "Reading List",
    "Follow a centered title with a list of works. Hang dates on the outer margin.",
    "sand",
    "editorial",
    "none",
  ),
  preset(
    "mixing-desk",
    "Mixing Desk",
    "Group raised controls in recessed tracks. Put the current value beside each knob.",
    "glacier",
    "geometric",
    "material",
    "round",
    "inset",
  ),
  preset(
    "scene-cut",
    "Scene Cut",
    "Alternate an establishing view with a close crop that explains the previous scene.",
    "apricot",
    "atlas",
    "landscape",
  ),
  preset(
    "field-window",
    "Field Window",
    "Set a working preview across the horizon line. Continue the story in a narrow column.",
    "grove",
    "editorial",
    "product",
    "slight",
    "lift",
  ),
  preset(
    "paint-stack",
    "Paint Stack",
    "Change solid color at every chapter. Keep the headline and index on one shared axis.",
    "saffron",
    "display",
    "none",
  ),
  preset(
    "night-shift",
    "Night Shift",
    "Frame a live workspace with a dark surround. Put the active result in the center.",
    "ultraviolet",
    "swiss",
    "product",
    "soft",
    "float",
  ),
  preset(
    "travel-log",
    "Travel Log",
    "Let a panorama span the spread. Set a place name beside its coordinates and story.",
    "orchard",
    "ledger",
    "landscape",
  ),
  preset(
    "field-notes",
    "Field Notes",
    "Give a specimen one broad column. Number its features and link each to an observation.",
    "parchment",
    "editorial",
    "specimen",
  ),
  preset(
    "alcoves",
    "Alcoves",
    "Nest a large lead story and two short entries in rounded tonal panels.",
    "lilac",
    "atelier",
    "detail",
    "round",
    "lift",
  ),
  preset(
    "runway",
    "Runway",
    "Stretch a fashion title across a continuous dark page. Divide looks with fine lines.",
    "gilt",
    "formal",
    "reportage",
  ),
  preset(
    "front-page",
    "Front Page",
    "Run a bold rule below the masthead. Balance a large lead story with short side columns.",
    "carbon",
    "editorial",
    "reportage",
  ),
  preset(
    "pedestal",
    "Pedestal",
    "Place a solitary object above a serif title. Leave a quiet band for practical details.",
    "sand",
    "gallery",
    "specimen",
  ),
  preset(
    "polar-light",
    "Polar Light",
    "Concentrate a single glow near the focal object. Keep the outer field dark and still.",
    "cosmos",
    "atlas",
    "light",
  ),
  preset(
    "foam",
    "Foam",
    "Cluster soft forms around a plain central message. Keep small controls clear of the forms.",
    "mist",
    "rounded",
    "material",
    "round",
    "lift",
  ),
  preset(
    "aside",
    "Aside",
    "Break a ruled column with a short italic aside in a tinted band, then return to the grid.",
    "rose",
    "editorial",
    "light",
  ),
  preset(
    "duotone",
    "Duotone",
    "Crop a two-ink dot screen against heavy lettering. Use solid paper behind body copy.",
    "steel",
    "atlas",
    "collage",
  ),
  preset(
    "daybreak",
    "Daybreak",
    "Anchor the headline high in a misty field. Raise a rounded reading panel from below.",
    "plum",
    "geometric",
    "light",
    "round",
    "float",
  ),
  preset(
    "focus-field",
    "Focus Field",
    "Isolate the input against a pool of light. Place the first usable result directly below.",
    "dusk",
    "swiss",
    "light",
    "soft",
    "lift",
  ),
  preset(
    "paper-trail",
    "Paper Trail",
    "Thread a folded strip through illustrated scenes and use each fold for a step number.",
    "lime",
    "rounded",
    "illustration",
    "soft",
    "edge",
  ),
  preset(
    "small-gestures",
    "Small Gestures",
    "Pair each action with a drawing of its outcome. Keep the next control on the same line.",
    "clay",
    "rounded",
    "illustration",
    "soft",
  ),
  preset(
    "ink-note",
    "Ink Note",
    "Interrupt a strong sentence with a single handwritten word. Align actions to its baseline.",
    "lagoon",
    "atelier",
    "none",
    "soft",
  ),
  preset(
    "courtyard",
    "Courtyard",
    "Leave open space around a sculptural center. Arrange key facts along the perimeter.",
    "glacier",
    "geometric",
    "specimen",
  ),
  preset(
    "fine-line",
    "Fine Line",
    "Give a single phrase the full width. Separate supporting rows with hairline rules.",
    "carbon",
    "swiss",
    "none",
  ),
  preset(
    "draft-table",
    "Draft Table",
    "Set dense notes and dimensions beside a central drawing on one continuous sheet.",
    "steel",
    "workshop",
    "diagram",
  ),
  preset(
    "tile-work",
    "Tile Work",
    "Fit unequal rectangles around a large title tile. Keep every seam the same width.",
    "orchard",
    "display",
    "detail",
  ),
  preset(
    "control-room",
    "Control Room",
    "Place a compact status strip above generously spaced work panels with clear headings.",
    "lagoon",
    "rounded",
    "product",
    "round",
    "lift",
  ),
  preset(
    "open-grid",
    "Open Grid",
    "Snap headings, evidence and controls to common left edges. Leave one grid column empty.",
    "cobalt",
    "swiss",
    "none",
  ),
  preset(
    "feature-wall",
    "Feature Wall",
    "Size each demo by the space its task needs. Connect related tasks across adjacent tiles.",
    "plum",
    "geometric",
    "product",
    "soft",
    "lift",
  ),
  preset(
    "cut-letter",
    "Cut Letter",
    "Break large lettering around the subject’s outline. Preserve the full reading order.",
    "traffic",
    "stencil",
    "specimen",
  ),
  preset(
    "story-map",
    "Story Map",
    "Open on a painted setting and revisit its landmarks as the reader follows each chapter.",
    "orchard",
    "atelier",
    "illustration",
  ),
  preset(
    "viewfinder",
    "Viewfinder",
    "Frame one enlarged detail through a clear lens. Keep measurements on a solid rail.",
    "glacier",
    "swiss",
    "material",
    "soft",
    "float",
  ),
  preset(
    "arcade",
    "Arcade",
    "Combine inflated lettering with shiny objects. Keep navigation on a single stable row.",
    "lime",
    "display",
    "material",
    "round",
    "edge",
  ),
  preset(
    "paste-up",
    "Paste-Up",
    "Layer scanned fragments over a large date. Line up credits and source labels below.",
    "rose",
    "display",
    "collage",
  ),
  preset(
    "spectrum",
    "Spectrum",
    "Split the edges of one scene into colored reflections. Leave its central action sharp.",
    "ultraviolet",
    "atlas",
    "light",
  ),
  preset(
    "test-bench",
    "Test Bench",
    "Align a product view and its measured results using the same numbered markers.",
    "steel",
    "workshop",
    "diagram",
  ),
  preset(
    "walkthrough",
    "Walkthrough",
    "Show one complete workflow with a selected object, the edit controls and a visible result.",
    "cobalt",
    "swiss",
    "product",
    "slight",
    "lift",
  ),
  preset(
    "code-bridge",
    "Code Bridge",
    "Overlap a code sample across a bold title field and a plain output area.",
    "cosmos",
    "dispatch",
    "product",
    "slight",
    "edge",
  ),
  preset(
    "pocket-guide",
    "Pocket Guide",
    "Group related facts in softly rounded boxes. Give the next decision the widest box.",
    "lilac",
    "rounded",
    "illustration",
    "round",
    "lift",
  ),
  preset(
    "registration",
    "Registration",
    "Repeat a small alignment mark where images, captions and section starts meet.",
    "carbon",
    "atlas",
    "detail",
  ),
  preset(
    "negative-space",
    "Negative Space",
    "Put the claim on one half and its working example on the other. Reverse their contrast.",
    "cobalt",
    "geometric",
    "product",
  ),
  preset(
    "type-index",
    "Type Index",
    "Sort evidence into strict columns. Let one oversized figure cross the grid to mark the peak.",
    "steel",
    "swiss",
    "none",
  ),
  preset(
    "drafting-paper",
    "Drafting Paper",
    "Draw one oversized figure in a single ink. Keep dimensions and notes on a shared scale.",
    "cobalt",
    "dispatch",
    "diagram",
  ),
  preset(
    "instrument",
    "Instrument",
    "Make the active measurement dominant. Align its control and reference scale with the plot.",
    "signal",
    "workshop",
    "diagram",
    "slight",
  ),
  preset(
    "wire-report",
    "Wire Report",
    "Arrange time-stamped records in a running column with a fixed-width index and one lead image.",
    "sand",
    "dispatch",
    "reportage",
  ),
  preset(
    "afterglow",
    "Afterglow",
    "Place a luminous trace on a dark instrument face. Keep readouts in a compact baseline row.",
    "phosphor",
    "workshop",
    "diagram",
  ),
  preset(
    "switchgear",
    "Switchgear",
    "Divide controls into square bays. Use thick seams and precise labels to identify each bank.",
    "ember",
    "workshop",
    "product",
  ),
  preset(
    "wide-screen",
    "Wide Screen",
    "Run a scene to the edges. Set a broad title in quiet space and track credits along the foot.",
    "apricot",
    "atlas",
    "landscape",
  ),
  preset(
    "print-room",
    "Print Room",
    "Mount photographs at varied scales. Give each a numbered caption and ample margin.",
    "parchment",
    "gallery",
    "detail",
  ),
  preset(
    "welcome-mat",
    "Welcome Mat",
    "Inset a candid photograph beside a short welcome. Group the first choices beneath it.",
    "lagoon",
    "rounded",
    "reportage",
    "round",
    "lift",
  ),
  preset(
    "loupe",
    "Loupe",
    "Pair a tactile close-up with a measurable claim. Show the scale that makes it checkable.",
    "clay",
    "ledger",
    "detail",
    "slight",
  ),
  preset(
    "switchback",
    "Switchback",
    "Move the image from side to side across a sequence of tall condensed headlines.",
    "saffron",
    "transit",
    "sequence",
  ),
];

const index = new Map(DESIGN_STYLES.map((style) => [style.id, style]));
export const styleIdSchema = z
  .enum(DESIGN_STYLES.map((style) => style.id))
  .describe(
    "An exact preset ID. Omit from planning unless the user explicitly requested this preset.",
  );

export const styleSummarySchema = z.object({
  id: styleIdSchema,
  name: z.string(),
  composition: z.string(),
});

export const styleOptionsSchema = styleSummarySchema.extend({
  defaults: allParams,
  options: z.object({
    palette: z.array(allParams.shape.palette),
    typography: z.array(allParams.shape.typography),
    corners: z.array(allParams.shape.corners),
    depth: z.array(allParams.shape.depth),
    imagery: z.array(allParams.shape.imagery),
  }),
});

export const resolvedStyleSchema = styleSummarySchema.extend({
  params: allParams,
  tokens: z.record(z.string(), z.string()),
  imagery: z.string(),
});

export function listStyles() {
  return DESIGN_STYLES.map(({ id, name, composition }) => ({
    id,
    name,
    composition,
  }));
}

export type StyleOptions = z.infer<typeof styleOptionsSchema>;
export type ResolvedStyle = z.infer<typeof resolvedStyleSchema>;

// Omit params to inspect the choices. An empty object accepts this preset's defaults.
export function getStyle(id: string): StyleOptions;
export function getStyle(id: string, params: StyleParams): ResolvedStyle;
export function getStyle(
  id: string,
  params?: StyleParams,
): StyleOptions | ResolvedStyle;
export function getStyle(
  id: string,
  params?: StyleParams,
): StyleOptions | ResolvedStyle {
  const style = index.get(styleIdSchema.parse(id));
  if (!style) throw new Error("Unknown design style");
  const { defaults, ...summary } = style;
  if (params === undefined) {
    return styleOptionsSchema.parse({ ...summary, defaults, options });
  }

  const selected = allParams.parse({
    ...defaults,
    ...styleParamsSchema.parse(params),
  });
  return {
    ...summary,
    params: selected,
    imagery: imagery[selected.imagery],
    tokens: {
      ...palettes[selected.palette],
      ...typography[selected.typography],
      "--radius": corners[selected.corners],
      "--shadow-card": depth[selected.depth],
    },
  };
}
