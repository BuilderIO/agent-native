import type { Credit, Inline } from "./types";

// i18n-raw-literal-disable-file: Names of authors and licenses.

const by20 = {
  name: "CC BY 2.0",
  href: "https://creativecommons.org/licenses/by/2.0/",
};
const by30 = {
  name: "CC BY 3.0",
  href: "https://creativecommons.org/licenses/by/3.0/",
};
const by30Us = {
  name: "CC BY 3.0 US",
  href: "https://creativecommons.org/licenses/by/3.0/us/",
};
const by40 = {
  name: "CC BY 4.0",
  href: "https://creativecommons.org/licenses/by/4.0/",
};
const bySa40 = {
  name: "CC BY-SA 4.0",
  href: "https://creativecommons.org/licenses/by-sa/4.0/",
};
const cc0 = {
  name: "CC0 1.0",
  href: "https://creativecommons.org/publicdomain/zero/1.0/",
};
const pexels = { name: "Pexels", href: "https://www.pexels.com/license/" };
const mit = (href: string) => ({ name: "MIT", href });

/**
 * Other people’s work that needs a credit under its picture: the author, linked
 * to the source, and the license. Titles, changes and license texts go in
 * public/store-preview/apps/CREDITS.txt, which the pages link to. Our own work,
 * CC0 and the public domain need no credit.
 */
