import { midjourneyTrial } from "../midjourney-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const midjourney: GuideData = {
  slug: "midjourney",
  trial: midjourneyTrial,
  gridIntro:
    "**Midjourney needs no local setup.** All three apps make pictures from words and edit parts of them.\n\nInvokeAI offers a gentler start on your own computer, while ComfyUI lets you reuse the same steps for another picture.",
  grid: {
    apps: ["Midjourney", "ComfyUI", "InvokeAI"],
    rows: [
      {
        id: "pictures-from-a-description",
        name: "Pictures from a description",
        values: ["verified", "verified", "verified"],
        note: "Midjourney adds its own style. In ComfyUI the look depends on the model you choose. InvokeAI’s Generate panel asks for a model, a prompt and a size, then makes the picture.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32023408776205-Prompt-Basics",
          "https://docs.comfy.org/get_started/first_generation",
          "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/04.Image%20Generation/01.introduction.mdx#L12",
        ],
      },
      {
        id: "change-one-part-of-a-picture",
        name: "Change one part of a picture",
        values: ["verified", "verified", "verified"],
        note: "Erase an area in Midjourney’s editor, or paint a mask in ComfyUI. On InvokeAI’s Canvas you paint a mask over the part to change and describe what belongs there.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32764383466893-Editor",
          "https://github.com/Comfy-Org/ComfyUI/blob/master/nodes.py",
          "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/07.Canvas/01.introduction.mdx#L71-L73",
        ],
      },
      {
        id: "follow-a-reference-picture",
        name: "Follow a reference picture",
        values: ["verified", "verified", "verified"],
        note: "Midjourney uses it as inspiration. ComfyUI can also follow its outline or pose with the right model. InvokeAI uses a reference picture through an extra model, and a control layer can follow edges, depth or a pose.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32040250122381-Inspiration-Images",
          "https://github.com/Comfy-Org/ComfyUI#readme",
          "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/07.Canvas/01.introduction.mdx#L129-L148",
        ],
      },
      {
        id: "make-a-picture-larger",
        name: "Make a picture larger",
        values: ["verified", "verified", "verified"],
        note: "Midjourney offers creative upscaling. ComfyUI can resize plainly or use an enlarging model. InvokeAI’s Upscale panel enlarges with an upscaler model first, and can then add detail with a main model.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32804058614669-Upscalers",
          "https://github.com/Comfy-Org/ComfyUI/blob/master/nodes.py",
          "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/04.Image%20Generation/upscale.mdx#L21",
        ],
      },
      {
        id: "browse-other-people-s-pictures-for-ideas",
        name: "Browse other people’s pictures for ideas",
        values: ["verified", "missing", "missing"],
        note: "Midjourney’s Explore page shows other people’s images and videos, with their prompts and settings. ComfyUI has a browser of ready-made recipes. InvokeAI’s Gallery holds your own media and boards other people share with you on the same server. We found no place in InvokeAI to browse other people’s pictures for ideas.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/33329460426765-Website-Overview",
          "https://docs.comfy.org/interface/features/template",
          "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/06.Gallery/gallery-reference.mdx",
        ],
      },
      {
        id: "works-without-setting-up-a-model",
        name: "Works without setting up a model",
        values: ["verified", "partial", "partial"],
        note: "ComfyUI’s templates list what’s missing and can fetch it. Expect a download of several gigabytes. InvokeAI guides you to a starter bundle you install in one click, or you add an outside provider’s key and pay that provider for each picture.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32023408776205-Prompt-Basics",
          "https://docs.comfy.org/interface/features/template",
          "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/03.Models/01.introduction.mdx#L86-L115",
        ],
      },
      {
        id: "keep-pictures-private",
        name: "Keep pictures private",
        values: ["partial", "verified", "verified"],
        note: "Midjourney creations are open by default. Stealth mode, only on the Pro and Mega plans, hides them from other users on its website. ComfyUI keeps pictures on your computer unless you use a cloud model. With a local model, InvokeAI keeps prompts and pictures on your machine. An outside provider receives them instead.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/28014645615373-Keeping-Your-Creations-Private",
          "https://github.com/Comfy-Org/ComfyUI#readme",
          "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/03.Models/01.introduction.mdx#L45",
        ],
      },
      {
        id: "short-videos",
        name: "Short videos",
        values: ["verified", "verified", "partial"],
        note: "Every Midjourney plan can turn a starting picture into a 5-second video and extend it. In ComfyUI, the length depends on the model and your memory. InvokeAI makes short clips from words or a starting picture, but its makers call video a prototype feature, so expect rough edges.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/37460773864589-Video",
          "https://github.com/Comfy-Org/ComfyUI#readme",
          "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/05.Video%20Generation/introduction.mdx#L15-L24",
        ],
      },
      {
        id: "learns-your-taste",
        name: "Learns your taste",
        values: ["verified", "partial", "partial"],
        note: "Midjourney builds a style from pictures you rank. In ComfyUI and InvokeAI, you can add a small file called a concept or LoRA to copy a look.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32433330574221-Personalization",
          "https://github.com/Comfy-Org/ComfyUI#readme",
          "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/04.Image%20Generation/generate-panel.mdx#L123-L125",
        ],
      },
      {
        id: "choose-your-model",
        name: "Choose your model",
        values: ["partial", "verified", "verified"],
        note: "Midjourney offers its own versions. ComfyUI runs many families of models. InvokeAI runs open families such as FLUX, SDXL and Z-Image on your own computer, and can call outside providers too.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32199405667853-Version",
          "https://github.com/Comfy-Org/ComfyUI#readme",
          "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/03.Models/01.introduction.mdx#L44-L48",
        ],
      },
      {
        id: "reopen-the-steps-behind-a-picture",
        name: "Reopen the steps behind a picture",
        values: ["partial", "verified", "verified"],
        note: "Drop a ComfyUI PNG with a saved workflow onto the canvas to reopen its steps. Midjourney lets you reuse the words and a starting number called a seed. InvokeAI stores each picture’s settings inside the file, and Recall all brings them back.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32604356340877-Seeds",
          "https://github.com/Comfy-Org/ComfyUI#readme",
          "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/06.Gallery/gallery-reference.mdx#L83",
        ],
      },
      {
        id: "run-a-job-on-many-files-by-itself",
        name: "Run a job on many files by itself",
        values: ["missing", "verified", "verified"],
        note: "ComfyUI can be driven by a script. Midjourney’s terms don’t allow automated input, so a script can’t do the work for you there. In InvokeAI a workflow can repeat the same steps for every item in a collection.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32083055291277-Terms-of-Service",
          "https://github.com/Comfy-Org/ComfyUI#readme",
          "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/08.Workflows/loop-nodes.mdx#L9",
        ],
      },
      {
        id: "works-on-any-computer",
        name: "Works on any computer",
        values: ["unknown", "partial", "partial"],
        note: "Midjourney’s help pages that we checked don’t say which computers or browsers its website supports. ComfyUI recommends at least 16 GB of memory for its Mac desktop app, which requires an Apple chip and at least 8 GB. InvokeAI runs on macOS 14 or later, and all Apple silicon Macs work with 16 GB or more of memory recommended.",
        sources: [
          "",
          "https://docs.comfy.org/installation/desktop/faq",
          "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/start-here/system-requirements.mdx#L10-L18",
        ],
      },
      {
        id: "work-offline",
        name: "Work offline",
        values: ["missing", "verified", "verified"],
        note: "With the model on your computer, you can make pictures offline in ComfyUI. Midjourney makes pictures on its servers’ graphics processors, so you can’t create offline. With a model downloaded to your computer, InvokeAI needs the internet only for that download. An outside provider’s model needs the internet for every picture.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32016412137741-GPU-Speed-Fast-Relax-Turbo",
          "https://github.com/Comfy-Org/ComfyUI#readme",
          "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/03.Models/01.introduction.mdx#L44-L46",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Midjourney",
      love: "**People love its style** and the ideas they stumble on while experimenting.",
      miss: "**People want precise control.** Midjourney can miss details in a prompt. One person wished for an easier way to make small changes.",
      quotes: [
        {
          text: "I still use Midjourney, because all of these major players are so bad at stylistic and creative work.",
          emphasis: "I still use Midjourney",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46292074",
        },
        {
          text: "In my experience, MidJourney creates the best overall-looking images, but it's the worst at sticking to your prompt.",
          emphasis: "the worst at sticking to your prompt",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46302611",
        },
        {
          text: "I've only been using Midjourney but the other models you showcase really do adhere much better to the details of the prompt.",
          emphasis: "other models you showcase really do adhere much better",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46807122",
        },
      ],
    },
    {
      name: "ComfyUI",
      love: "**Recipes they can save, change and run again**, on their own computer.",
      miss: "**Enough graphics memory, and an easier start.** A modest computer can make it painfully slow.",
      quotes: [
        {
          text: "you can build workflows that work for you and save them",
          emphasis: "build workflows that work for you",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38503495",
        },
        {
          text: "comfyui will definitely support it and I've found it a nice interface once you get used to it.",
          emphasis: "a nice interface once you get used to it",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48668446",
        },
        {
          text: "generating a single image just took me 399 seconds, during which the computer froze and my airpods lost audio.",
          emphasis: "the computer froze and my airpods lost audio",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46176998",
        },
      ],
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
      "Is InvokeAI really free?",
      "Yes, on your own computer with a local model. Its makers say a local model is free after the hardware and electricity. An outside provider’s model is billed by that provider for each request, and using one is optional.",
      "InvokeAI’s model guide",
      "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/03.Models/01.introduction.mdx#L39-L48",
    ],
    [
      "Will ComfyUI and InvokeAI run on my Mac?",
      "Both need an Apple chip. ComfyUI Desktop needs at least 8 GB of memory and recommends 16 GB. InvokeAI needs macOS 14 or later, all Apple silicon Macs work, and 16 GB or more is recommended. Bigger models need more memory in either app.",
      "InvokeAI’s requirements",
      "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/start-here/system-requirements.mdx#L10-L18",
    ],
    [
      "Can I sell what I make?",
      "InvokeAI itself is free under the Apache License, with no paid plan. Each model has its own license, and some models do not allow commercial use of the model itself, so check the model you choose. The same goes for ComfyUI. For Midjourney, read its current terms before you sell anything.",
      "Midjourney's terms",
      "https://docs.midjourney.com/hc/en-us/articles/32083055291277-Terms-of-Service",
    ],
    [
      "Do I have to use a canvas of boxes?",
      "Not for a first picture in either app. In ComfyUI, start with a template and press Run, or use App Mode’s simple form. In InvokeAI, the Generate panel is a form, and a workflow’s form gathers the settings you change. Both apps keep a boxes view for when you want every step.",
      "InvokeAI workflows",
      "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/08.Workflows/01.introduction.mdx#L132-L156",
    ],
    [
      "Are my pictures private?",
      "A local workflow in ComfyUI or InvokeAI can run offline, so your pictures can stay on your computer. An outside model in either app receives the prompts and pictures you send it. Midjourney creations are open by default. Only the Pro and Mega plans include Stealth mode, which hides them from other users on its website.",
      "InvokeAI’s model guide",
      "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/03.Models/01.introduction.mdx#L44-L45",
    ],
  ],
  takeaway:
    "**Keep Midjourney for quick ideas** like a book cover or an illustration for a slide. You can start with a sentence and leave the model setup to Midjourney.\n\nChoose InvokeAI to make a picture from a prompt and retouch one part at a time. Its Generate panel is a form, and its Model Manager can install a starter model for you.\n\nChoose ComfyUI for a catalog of product photos that need the same treatment. You can save the steps, change them and run them again.\n\nBoth alternatives can keep client pictures on your computer if you supply a local model and enough computing power. For InvokeAI, expect a download of several gigabytes and at least 16 GB of memory on a Mac.\n\nBefore you cancel, rebuild one picture you really use with the model and computer you plan to keep.",
  method:
    "We checked all three apps’ documentation and read firsthand accounts. We couldn’t confirm which computers Midjourney supports. InvokeAI’s rows come from its version 7.0.1 documentation. We made pictures with the app, but didn’t test the features in the table. We didn’t buy a Midjourney plan or test how closely any app follows a prompt or a reference picture. We left making variations of a picture out of the feature table, because we couldn’t check it in Midjourney. Get installs a modified copy of ComfyUI 0.49.0 that we didn’t test. We made InvokeAI’s kettle picture on December 24, 2026, on a Mac with 16 GB of memory, with a model on the same Mac. The finished Midjourney pictures are examples shared by Dennis Sylvester Hurd and Chikorita.\n\nLast updated December 2026.",
};
