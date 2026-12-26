import { midjourneyPerformance } from "../midjourney-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const comfyui: AppGuide = {
  id: "comfyui",
  name: "ComfyUI",
  path: "/apps/reviews/comfyui/",
  title: "ComfyUI review: Is it worth leaving Midjourney for in 2027?",
  description:
    "ComfyUI lets you save the steps behind a picture and reuse them for free. Is that worth the extra setup when you can start with a sentence in Midjourney?",
  edition: "Checked December 2026 · ComfyUI 0.49.0 documentation",
  choice: "A free, open-source picture maker that runs on your own computer",
  reason:
    "If your shop gets a new batch of product photos every week, it’s worth setting up the edit once and keeping the recipe.",
  window: {
    src: "/store-preview/apps/comfyui-butterfly-2.webp",
    width: 2880,
    height: 1800,
    alt: "ComfyUI’s resize step beside the smaller butterfly photo",
  },
  slides: [
    {
      src: "/store-preview/apps/comfyui-butterfly-2.webp",
      alt: "ComfyUI’s resize step beside the smaller butterfly photo",
      caption: "Starter resize workflow; no AI model is used here.",
      width: 2880,
      height: 1800,
    },
  ],
  headline: "How does ComfyUI feel next to Midjourney?",
  body: "In Midjourney, you start with a sentence. ComfyUI is a workbench. Each job sits in its own box, with lines carrying the result from one to the next. **Start with a template.** Change the words first, then follow the lines to see where the picture gets its size and style.",
  result:
    "If a ComfyUI PNG already contains the recipe, you can pick up where you left off. Drag the picture onto the canvas and the steps come back, ready to edit.",
  snag: "The Agent-Native edition’s starter example needs no model. To turn words into pictures, you’ll need to supply the model files.",
  comparison: "Features",
  tradeoff:
    "Midjourney lets you start with a few words and steer the style by ranking pictures. In ComfyUI you choose the model to suit the job, whether you’re drawing a comic, enlarging a photo or making a video.",
  performance: midjourneyPerformance.summary,
  compatibility: {
    heading: "Can you use your Midjourney pictures in ComfyUI?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "You can edit finished Midjourney downloads in ComfyUI, but you’ll need to build the steps yourself and supply any AI models they use.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Midjourney image",
          cells: [
            { status: "partial", text: "Finished picture only" },
            "You can start a new edit from a Midjourney download, but it carries no ComfyUI workflow to reopen.",
          ],
        },
        {
          app: "ComfyUI PNG with workflow",
          cells: [
            { status: "unknown", text: "Documented, not tested" },
            "Dragging a workflow PNG onto the canvas restores its steps, as long as you still have the source photos, models and add-ons.",
          ],
        },
        {
          app: "Text-to-image models",
          cells: [
            { status: "missing", text: "Not bundled" },
            "The Agent-Native starter example uses no model; generating pictures from words requires supplying model files separately.",
          ],
        },
      ],
      caption:
        "Based on ComfyUI 0.49.0 documentation; we didn’t buy a Midjourney plan or test the Agent-Native modified copy.",
    },
    body: "**Keep your source photos and model files as well as the PNGs** if you might reopen a job later.",
    evidence: {
      label: "How ComfyUI saves a workflow",
      href: "https://docs.comfy.org/basic-concepts/workflow",
    },
  },
  takeaway:
    "**Choose ComfyUI if you keep doing the same job.** Set up one product photo the way you want it. Then try the next one. If you can reuse the steps, the time you spent learning them starts to pay off.\n\n**Keep Midjourney if you’d rather spend the afternoon trying out book covers than choosing a model.** Midjourney Basic costs $10 a month. Before you cancel, see if you can make a cover you like in ComfyUI on your own computer.",
  feedback:
    "People like being able to save a recipe and change one step the next time they use it. The hard parts are learning how the boxes fit together and finding a model their computer can handle.",
  method: [
    [
      "We couldn’t confirm five of the Midjourney rows, so it has no features grade.",
    ],
    [
      "We checked both apps’ documentation and read firsthand accounts. Get installs a modified copy of ComfyUI 0.49.0 that we didn’t test.",
    ],
    [
      "We didn’t buy a Midjourney plan or test how closely either app follows a prompt or a reference picture.",
    ],
  ],
  credits: [
    {
      text: "Pictures: No AI model is used here.",
    },
    {
      text: "Midjourney pictures: Chikorita made the panorama and the cub with an older version, Midjourney 4.",
    },
  ],
  original: "midjourney",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "boxes",
      heading: "What do all the boxes do?",
      blocks: [
        {
          text: [
            "Read them from left to right. The first box opens a photo of a butterfly. The second, called Upscale Image, sets the new size, and the third shows the result. **Change the width or height in the middle box, then press Run to make the picture again.**",
          ],
        },
        {
          images: [
            {
              label: "ComfyUI",
              detail: "0.49.0",
              src: "/store-preview/apps/comfyui-butterfly.webp",
              alt: "Three connected boxes in ComfyUI that open a butterfly photo, resize it to 960 by 640 and show the result",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "This small example only resizes a photo, so it doesn’t need an AI model. Making a picture from words takes more boxes and a model file.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "recipe-in-picture",
      heading: "Can you pick up an old picture where you left off?",
      blocks: [
        {
          text: [
            "Yes, if the PNG still holds the recipe. **Keep the original files too.** A recipe can tell ComfyUI which photo to open, but you’ll still need that photo and any models or add-ons the recipe uses.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "many-pictures",
      heading: "Can you give a whole folder of photos the same treatment?",
      blocks: [
        {
          text: [
            "Yes. A script can queue the same steps for each photo. **Check the results before you post them.** A square crop that frames a pair of shoes nicely might cut the handles off a handbag.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "one-area",
      heading: "Can you change just one part of a picture?",
      blocks: [
        {
          text: [
            "Suppose you want to change the color of a coat. **Paint over the coat in the mask editor** to mark the area. The mask tells ComfyUI where to work. You still need a separate step to change the color.",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "Is ComfyUI really free?",
      "Yes, on your own computer. If you’d rather use Comfy Cloud’s computers, you pay for that separately.",
      "ComfyUI's prices",
      "https://www.comfy.org/pricing",
    ],
    [
      "Will it run on my Mac?",
      "Yes, if your Mac has an Apple chip. ComfyUI Desktop needs at least 8 GB of memory. ComfyUI recommends 16 GB, and some models need more.",
      "ComfyUI Desktop requirements",
      "https://docs.comfy.org/installation/desktop/faq",
    ],
    [
      "Do I have to use the canvas of boxes?",
      "Not for everything. App Mode can turn a ready-made workflow into a form. You can change the words without having to connect the boxes yourself.",
      "App Mode",
      "https://docs.comfy.org/interface/app-mode",
    ],
    [
      "Can I keep client pictures on my computer in ComfyUI?",
      "Yes. With a local model you can work offline. Choose a cloud model and the work goes to a server.",
      "How ComfyUI works offline",
      "https://github.com/Comfy-Org/ComfyUI#readme",
    ],
  ],
  verdict: {
    intro:
      "ComfyUI is for people who want a say in every step between the first idea and the finished picture. **It’s free on your own computer, but you put the steps together yourself.** Midjourney is less work if you just want to describe a scene and see what comes back.",
    good: [
      "**You can bring your own style.** One user made a comic with a model trained on their own drawings.",
      "**One recipe can handle a whole set.** Set the size you need for your shop, then use the same steps for each product photo. A script can take care of the queue.",
      "**A picture can double as a set of instructions.** Send a PNG with the recipe inside and a colleague can open the steps. If you’d rather keep those settings to yourself, remove them from the copy you send.",
      "**You can work offline.** Download the model and other files you need before you leave the studio. You can keep editing on the train without a connection.",
    ],
    bad: [
      "**There’s a lot to learn first.** Even a ready-made template may call for a model you don’t have. The download can take several gigabytes.",
      "**Your computer sets the limits.** One user ran out of graphics memory just loading a video. Try a short clip before you plan a whole project around it.",
      "**Cloud computing costs extra.** If your computer can’t handle a job, you can pay to run it on Comfy Cloud. Compare that bill with your Midjourney subscription.",
      "**An update can interrupt a job.** A Windows user reported problems with ComfyUI updates. If you have a deadline tomorrow, save the update for next week.",
    ],
  },
};
