import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const comfyui: AppGuide = {
  id: "comfyui",
  name: "ComfyUI",
  path: "/apps/reviews/comfyui/",
  title: "ComfyUI review: Is it worth leaving Midjourney for in 2027?",
  description:
    "ComfyUI makes and edits pictures on your own computer, one connected step at a time. See what it gives you over Midjourney and how hard the start is.",
  edition:
    "Tested December 2026 · ComfyUI 0.49.0 on a Mac’s processor, photo editing without a picture model",
  choice: "A free, open-source picture maker that runs on your own computer",
  reason:
    "ComfyUI remembers how each picture was made. If you need the same treatment on many pictures, or your work has to stay on your own computer, that's a good reason to choose it over Midjourney.",
  window: {
    src: "/store-preview/guides/midjourney/photo-recipe-comfyui.webp",
    width: 2200,
    height: 1375,
    alt: "Six connected steps in ComfyUI that resize and sharpen a photo of a snowy egret and draw its outline",
  },
  slides: [
    {
      src: "/store-preview/guides/midjourney/photo-recipe-comfyui.webp",
      alt: "Six connected steps in ComfyUI around a photo of a snowy egret",
      caption:
        "Follow the lines in ComfyUI from the photo on the left to the finished pictures on the right. Photo: NASA/Kennedy Space Center.",
    },
    {
      src: "/store-preview/guides/midjourney/same-recipe-more-photos-comfyui.webp",
      alt: "ComfyUI's list of finished bird photos beside the recipe that made them",
      caption:
        "ComfyUI keeps the results in a list beside your recipe. Photos: NASA/Kennedy Space Center.",
    },
    {
      src: "/store-preview/guides/midjourney/mask-editor-comfyui.webp",
      alt: "ComfyUI's mask editor with the dark water beside a snowy egret painted over in pale gray",
      caption:
        "Paint over an area in ComfyUI to mark it for a later step. Photo: NASA/Kennedy Space Center.",
    },
  ],
  headline: "How does ComfyUI feel next to Midjourney?",
  body: "In Midjourney, you start with a sentence. ComfyUI is a workbench. Each job sits in its own box, with lines carrying the picture from one to the next. **You can see where something went wrong and fix that step alone.** You also have to learn what each box does before the picture gets better.",
  result:
    "We built a six-step photo recipe in ComfyUI. Dropping a finished picture onto an empty canvas brought back all six steps, with their settings.",
  snag: "To make pictures from words for free, ComfyUI needs a model on your computer, and that's usually a download of several gigabytes. The Store edition comes without one and doesn't use your graphics card, so get the full app from comfy.org for everyday use.",
  comparison: "Features",
  tradeoff:
    "ComfyUI covers new pictures, edits, enlarging and video, with a model you choose. You give up Midjourney's ready-made style and its gallery of ideas. If your computer isn't up to it, Comfy Cloud runs ComfyUI in a browser from $20 a month. That isn't free, and your pictures no longer stay on your computer.",
  compatibility: {
    heading: "Can you use your Midjourney pictures in ComfyUI?",
    body: "Yes, as ordinary pictures to edit or build on. ComfyUI can't turn one back into steps, so **you'll be starting a new recipe, not reopening an old one.** ComfyUI's own PNG files do carry their recipe. That's handy for a colleague, and worth remembering before you post one in public.",
    evidence: {
      label: "How ComfyUI saves a recipe in a picture",
      href: "https://github.com/Comfy-Org/ComfyUI#readme",
    },
  },
  takeaway:
    "**Choose ComfyUI if you repeat the same kind of picture work, need privacy or enjoy taking things apart.** Your work stays private as long as you use models on your own computer. You'll want a strong graphics card, or a Mac with an Apple chip, 16 GB of memory or more, and some patience. One Mac owner waited 399 seconds for a single picture. Keep Midjourney if you want lovely pictures without setting anything up.",
  feedback:
    "People love that ComfyUI lets them save a recipe, change it and run it again. They complain about the hard start and the graphics memory it needs, and a few report slow results on a Mac. Most of them are technical, so expect a steeper climb if you aren't.",
  original: "midjourney",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "recipe-in-picture",
      heading: "Can ComfyUI show how an old picture was made?",
      blocks: [
        {
          text: [
            "Yes. Drag a PNG you made in ComfyUI back onto the canvas and **the steps come back, with every setting.** Keep the original PNG, because some websites remove that hidden recipe when you upload. A colleague who opens it needs the same model and add-ons.",
          ],
        },
        {
          images: [
            {
              label: "ComfyUI",
              src: "/store-preview/guides/midjourney/photo-recipe-comfyui.webp",
              alt: "A photo recipe in ComfyUI with resize, sharpen and outline steps",
              width: 2200,
              height: 1375,
            },
          ],
        },
      ],
      credit: ["Photo: NASA/Kennedy Space Center"],
    },
    {
      kind: "story",
      id: "many-pictures",
      heading: "Can ComfyUI give many pictures the same treatment?",
      blocks: [
        {
          text: [
            "Yes. Set the size and sharpening once, then swap the photo. We ran five more bird photos through the same steps without changing a setting. **For a shop with a shelf of products, that saves repeating the same edits by hand.** Check a few by eye, since one setting won't suit every photo.",
          ],
        },
        {
          images: [
            {
              label: "ComfyUI",
              src: "/store-preview/guides/midjourney/same-recipe-more-photos-comfyui.webp",
              alt: "An egret and an osprey finished with the same ComfyUI recipe",
              width: 2200,
              height: 1375,
            },
          ],
        },
      ],
      credit: ["Photos: NASA/Kennedy Space Center"],
    },
    {
      kind: "story",
      id: "one-area",
      heading: "Can ComfyUI change just one part of a picture?",
      blocks: [
        {
          text: [
            "Yes, once you've added a picture model. Paint over the part you want changed, and a later step works only there. **That's how you keep the bird and replace what's behind it.** The picture shows the painting step. We haven't tried the replacement.",
          ],
        },
        {
          images: [
            {
              label: "ComfyUI",
              src: "/store-preview/guides/midjourney/mask-editor-comfyui.webp",
              alt: "Brush size, opacity and hardness settings beside an egret photo in ComfyUI's mask editor",
              width: 2200,
              height: 1375,
            },
          ],
        },
      ],
      credit: ["Photo: NASA/Kennedy Space Center"],
    },
  ],
  questions: [
    [
      "Is ComfyUI really free?",
      "Yes, on your own computer. Cloud computers and some hosted models inside the app cost extra, and they're optional.",
      "ComfyUI's prices",
      "https://www.comfy.org/pricing",
    ],
    [
      "Will it run on my Mac?",
      "Yes, on Macs with Apple's own chips. The bigger the model, the more memory it needs. One person waited more than six minutes for a picture from a newer model. Another got a small picture in about six seconds from an older model on a high-end Mac.",
      "Installing ComfyUI",
      "https://docs.comfy.org/installation/desktop/install",
    ],
    [
      "Do I have to use the canvas of boxes?",
      "Not for everything. Start with a template, change the words and press Run. App Mode shows a recipe as a simple form.",
      "App Mode",
      "https://docs.comfy.org/interface/app-mode",
    ],
    [
      "Are my pictures private?",
      "In ComfyUI, yes, as long as you use models on your own computer. In Midjourney, other people can see your pictures unless you're on Pro or Mega and turn on Stealth mode.",
      "Midjourney's Stealth mode",
      "https://docs.midjourney.com/hc/en-us/articles/32019750070669-Stealth-Mode",
    ],
  ],
  verdict: {
    intro:
      "ComfyUI is for people who want a say in every step between the first idea and the finished picture. It’s free on your own computer, but you put the steps together yourself, and Midjourney is far less work if you only want something lovely to look at.",
    good: [
      "**You can find the step that went wrong.** On screen, each step is a box joined to the next by a line. Resizing and sharpening are separate boxes, so you can change one and leave the rest alone. In Midjourney, you can reuse the words and settings behind a picture, but you can’t open up the steps.",
      "**One recipe can handle a whole set.** That suits product photos that should all get the same size and sharpening. You can swap the pictures in one at a time or let a script do it, which Midjourney’s rules don’t allow.",
      "**Your pictures remember how they were made.** ComfyUI stores the steps and settings inside each PNG, so you can open an old one and carry on. Anyone you send the file to can see them too. Some websites strip them out, so keep your original.",
      "**Private work can stay private.** With a model on your own computer, you don’t have to upload anything, and you can work without the internet. Midjourney keeps pictures private only on its two most expensive plans, from $60 a month, or $48 a month if you pay for a year.",
    ],
    bad: [
      "**There’s a lot to learn first.** You need to know what each box does before your pictures get better. Making one from words also takes a model, usually a download of several gigabytes. ComfyUI’s ready-made templates tell you which one is missing and can fetch it.",
      "**Your computer sets the limits.** Plan on a strong graphics card, or a Mac with an Apple chip and at least 16 GB of memory. Without one, you can pay for Comfy Cloud, which starts at $20 a month and works in a browser. Your pictures then leave your computer.",
      "**The Store edition is only a start.** It comes without a picture model and doesn’t use your graphics card. If you plan to use ComfyUI often, get the full app from comfy.org.",
      "**An update can upset a working setup.** Community add-ons can stop working or get in each other’s way. They’re also code running on your computer, so stick to ones you trust, and don’t change anything in the middle of a job.",
    ],
  },
};