export const works = {
  airlines: {
    text: "Postgres Professional",
    href: "https://postgrespro.com/community/demodb",
    license: mit("https://github.com/postgrespro/demodb/blob/main/LICENSE"),
  },
  atomicPlate: {
    text: "OLKB",
    href: "https://github.com/OLKB/olkb_parts/blob/b3693b0c0fa690420ca8233ea394299650219434/atomic/tops/TOPAUN50.dxf",
    license: bySa40,
  },
  bugNebula: {
    text: "ESA/NASA & Albert Zijlstra",
    href: "https://esahubble.org/images/heic0407a/",
    license: by40,
  },
  bugNebulaFiles: {
    text: "ESA/NASA & Albert Zijlstra",
    href: "https://esahubble.org/projects/fits_liberator/ngc6302data/",
    license: by40,
  },
  castle: {
    text: "Chikorita",
    href: "https://commons.wikimedia.org/wiki/File:Midjourney_-_Old_Castle_Panorama.png",
    license: bySa40,
  },
  connectedInteractionKit: {
    text: "id-studiolab (TU Delft IDE)",
    href: "https://github.com/id-studiolab/Connected-Interaction-Kit/tree/eda4ce2ccef51cf8a8af51dd42bef8ac5e501739/production_files/2026_edition/booklet",
    license: {
      name: "CERN-OHL-S 2.0",
      href: "https://github.com/id-studiolab/Connected-Interaction-Kit/blob/eda4ce2ccef51cf8a8af51dd42bef8ac5e501739/LICENSE",
    },
  },
  desertBus: {
    text: "Pablo Garcia Saldaña",
    href: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg",
    license: cc0,
  },
  dingleSurfer: {
    text: "Maoileann",
    href: "https://commons.wikimedia.org/wiki/File:Surfing-1012624,_Dingle_Peninsula,_Co._Kerry,_Ireland.webm",
    license: bySa40,
  },
  earth: {
    text: "European Space Agency",
    href: "https://commons.wikimedia.org/wiki/File:Alexander_Gerst%E2%80%99s_Earth_timelapses_(2017_reissue).webm",
    license: {
      name: "CC BY-SA 3.0 IGO",
      href: "https://creativecommons.org/licenses/by-sa/3.0/igo/",
    },
  },
  esc50: {
    text: "Karol J. Piczak",
    href: "https://github.com/karolpiczak/ESC-50",
    license: by30,
  },
  fjords: {
    text: "anotherview",
    href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
    license: by30,
  },
  floorplan: {
    text: "floorplan-suite contributors",
    href: "https://github.com/chwkr/floorplan-suite/blob/3cdbb41a8c8f01cf46642348854bd10c99363490/examples/house-3bed-pipeline/interior.dxf",
    license: mit(
      "https://github.com/chwkr/floorplan-suite/blob/3cdbb41a8c8f01cf46642348854bd10c99363490/LICENSE",
    ),
  },
  goodFortuneCove: {
    text: "Joe Mabel",
    href: "https://commons.wikimedia.org/wiki/File:Ocean_waves_at_Good_Fortune_Cove,_Cooks_Chasm_01.mov.webm",
    license: bySa40,
  },
  hackrpi: {
    text: "HackRPI",
    href: "https://github.com/hack-rpi/Figma-Designs-2024/tree/8984a33349d133cefbdf78a42a462442acaac145",
    license: mit(
      "https://github.com/hack-rpi/Figma-Designs-2024/blob/8984a33349d133cefbdf78a42a462442acaac145/LICENSE",
    ),
  },
  helicopterAndRain: {
    text: "senorstudy, cognito perceptu and Karol J. Piczak",
    href: "https://github.com/karoldvl/ESC-50/blob/33c8ce9eb2cf0b1c2f8bcf322eb349b6be34dbb6/LICENSE",
    license: by30,
  },
  icebear: {
    text: "Chikorita",
    href: "https://commons.wikimedia.org/wiki/File:Midjourney_-_Little_Icebear.png",
    license: bySa40,
  },
  intel: {
    text: "Intel IoT DevKit",
    href: "https://github.com/intel-iot-devkit/sample-videos",
    license: by40,
  },
  licensingGuide: {
    text: "University of Alberta Library",
    href: "https://zenodo.org/records/15802038",
    license: by40,
  },
  lemomo: {
    text: "Lemomo (LemoLab)",
    href: "https://github.com/lemomo-ai/lemo-opuscar-films/blob/7a9f859bc2e9787fe42a3fac471e991b8439eded/README.md",
    license: by40,
  },
  macleod: {
    text: "Kevin MacLeod",
    href: "https://incompetech.com/",
    license: by40,
  },
  microhouse: {
    text: "wikihouseproject",
    href: "https://github.com/wikihouseproject/Microhouse/blob/5a57dbab774f3e8f6697a136f73d46e586fff447/Microhouse_WRENchassis_v0.5.dxf",
    license: {
      name: "CC BY-SA 3.0",
      href: "https://creativecommons.org/licenses/by-sa/3.0/",
    },
  },
  neonDrive: {
    text: "VectorCraft contributors",
    href: "https://github.com/storytold/vectorcraft",
    license: mit(
      "https://github.com/storytold/vectorcraft/blob/v0.25.3/LICENSE-MIT",
    ),
  },
  omegaNebula: {
    text: "European Space Agency, NASA, and J. Hester (Arizona State University)",
    href: "https://esahubble.org/images/heic0305a/",
    license: by40,
  },
  owl: {
    text: "indygnome",
    href: "https://commons.wikimedia.org/wiki/File:Bubo_bubo_portrait.jpg",
    license: by20,
  },
  phosphor: {
    text: "Phosphor Icons",
    href: "https://github.com/phosphor-icons/core",
    license: mit("https://github.com/phosphor-icons/core/blob/main/LICENSE"),
  },
  qcadIcons: {
    text: "QCAD",
    href: "https://github.com/qcad/qcad/blob/14047b788a2fe33ff0ff034d23e7624ae5e3efc4/LICENSE.txt",
    license: by30,
  },
  roboticHand: {
    text: "Schutawill – schutawill.com",
    href: "https://www.schutawill.com/en/library/",
    license: by40,
  },
  stealthburner: {
    text: "Voron Design contributors",
    href: "https://github.com/VoronDesign/Voron-Stealthburner/blob/1572a42e6df5d2f0ddf04a2145be4dc9c3693723/CAD/Stealthburner_CW2.5_Assembly.step",
    license: {
      name: "GPL v3",
      href: "https://www.gnu.org/licenses/gpl-3.0.html",
    },
  },
  tearsOfSteel: {
    text: "(CC) Blender Foundation",
    href: "https://mango.blender.org/",
    license: by30,
  },
  vsCode: {
    text: "Microsoft",
    href: "https://code.visualstudio.com/",
    license: by30Us,
  },
  wallet: {
    text: "Designers Italia",
    href: "https://github.com/italia/design-it-wallet-ux-resources",
    license: by40,
  },
  diffEditor: {
    text: "Microsoft",
    href: "https://code.visualstudio.com/docs/sourcecontrol/staging-commits",
    license: by30Us,
  },
  photosynthesis: {
    text: "Photosynthesis · Wikipedia contributors",
    href: "https://en.wikipedia.org/wiki/Photosynthesis",
    license: bySa40,
  },
  zionPark: {
    text: "Zion National Park · Wikivoyage contributors",
    href: "https://en.wikivoyage.org/wiki/Zion_National_Park",
    license: bySa40,
  },
  yellowstonePark: {
    text: "Yellowstone National Park · Wikivoyage contributors",
    href: "https://en.wikivoyage.org/wiki/Yellowstone_National_Park",
    license: bySa40,
  },
  yosemitePark: {
    text: "Yosemite National Park · Wikivoyage contributors",
    href: "https://en.wikivoyage.org/wiki/Yosemite_National_Park",
    license: bySa40,
  },
  halfDome: {
    text: "Half Dome · Wikipedia contributors",
    href: "https://en.wikipedia.org/wiki/Half_Dome",
    license: bySa40,
  },
  earthAtNight: {
    text: "NASA",
    href: "https://www.nasa.gov/ebooks/earth-at-night/",
  },
  expandingOurView: {
    text: "NASA and STScI",
    href: "https://svs.gsfc.nasa.gov/14175",
  },
  hubbleDeepField: {
    text: "NASA",
    href: "https://raw.githubusercontent.com/scikit-image/scikit-image/v0.22.0/skimage/data/hubble_deep_field.jpg",
  },
  mountainLake: {
    text: "James Wheeler",
    href: "https://www.pexels.com/photo/lake-and-mountain-417074/",
    license: pexels,
  },
  snowyMountain: {
    text: "Eberhard Grossgasteiger",
    href: "https://www.pexels.com/photo/landscape-photography-of-snowy-mountain-1366919/",
    license: pexels,
  },
} satisfies Record<string, Credit>;

export const libraryOfCongress = (href: string): Credit => ({
  text: "Carol M. Highsmith Archive, Library of Congress",
  href,
});

/** Every work’s title, source, license and changes. */
export const fullCredits = "/store-preview/apps/CREDITS.txt";
export const fullModCredits = "/store-preview/mods/CREDITS.txt";

/** “Author, CC BY 4.0”, with both linked. */
export const creditParts = (credits: readonly Credit[]): Inline[] =>
  credits.flatMap(({ text, href, license }, i) => [
    ...(i ? [" · "] : []),
    href ? { text, href } : text,
    ...(license ? [", ", { text: license.name, href: license.href }] : []),
  ]);
