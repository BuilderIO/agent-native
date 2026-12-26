import { dbdiagramPerformance } from "../dbdiagram-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dbdiagramIo: OriginalGuide = {
  slug: "dbdiagram-io",
  name: "dbdiagram.io",
  icon: "/store-preview/brands/dbdiagram-io.png",
  slides: [],
  plans:
    "dbdiagram.io is **free for ten diagrams**, with one editor, private diagrams and any number of viewers. Paid yearly, Personal Pro costs $8 a month. It adds unlimited diagrams, version history, password-protected links and editing with a few other people. Team costs $75 a month for three editors with annual billing. Students, teachers and researchers can get Personal Pro free for a year. Prices checked December 2026.",
  choices: [],
  guideLink: "Compare dbdiagram.io alternatives",
  performance: dbdiagramPerformance,
  studies: [
    {
      kind: "images",
      id: "drawdb-empty-default",
      heading: "What can disappear even when the diagram opens?",
      body: "**An empty string and no default are different settings.** In our sample DBML file, the drawDB edition installed by Agent-Native dropped an empty default on a text column. It kept a nonempty value in a second copy. Check the column settings before using the diagram.",
      images: [
        {
          label: "drawDB, empty default",
          src: "/store-preview/guides/drawdb-review/empty-default-drawdb.webp",
          alt: "Our small made-up books table in the drawDB edition Get installs, with the settings for the note column open and the Default field empty",
          width: 1440,
          height: 900,
        },
      ],
      credit: ["Our own example with an invented books table."],
    },
  ],
};
