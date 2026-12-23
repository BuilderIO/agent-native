import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const midjourney: GuideData = {
  slug: "midjourney",
  gridIntro:
    "Both make pictures from words and edit parts of them. Midjourney wins when you want to start without setup. **ComfyUI wins when you need the same steps to work again tomorrow.**",
  grid: {
    apps: ["Midjourney", "ComfyUI"],
    rows: [
      {
        id: "works-without-setting-up-a-model",
        name: "Works without setting up a model",
        values: ["verified", "partial"],
        note: "ComfyUI’s templates list what’s missing and can fetch it. Expect a download of several gigabytes.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32023408776205-Prompt-Basics",
          "https://docs.comfy.org/interface/features/template",
        ],
      },
      {
        id: "works-on-any-computer",
        name: "Works on any computer",
        values: ["unknown", "partial"],
        note: "We couldn’t confirm what Midjourney needs. ComfyUI recommends at least 16 GB of memory for its Mac desktop app, which requires an Apple chip and at least 8 GB.",
        sources: ["", "https://docs.comfy.org/installation/desktop/faq"],
      },
      {
        id: "browse-other-people-s-pictures-for-ideas",
        name: "Browse other people’s pictures for ideas",
        values: ["unknown", "missing"],
        note: "We couldn’t confirm how this works in Midjourney. ComfyUI has a browser of ready-made recipes.",
        sources: ["", "https://docs.comfy.org/interface/features/template"],
      },
      {
        id: "learns-your-taste",
        name: "Learns your taste",
        values: ["verified", "partial"],
        note: "Midjourney builds a style from pictures you rank. In ComfyUI you add a small style file, called a LoRA.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32433330574221-Personalization",
          "https://github.com/Comfy-Org/ComfyUI#readme",
        ],
      },
      {
        id: "reopen-the-steps-behind-a-picture",
        name: "Reopen the steps behind a picture",
        values: ["partial", "verified"],
        note: "Drop a ComfyUI PNG with a saved workflow onto the canvas to reopen its steps. Midjourney lets you reuse the words and a starting number called a seed.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32604356340877-Seeds",
          "https://github.com/Comfy-Org/ComfyUI#readme",
        ],
      },
      {
        id: "choose-your-model",
        name: "Choose your model",
        values: ["partial", "verified"],
        note: "Midjourney offers its own versions. ComfyUI runs many families of models.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32199405667853-Version",
          "https://github.com/Comfy-Org/ComfyUI#readme",
        ],
      },
      {
        id: "work-offline",
        name: "Work offline",
        values: ["unknown", "verified"],
        note: "With the model on your computer, you can make pictures offline in ComfyUI. We couldn’t confirm whether Midjourney works offline.",
        sources: ["", "https://github.com/Comfy-Org/ComfyUI#readme"],
      },
      {
        id: "keep-pictures-private",
        name: "Keep pictures private",
        values: ["unknown", "verified"],
        note: "We couldn’t confirm Midjourney’s privacy settings. ComfyUI keeps pictures on your computer unless you use a cloud model.",
        sources: ["", "https://github.com/Comfy-Org/ComfyUI#readme"],
      },
      {
        id: "run-a-job-on-many-files-by-itself",
        name: "Run a job on many files by itself",
        values: ["missing", "verified"],
        note: "ComfyUI can be driven by a script. Midjourney’s terms don’t allow the kind of automated input our script would use.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32083055291277-Terms-of-Service",
          "https://github.com/Comfy-Org/ComfyUI#readme",
        ],
      },
      {
        id: "pictures-from-a-description",
        name: "Pictures from a description",
        values: ["verified", "verified"],
        note: "Midjourney adds its own style. In ComfyUI the look depends on the model you choose.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32023408776205-Prompt-Basics",
          "https://docs.comfy.org/get_started/first_generation",
        ],
      },
      {
        id: "change-one-part-of-a-picture",
        name: "Change one part of a picture",
        values: ["verified", "verified"],
        note: "Erase an area in Midjourney’s editor, or paint a mask in ComfyUI.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32764383466893-Editor",
          "https://github.com/Comfy-Org/ComfyUI/blob/master/nodes.py",
        ],
      },
      {
        id: "follow-a-reference-picture",
        name: "Follow a reference picture",
        values: ["verified", "verified"],
        note: "Midjourney uses it as inspiration. ComfyUI can also follow its outline or pose with the right model.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32040250122381-Inspiration-Images",
          "https://github.com/Comfy-Org/ComfyUI#readme",
        ],
      },
      {
        id: "make-a-picture-larger",
        name: "Make a picture larger",
        values: ["verified", "verified"],
        note: "Midjourney offers creative upscaling. ComfyUI can resize plainly or use an enlarging model.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32804058614669-Upscalers",
          "https://github.com/Comfy-Org/ComfyUI/blob/master/nodes.py",
        ],
      },
      {
        id: "short-videos",
        name: "Short videos",
        values: ["unknown", "verified"],
        note: "We couldn’t confirm Midjourney’s video options. In ComfyUI, the length depends on the model and your memory.",
        sources: ["", "https://github.com/Comfy-Org/ComfyUI#readme"],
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
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46292074",
        },
        {
          text: "In my experience, MidJourney creates the best overall-looking images, but it's the worst at sticking to your prompt.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46302611",
        },
        {
          text: "I've only been using Midjourney but the other models you showcase really do adhere much better to the details of the prompt.",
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
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38503495",
        },
        {
          text: "comfyui will definitely support it and I've found it a nice interface once you get used to it.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48668446",
        },
        {
          text: "generating a single image just took me 399 seconds, during which the computer froze and my airpods lost audio.",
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
      "Will it run on my Mac?",
      "Yes, ComfyUI Desktop supports Macs with Apple chips. How much memory you need depends on the model.",
      "Installing ComfyUI",
      "https://docs.comfy.org/installation/desktop/install",
    ],
    [
      "Can I sell what I make?",
      "In ComfyUI it depends on the model you choose, so check its license. For Midjourney, read its current terms before you sell anything.",
      "Midjourney's terms",
      "https://docs.midjourney.com/hc/en-us/articles/32083055291277-Terms-of-Service",
    ],
    [
      "Do I have to use the canvas of boxes?",
      "Not for everything. Start with a template, change the words and press Run. App Mode shows a recipe as a simple form.",
      "App Mode",
      "https://docs.comfy.org/interface/app-mode",
    ],
    [
      "Are my pictures private?",
      "A local ComfyUI workflow can run offline, so your pictures can stay on your computer. We couldn't confirm Midjourney's privacy settings, so check them before you upload client work.",
      "How ComfyUI works offline",
      "https://github.com/Comfy-Org/ComfyUI#readme",
    ],
  ],
  takeaway:
    "Keep Midjourney if you’re trying out looks for a book cover or need an illustration for a slide. You can start with a sentence and leave the model setup to Midjourney.\n\nChoose ComfyUI if you have a shop full of product photos that need the same treatment, or a client whose pictures must stay on your computer.\n\n**Before you cancel, rebuild one picture you really use.** Try it with the model you’d keep, on the computer you’ll use every day.",
  method:
    "We checked both apps’ documentation and read firsthand accounts. We couldn’t confirm five of the Midjourney rows, so it has no features grade. We didn’t buy a Midjourney plan or test how closely either app follows a prompt or a reference picture. Get installs a modified copy of ComfyUI 0.49.0 that we didn’t test. The ComfyUI picture comes from its makers’ tutorial. The finished Midjourney pictures are examples shared by Dennis Sylvester Hurd and Chikorita.\n\nLast updated December 2026.",
};
