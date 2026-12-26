import { midjourneyPerformance } from "../midjourney-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const comfyui: AppGuide = {
  id: "comfyui",
  name: "ComfyUI",
  path: "/apps/reviews/comfyui/",
  title: "ComfyUI review: Is it worth leaving Midjourney for in 2027?",
  intro:
    "A prompt still works, but ComfyUI gives you the steps Midjourney normally handles for you. That extra setup pays off when you want to repeat an edit.",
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
      caption: "No AI model used.",
      width: 2880,
      height: 1800,
    },
  ],
  headline: "How does ComfyUI feel next to Midjourney?",
  body: "**Start with a template if you’re used to typing a prompt in Midjourney.** In ComfyUI, each box handles part of the job and the lines show how the result moves from one step to the next.",
  result:
    "If a ComfyUI PNG already contains the recipe, you can pick up where you left off. Drag the picture onto the canvas and the steps come back, ready to edit.",
  snag: "The Agent-Native edition’s starter example needs no model. To turn words into pictures, you’ll need to supply the model files.",
  comparison: "Features",
  tradeoff:
    "Midjourney lets you start with a few words and steer the style by ranking pictures. **In ComfyUI you choose the model** to suit the job, whether you’re drawing a comic, enlarging a photo or making a video.",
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
            "You can run the sample without a model. Supply model files to generate a picture from words.",
          ],
        },
      ],
      caption:
        "These file options come from ComfyUI’s documentation. We didn’t test the modified copy Get installs or buy a Midjourney plan.",
    },
    body: "**Keep your source photos and model files as well as the PNGs** if you might reopen a job later.",
    evidence: {
      label: "How ComfyUI saves a workflow",
      href: "https://docs.comfy.org/basic-concepts/workflow",
    },
  },
  takeaway:
    "**Choose ComfyUI if you repeat the same edits across a catalog.** Try setting up one product shot and reusing the steps on another.\n\n**Keep Midjourney if you’d rather try ideas than choose models.** Before cancelling the $10 monthly Basic plan, check that your own computer can make the pictures you need.",
  feedback:
    "People like being able to save a recipe and change one step the next time they use it. The hard parts are learning how the boxes fit together and finding a model their computer can handle.",
  method: [
    ["We couldn’t confirm which computers Midjourney supports."],
    [
      "We checked both apps’ documentation and read firsthand accounts. Get installs a modified copy of ComfyUI 0.49.0 that we didn’t test.",
    ],
    [
      "We didn’t buy a Midjourney plan or test how closely either app follows a prompt or a reference picture.",
    ],
  ],
  credits: [
    { text: "ComfyUI pictures: no AI model used." },
    { text: "Midjourney pictures: made with an older version." },
  ],
  original: "midjourney",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "boxes",
      heading: "How do you change a workflow?",
      blocks: [
        {
          text: [
            "**Changing one step is easy once you know which box controls it.** In this three-step workflow, you can change the butterfly photo’s size in the middle box and keep the same input and preview.",
          ],
        },
        {
          images: [
            {
              label: "ComfyUI",
              detail: "0.49.0",
              src: "/store-preview/apps/comfyui-butterfly.webp",
              alt: "Three connected boxes in ComfyUI that open a butterfly photo, resize it, and show the result",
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
      heading: "Can you reopen an old workflow?",
      blocks: [
        {
          text: [
            "**Yes, if the PNG still contains the workflow.** Keep the original photo, models and add-ons too, since the workflow only tells ComfyUI which files to use.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "many-pictures",
      heading: "Can you edit a folder of photos at once?",
      blocks: [
        {
          text: [
            "**Yes, with a script to queue the steps for each photo.** Check the results before posting them because a square crop that suits shoes might cut the handles off a handbag.",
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
            "**Yes, but marking the area and changing it are separate jobs.** For example, a mask tells ComfyUI where the coat is, and another step gives it a new color.",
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
      "ComfyUI Desktop requires an Apple chip and at least 8 GB of memory. Its makers recommend 16 GB, and larger models may need more.",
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
      "You can work offline with a local model. If you choose a cloud model, your work goes to a server.",
      "How ComfyUI works offline",
      "https://github.com/Comfy-Org/ComfyUI#readme",
    ],
  ],
  verdict: {
    intro:
      "ComfyUI is a free tool for generating and editing images with steps you can save and reuse. **It suits people who repeat edits across a series**, while Midjourney is easier for trying a quick idea.",
    good: [
      "**You can bring your own style.** One user made a comic with a model trained on their own drawings.",
      "**Use one workflow for a whole catalog.** Set the size for a product photo and use a script to queue the rest.",
      "**A PNG can include the steps behind a picture.** Keep them for a teammate or remove them from the copy you share if you want the settings to stay private.",
      "**You can work offline.** Download the model and source files before leaving the studio.",
    ],
    bad: [
      "**Templates still take setup.** A missing model can mean downloading several gigabytes.",
      "**Try a short clip before planning a video project.** One user ran out of graphics memory just loading a video.",
      "**Comfy Cloud costs extra.** Compare its price with your Midjourney subscription if your computer can’t handle the job.",
      "**Avoid updates just before a deadline.** A Windows user reported problems after updating ComfyUI.",
    ],
  },
};
