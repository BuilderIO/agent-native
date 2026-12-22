import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const midjourneyAlternatives: AlternativesGuide = {
  slug: "midjourney",
  lead: "Midjourney turns a sentence into a picture you'd happily frame, for as long as you keep paying. ComfyUI can do it for free on your own computer, and nobody else sees what you make there. The catch is that you put the machine together yourself. **One gives you a beautiful surprise. The other gives you the recipe.**",
  original: {
    intro:
      "The picture maker known for its taste: you describe something in a sentence and it comes back looking designed.",
    unique:
      "Midjourney has a look of its own, and it can learn yours. Rate some pictures or collect a moodboard, and **new pictures start to lean toward your taste.**",
    good: "You can get something striking from one short sentence, with nothing to install and no powerful computer to buy. When you're out of ideas, you can browse what other people have made and borrow a style. **You can start with a vague idea and still get a picture worth showing.**",
    bad: "There's no free plan, and your pictures are open to other members unless you pay for one of the top two plans. **Getting one exact detail right can take many tries.** You can guide it with up to four reference pictures, but we haven't tested how closely it follows them.",
    slides: [
      {
        src: "/store-preview/guides/midjourney/garden-town-midjourney.webp",
        alt: "A riverside town of glass domes, balconies and hanging gardens",
        caption:
          "A Midjourney picture shared by Dennis Sylvester Hurd. Look at how much detail fills the scene. We didn't make this one, and the words behind it weren't shared.",
        credit: {
          text: "Dennis Sylvester Hurd, CC0",
          href: "https://commons.wikimedia.org/wiki/File:%27The_Neighbourhood%27_scifi_burough_by_AI.jpg",
          license: "https://creativecommons.org/publicdomain/zero/1.0/",
        },
        width: 2048,
        height: 1024,
      },
      {
        src: "/store-preview/guides/midjourney/castle-midjourney.webp",
        alt: "A castle on a wooded hill at sunset",
        caption:
          "Made by Chikorita in Midjourney 4, an older version, from these words: castle on a hill, forest, england, evening, sunset, ultrarealistic 8k --ar 2:1.",
        credit: {
          text: "Chikorita, CC BY-SA 4.0, resized",
          href: "https://commons.wikimedia.org/wiki/File:Midjourney_-_Old_Castle_Panorama.png",
          license: "https://creativecommons.org/licenses/by-sa/4.0/",
        },
        width: 1728,
        height: 864,
      },
      {
        src: "/store-preview/guides/midjourney/bear-midjourney.webp",
        alt: "A fluffy white bear cub sitting in snow",
        caption:
          'Midjourney brings a mood of its own. The words behind this bear were German for "Gismo the fluffy potato." By Chikorita, older version.',
        credit: {
          text: "Chikorita, CC BY-SA 4.0, resized",
          href: "https://commons.wikimedia.org/wiki/File:Midjourney_-_Little_Icebear.png",
          license: "https://creativecommons.org/licenses/by-sa/4.0/",
        },
        width: 2048,
        height: 2048,
      },
    ],
  },
  apps: {
    comfyui: {
      intro:
        "A free app for making pictures, video and sound with AI on your own computer, where you connect each step yourself.",
      unique:
        "Every picture remembers how it was made. **Drag one back into ComfyUI and the whole recipe opens again**, ready to change.",
      good: "You choose the model, and there are many free ones. Once a recipe works, you can run it on a hundred product photos and change only the part you want to change. It works without an internet connection, so **private work stays on your computer.**",
      bad: "The first hour is hard. You'll meet a canvas of connected boxes, download a model of several gigabytes and learn new words. **A slow computer or too little memory will spoil the fun.**",
      slides: [
        {
          src: "/store-preview/guides/midjourney/photo-recipe-comfyui.webp",
          alt: "A ComfyUI canvas with six connected steps that resize, sharpen and outline a photo of a snowy egret",
          caption:
            "Each box in ComfyUI is one step. This recipe sharpens a photo and also draws its outline, which a picture model can follow. Photo: NASA/Kennedy Space Center.",
        },
        {
          src: "/store-preview/guides/midjourney/same-recipe-more-photos-comfyui.webp",
          alt: "The same ComfyUI recipe run on several bird photos, with results listed on the left",
          caption:
            "Change the photo and keep the recipe. ComfyUI lists each result on the left. Photos: NASA/Kennedy Space Center.",
        },
        {
          src: "/store-preview/guides/midjourney/mask-editor-comfyui.webp",
          alt: "ComfyUI's mask editor with the dark water beside a snowy egret painted over in pale gray",
          caption:
            "In ComfyUI's mask editor, you paint over the part you want to change and leave the rest alone. Photo: NASA/Kennedy Space Center.",
        },
      ],
    },
  },
  compatibility: {
    heading: "Can you bring your Midjourney pictures with you?",
    body: "Yes, as pictures. Download them, and ComfyUI can use one as a starting point, a style guide or something to edit. **You'll build the recipe again**, because ComfyUI can't turn a Midjourney picture back into steps.\n\nYour prompts will need rewriting. Midjourney's short codes, such as the ones for shape or style, mean nothing to another model. Keep the plain description and set the size and strength in ComfyUI. Expect a different look, even with the same words.\n\nYour style won't transfer either. A Midjourney profile lives in your Midjourney account. The closest match in ComfyUI is a style reference, or a small add-on file, called a LoRA, trained on pictures you have the right to use.\n\nComfyUI's own files travel well. A finished picture can carry its recipe inside. A friend who opens it will still need the same model and add-ons. **If a recipe is private, remove that information before you post the picture.**",
    evidence: {
      label: "How ComfyUI saves a recipe in a picture",
      href: "https://github.com/Comfy-Org/ComfyUI#readme",
    },
  },
  overview:
    "In Midjourney you write a sentence and pick from the results. In ComfyUI you can see each step, from the first picture or sentence to the finished file. **That's more to learn, and it's also why you can fix exactly one thing.**",
};
