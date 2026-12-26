import { substance3dPainterPerformance } from "../substance-3d-painter-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const substance3dPainter: OriginalGuide = {
  slug: "substance-3d-painter",
  name: "Substance 3D Painter",
  icon: "/store-preview/brands/substance-3d-painter.png",
  plans:
    "Adobe sells Painter in the Substance 3D Collection for $59.99 a month.\n\nOn Steam, the Indie plan with Designer and Painter is $24.99 a month, or you can **buy the 2026 version outright for $199.99**, with updates until March 2027. Checked December 2026.",
  performance: substance3dPainterPerformance,
  guideLink: "See every Substance 3D Painter alternative",
  slides: [
    {
      src: "/store-preview/guides/substance-3d-painter/paint-machine-painter.webp",
      alt: "A green painting machine with jars of color in Substance 3D Painter, with materials on the left and layers on the right",
      source:
        "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/home",
      width: 1300,
      height: 697,
    },
  ],
  studies: [
    {
      kind: "images",
      id: "texturecraft-game-textures",
      heading: "How much memory could a smaller texture save?",
      body: "**Halving both dimensions cuts the estimate by three quarters** in this TextureCraft example. The Budget maps mod estimates memory for the textures, not the entire scene. We haven’t checked an export in a game engine.",
      images: [
        {
          label: "TextureCraft with the Budget maps mod",
          src: "/store-preview/guides/texturecraft-review/budget-maps-texturecraft.webp",
          alt: "The Budget maps window in TextureCraft, showing 9.33 MB at full resolution and 2.33 MB at half",
          width: 960,
          height: 600,
        },
      ],
      credit: [
        {
          text: "The Budget maps mod",
          href: "https://github.com/BuilderIO/agent-native/tree/main/mods/texturecraft/texturecraft-budget-maps",
        },
      ],
    },
  ],
  choices: [],
};
