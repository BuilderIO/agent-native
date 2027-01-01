import { midjourneyTrial } from "../midjourney-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const midjourney: GuideData = {
  slug: "midjourney",
  trial: midjourneyTrial,
  gridIntro:
    "**Midjourney needs no local setup.** All three apps make pictures from words and edit parts of them.\n\nInvokeAI offers a gentler start on your own computer, while ComfyUI lets you reuse the same steps for another picture.\n\n**Try a prompt you know well before switching.** The same words can give you a different picture. In one blind check with a studio photo prompt, an AI judge found the studio look more often in Midjourney’s pictures, and the soft window light more often in InvokeAI’s with SDXL Base.",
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
        note: "Midjourney lets you choose among its own models. V9 is the default. Our speed results cover V7. ComfyUI runs many families of models. InvokeAI runs open families such as FLUX, SDXL and Z-Image on your own computer, and can call outside providers too.",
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
        values: ["verified", "partial", "partial"],
        note: "Midjourney makes images on its servers, so you can use a web browser without a powerful graphics card. ComfyUI recommends at least 16 GB of memory for its Mac desktop app, which requires an Apple chip and at least 8 GB. InvokeAI runs on macOS 14 or later, and all Apple silicon Macs work with 16 GB or more of memory recommended.",
        sources: [
          "https://clickup.com/blog/midjourney-vs-stable-diffusion/",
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
      miss: "**More precise control** over details specified in a prompt.",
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
          text: "I am on an all AMD system with a 9070 (not XT ) I have been fighting Comfy UI for weeks…",
          emphasis: "fighting Comfy UI for weeks",
          source: "Level1Techs, 2025",
          href: "https://forum.level1techs.com/t/ai-shenanigans-on-9070xt-in-arch-linux-cachyos/230978/23",
        },
      ],
    },
  ],
  questions: [
    [
      "Is ComfyUI really free?",
      "**Yes, on your own computer.** Cloud computers and some hosted models inside the app cost extra, and both are optional.",
      "ComfyUI's prices",
      "https://www.comfy.org/pricing",
    ],
    [
      "Is InvokeAI really free?",
      "**Yes, on your own computer with a local model**, aside from hardware and electricity. An optional outside provider bills per request.",
      "InvokeAI’s model guide",
      "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/03.Models/01.introduction.mdx#L39-L48",
    ],
    [
      "Will ComfyUI and InvokeAI run on my Mac?",
      "**Both need Apple silicon, with 16 GB of memory recommended.** ComfyUI Desktop starts at 8 GB, InvokeAI requires macOS 14 or later, and bigger models need more memory in either app.",
      "InvokeAI’s requirements",
      "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/start-here/system-requirements.mdx#L10-L18",
    ],
    [
      "Can I sell what I make?",
      "**The model’s own license decides for local apps.** InvokeAI and ComfyUI are open source, while some open models restrict commercial use, and Midjourney sets commercial rules in its terms.",
      "Midjourney's terms",
      "https://docs.midjourney.com/hc/en-us/articles/32083055291277-Terms-of-Service",
    ],
    [
      "Do I have to use a canvas of boxes?",
      "**Not for a first picture in either app.** Start from a template or App Mode in ComfyUI, or the Generate panel in InvokeAI, and open the full node view only when you want every step.",
      "InvokeAI workflows",
      "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/08.Workflows/01.introduction.mdx#L132-L156",
    ],
    [
      "Are my pictures private?",
      "**Local models in ComfyUI or InvokeAI keep your work on your computer.** Outside models receive what you send, and Midjourney creations are public by default unless you pay for Stealth mode on Pro or Mega.",
      "InvokeAI’s model guide",
      "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/03.Models/01.introduction.mdx#L44-L45",
    ],
    [
      "How closely did Midjourney and InvokeAI follow the same prompt?",
      "**Midjourney gave us a studio photo more consistently. InvokeAI with SDXL Base captured the soft window light more often.** We asked both for a red ceramic teapot on blue linen in soft window light. An AI judge scored the pictures without knowing which app made them. Every Midjourney picture looked like a studio photo, and only half of InvokeAI’s did. Midjourney also scored higher for quality. But InvokeAI got the window light right in most of its pictures, and Midjourney managed it once.\n\n**Changing the pot to green went Midjourney’s way.** Every pot came back green, though one leaned toward blue. InvokeAI’s image-to-image tool didn’t turn any green. We haven’t tried its canvas, where you can change just one part of a picture.\n\nThis was one prompt and one model per app, so try your own before you choose. We also can’t say how much of the original picture each one kept.",
      "Blind picture comparison",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/teapot.md",
    ],
  ],
  takeaway:
    "**Keep Midjourney for quick ideas** like a book cover or slide illustration, where you want to type a sentence and skip model setup.\n\n**Choose InvokeAI to make a picture from a prompt and retouch one part at a time.** Its Generate panel is a form, and Model Manager installs a starter model for you.\n\n**Choose ComfyUI for a catalog of product photos that need the same treatment.** You can save the steps, change one piece and run them again.\n\nBoth local tools keep client pictures on your machine when you supply a local model and enough memory (at least 16 GB recommended on a Mac).",
  method:
    "We checked all three apps’ documentation and read firsthand accounts. We checked ClickUp’s hardware comparison and Zapier’s guide to Midjourney’s web app on December 26, 2026. We didn’t test individual browsers or operating systems. InvokeAI’s rows come from its version 7.0.1 documentation. We made pictures with the app, but didn’t test the features in the table. The speed test used a Midjourney Basic plan. We didn’t compare how closely the apps match a reference picture.\n\nOn December 28, 2026, one AI judge rated all 12 pictures per app from three rounds without knowing which app made them. The prompt was ‘A red ceramic teapot on blue linen, soft window light, square studio photograph’. Both made 1024 × 1024 images. Midjourney V9 ran online in Fast mode with Standard settings and personalization off. InvokeAI 7.0.1 ran SDXL Base 1.0 on an M4 Mac mini with 16 GB of memory and macOS 26.6.2, with 30 steps, CFG 7.0, euler_a, fixed seeds and no refiner. For edits we replaced ‘red’ with ‘green’. We excluded a second edit because the starting colors differed. This check sets no grade.\n\n We left making variations of a picture out of the feature table. Get installs a modified copy of ComfyUI 0.49.0 that we didn’t test.\n\nIn a separate check with ComfyUI 0.50.0 on a Mac, we simulated dropping a PNG onto an empty canvas in Chrome. All 16 nodes and 30 links came back even though the model was missing. A copy with the same pixels but no text metadata loaded as an image only. We didn’t run the workflow.\n\nWe made InvokeAI’s kettle picture on December 24, 2026, on a Mac with 16 GB of memory, with a model on the same Mac. The finished Midjourney pictures are examples shared by Dennis Sylvester Hurd and Chikorita.\n\nLast updated December 2026.",
};
