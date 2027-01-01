import { comfyuiBoxes, comfyuiReopenWorkflow } from "../clips";
import { midjourneyPerformance } from "../midjourney-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const comfyui: AppGuide = {
  id: "comfyui",
  name: "ComfyUI",
  path: "/apps/reviews/comfyui/",
  title: "ComfyUI review: Is it worth leaving Midjourney for in 2027?",
  intro:
    "Once the first product shot looks right, how much setup goes into **repeating the same edit across a catalog**? And can your hardware keep up once you supply the AI models yourself?",
  description:
    "ComfyUI lets you save the steps behind a picture and reuse them for free. Is that worth the extra setup when you can start with a sentence in Midjourney?",
  edition: "Reviewed December 2026",
  choice: "A free Midjourney alternative for local AI image generation",
  reason:
    "If your shop gets a new batch of product photos every week, it’s worth setting up the edit once and keeping the recipe.",
  window: {
    src: "/store-preview/apps/comfyui-butterfly-2.webp",
    width: 2880,
    height: 1800,
    alt: "ComfyUI’s resize step beside the smaller butterfly photo",
  },
  hideOriginalGallery: true,
  slides: [],
  headline: "How does ComfyUI feel next to Midjourney?",
  body: "**Start with a template if you’re used to typing a prompt in Midjourney.** In ComfyUI, each box handles part of the job and the lines show how the result moves from one step to the next.",
  result:
    "If a ComfyUI PNG already contains the recipe, you can pick up where you left off. Drag the picture onto the canvas and the steps come back, ready to edit.",
  snag: "The starter example here needs no model. To turn words into pictures, you’ll need to supply the model files.",
  comparison: "Features",
  notes: {
    "pictures-from-a-description":
      "Midjourney adds its own style automatically. In ComfyUI, the look depends on the model file you choose.",
    "change-one-part-of-a-picture":
      "Erase an area in Midjourney’s editor, or paint a mask in ComfyUI and wire it to an inpainting step.",
    "follow-a-reference-picture":
      "Midjourney uses a reference image as inspiration. ComfyUI can also follow its outline, depth or pose with the right model.",
    "make-a-picture-larger":
      "Midjourney offers creative upscaling. ComfyUI can resize plainly or run an enlarging model.",
    "browse-other-people-s-pictures-for-ideas":
      "Midjourney’s Explore page shows other people’s images, videos and prompts. ComfyUI offers a browser of ready-made workflow templates instead of a public gallery.",
    "works-without-setting-up-a-model":
      "Midjourney works immediately online. ComfyUI’s templates list missing models and can fetch them, but expect downloads of several gigabytes.",
    "keep-pictures-private":
      "Midjourney creations are public by default; Stealth mode requires the Pro or Mega plan. ComfyUI keeps pictures on your computer unless you choose a cloud model.",
    "short-videos":
      "Every Midjourney plan can turn a starting picture into a 5-second video and extend it. In ComfyUI, clip length depends on the model and your memory.",
    "learns-your-taste":
      "Midjourney builds a style from pictures you rank. In ComfyUI, you can add a small style file called a LoRA.",
    "choose-your-model":
      "Midjourney offers its own model versions. ComfyUI runs many open model families as well as optional hosted models.",
    "reopen-the-steps-behind-a-picture":
      "Drop a ComfyUI PNG with a saved workflow onto the canvas to reopen its steps. Midjourney lets you reuse the words and seed number.",
    "run-a-job-on-many-files-by-itself":
      "ComfyUI workflows export as JSON and can be automated through its API. Midjourney’s terms don’t allow automated input.",
    "works-on-any-computer":
      "Midjourney makes images on its servers, so you can use a web browser without a powerful graphics card. ComfyUI Desktop requires an Apple chip and at least 8 GB of memory on a Mac, with 16 GB recommended.",
    "work-offline":
      "With models downloaded to your computer, ComfyUI works offline. Midjourney renders on its own servers and requires an internet connection.",
  },
  tradeoff:
    "**In ComfyUI you choose the model** for the job, whether you’re drawing a comic, enlarging a photo or making a video. In Midjourney you can start with a few words and steer the style by ranking pictures.",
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
            "You can start a new edit from a Midjourney download, but it carries **no ComfyUI workflow to reopen**.",
          ],
        },
        {
          app: "ComfyUI PNG with workflow",
          cells: [
            {
              status: "verified",
              text: "Workflow restored",
            },
            "You can reopen the workflow without the model. To run it again, you’ll need the model and any source images or add-ons it uses.",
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
        "We haven’t tried these file options in the version offered here or in Midjourney.",
    },
    body: "**Keep your source photos and model files as well as the PNGs** if you might reopen a job later.",
    evidence: {
      label: "How ComfyUI saves a workflow",
      href: "https://docs.comfy.org/basic-concepts/workflow",
    },
  },
  takeaway:
    "**Choose ComfyUI if you repeat the same edits across a catalog** or need client pictures to stay on your computer. Saved workflows let you reuse the same steps across every shot.\n\n**Keep Midjourney if you’d rather explore ideas from a prompt than choose models.** Midjourney’s Basic plan costs $10 a month. To generate images locally, plan on a recent graphics card or an Apple silicon Mac. ComfyUI Desktop for Mac requires 8 GB of memory and recommends 16 GB.\n\nIf you want local generation with a simpler form and a guided starter model, InvokeAI is another free option.",
  feedback:
    "People like being able to save a recipe and change one step the next time they use it. The hard parts are learning how the boxes fit together and finding a model their computer can handle.",
  method: [
    [
      "We checked ClickUp’s hardware comparison and Zapier’s guide to Midjourney’s web app on December 26, 2026. We didn’t test individual browsers or operating systems.",
    ],
    [
      "We checked both apps’ documentation and read firsthand accounts. The version you install here is a modified copy of ComfyUI 0.49.0 that we didn’t test.\n\nIn a separate check with ComfyUI 0.50.0 on a Mac, we simulated dropping a PNG onto an empty canvas in Chrome. All 16 nodes and 30 links came back even though the model was missing. A copy with the same pixels but no text metadata loaded as an image only. We didn’t run the workflow.",
    ],
    [
      "We repainted the bus locally on an M4 Mac with SD 1.5 inpainting in ComfyUI. We used a Midjourney Basic plan only for the speed test. We didn’t test how closely either app follows a prompt or a reference picture.",
    ],
  ],
  credits: [
    {
      text: "ComfyUI pictures: the butterfly steps resize a real photo with no AI model, and the desert bus was repainted locally with SD 1.5 inpainting in ComfyUI.",
    },
    { text: "Midjourney pictures: made with an older version." },
  ],
  original: "midjourney",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "boxes",
      heading: "Can you change one step without rebuilding the workflow?",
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
              src: "/store-preview/apps/comfyui-butterfly.webp",
              alt: "Three connected boxes in ComfyUI that open a butterfly photo, resize it, and show the result",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "Once a graph is working, ",
            {
              text: "App Mode",
              href: "https://docs.comfy.org/interface/app-mode",
            },
            " can turn it into a plain form so you can change prompts or dimensions without touching the boxes. In Agent-Native, the optional Trace inputs mod highlights every upstream node feeding a result, and Compare workflows steps through seed, step, sampler and input-link differences against a saved JSON file.",
          ],
        },
        {
          text: [
            "This small example only resizes a photo, so it doesn’t need an AI model. Making a picture from words takes more boxes and a multi-gigabyte model file.",
          ],
        },
      ],
      clip: comfyuiBoxes,
    },
    {
      kind: "story",
      id: "recipe-in-picture",
      heading: "Can you reopen an old workflow?",
      blocks: [
        {
          text: [
            "**Drag the original ComfyUI PNG onto the canvas.** If the workflow metadata is intact, your steps and settings come back. Run the workflow again to see the results.",
          ],
        },
        {
          images: [
            {
              label: "ComfyUI, restored workflow",
              src: "/store-preview/apps/comfyui-reopened.webp",
              width: 2880,
              height: 1800,
              alt: "ComfyUI after dropping the saved butterfly PNG: six restored boxes with their settings, and empty result boxes until Run",
            },
          ],
        },
        {
          text: [
            "The saved PNG stores only the workflow graph, not the source photo, models or add-ons it points to. Strip the metadata from shared copies if you want your prompts and settings to stay private.",
          ],
        },
        {
          text: [
            "You can also export a workflow as JSON to share or track changes.",
          ],
        },
      ],
      clip: comfyuiReopenWorkflow,
    },
    {
      kind: "story",
      id: "many-pictures",
      heading: "Can you apply the same edit to a folder of photos?",
      blocks: [
        {
          text: [
            "**Batch edits take some programming.** Export the workflow as JSON, then use ComfyUI’s API to run it on each photo. Midjourney’s terms rule out automated input.",
          ],
        },
        {
          text: [
            "Resizing a catalog of product photos is straightforward. Cropping needs more care. The same square crop that frames a pair of shoes can cut the handles off a handbag.",
          ],
        },
        {
          images: [
            {
              label: "Before",
              detail: "1200x900 originals",
              src: "/store-preview/guides/comfyui/comfyui-batch-resize-before.webp?v=9f6d7c3a89",
              alt: "Four synthetic product photos (blue mug, amber lamp, sage bowl and clay vase) at 1200x900 before resizing in a 2x2 contact sheet",
              width: 1280,
              height: 1048,
            },
            {
              label: "After",
              detail: "ComfyUI API 600x450",
              src: "/store-preview/guides/comfyui/comfyui-batch-resize-after.webp?v=3256d83ef1",
              alt: "The same four synthetic product photos at 600x450 after running ComfyUI local API batch resize workflow with LoadImage, ImageScale and SaveImage nodes and no model download, in a 2x2 contact sheet",
              width: 1200,
              height: 988,
            },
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
            "**Paint a mask over the part you want to replace.** In the photo below, we masked the rusted bus. ComfyUI repainted it rust red and left the sky, mountain and desert unchanged.",
          ],
        },
        {
          images: [
            {
              label: "Before",
              detail: "ComfyUI",
              src: "/store-preview/guides/comfyui/comfyui-masked-before.webp?v=6aaff005a1",
              alt: "Original desert photo of a rusted bus in front of a mountain under a clear sky, before editing",
              width: 1280,
              height: 800,
            },
            {
              label: "After",
              detail: "ComfyUI",
              src: "/store-preview/guides/comfyui/comfyui-masked-after.webp?v=1f204b97fe",
              alt: "The same desert photo after ComfyUI inpainting repainted only the masked bus as an intact rust-red bus, with the sky, mountain and desert unchanged",
              width: 1280,
              height: 800,
            },
          ],
        },
        {
          images: [
            {
              label: "ComfyUI",
              src: "/store-preview/guides/comfyui/comfyui-ui-workflow.webp?v=2791397990",
              alt: "Live ComfyUI canvas showing all eight wired boxes of the masked bus inpainting workflow, from loading the photo and checkpoint through the sampler to the saved result preview",
              width: 1280,
              height: 800,
            },
          ],
        },
        {
          text: [
            "The workflow above uses SD 1.5 inpainting on your own computer. For more control over the shape of a replacement, a control model can follow an outline or pose. We haven’t tried that extra step.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "hardware",
      heading: "What hardware do you need for images or video?",
      blocks: [
        {
          text: [
            "**Generating four images in a row can take over six minutes on a 16 GB Mac.** ComfyUI Desktop needs Apple silicon and at least 8 GB of memory, with 16 GB recommended, and larger models need more.",
          ],
        },
        {
          text: [
            "User reports show wide gaps across machines: a heavy workflow froze a 24 GB MacBook Pro for over six minutes, and a nine-second video took over an hour on a 64 GB MacBook Pro. One user reported that generation took about six seconds on a Mac Studio and under a second on an RTX 3080 Ti.",
          ],
        },
        {
          text: [
            "AMD and Intel graphics cards can work, though several users reported extra setup or workarounds. If your computer stalls, Comfy Cloud offers paid remote hardware, or Midjourney runs generation on its own servers.",
          ],
        },
        {
          text: [
            "To animate a still image locally with stock nodes and a tested workflow JSON, see our ",
            {
              text: "ComfyUI image-to-video guide",
              href: "/apps/guides/comfyui-image-to-video/",
            },
            ".",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "Is ComfyUI really free?",
      "**It’s free on your own computer.** If you’d rather use Comfy Cloud’s computers, you pay for that separately.",
      "ComfyUI's prices",
      "https://www.comfy.org/pricing",
    ],
    [
      "Will it run on my Mac?",
      "ComfyUI Desktop requires **an Apple chip and at least 8 GB of memory**. Its makers recommend 16 GB, and larger models may need more.",
      "ComfyUI Desktop requirements",
      "https://docs.comfy.org/installation/desktop/faq",
    ],
    [
      "Do I have to use the canvas of boxes?",
      "**App Mode can turn a ready-made workflow into a form.** You can change the words without having to connect the boxes yourself.",
      "App Mode",
      "https://docs.comfy.org/interface/app-mode",
    ],
    [
      "Can I keep client pictures on my computer in ComfyUI?",
      "**You can work offline with a local model.** If you choose a cloud model, your work goes to a server.",
      "How ComfyUI works offline",
      "https://github.com/Comfy-Org/ComfyUI#readme",
    ],
    [
      "Can I sell pictures I make in ComfyUI?",
      "**ComfyUI itself is open source, so the model’s license decides.** Some open models restrict commercial use, and Midjourney sets its commercial rules in its terms.",
      "Midjourney's terms",
      "https://docs.midjourney.com/hc/en-us/articles/32083055291277-Terms-of-Service",
    ],
    [
      "Can I add tools to make big workflows easier to follow?",
      "**Trace inputs and Compare workflows are ready to use as mods.** Trace inputs highlights every node feeding a result, and Compare workflows steps through differences against a saved JSON file.",
      "What mods are",
      "/apps/mods",
    ],
  ],
  verdict: {
    intro:
      "**ComfyUI** lets you save a sequence of image edits and reuse it with new pictures. Midjourney takes less setup if you just want to try an idea.",
    good: [
      "**You can bring your own style.** One user made a comic with a model trained on their own drawings.",
      "**Use one workflow for a whole catalog.** Set the framing or resize once, export the workflow as JSON and automate the rest through ComfyUI’s API.",
      "**A PNG can include the steps behind a picture.** Keep them for a teammate or remove them from the copy you share if you want the settings to stay private.",
      "**You can work offline.** Download the model and source files before leaving the studio.",
    ],
    bad: [
      "**Templates still take setup.** A missing model can mean downloading several gigabytes.",
      "**Video generation demands heavy graphics memory.** One user ran out of graphics memory just loading a video, and another spent over an hour making nine seconds on a 64 GB MacBook Pro.",
      "**Comfy Cloud costs extra.** Compare its price with your Midjourney subscription if your computer can’t handle the job.",
      "**Avoid updates just before a deadline.** A Windows user reported problems after updating ComfyUI.",
    ],
  },
};
