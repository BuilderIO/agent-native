import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const midjourney: GuideData = {
  slug: "midjourney",
  gridIntro:
    "Both make pictures from words, edit parts of them and turn them into short videos. Midjourney wins when you want inspiration without setup. **ComfyUI wins when you need the same steps to work again tomorrow.**",
  grid: {
    apps: ["Midjourney", "ComfyUI"],
    rows: [
      {
        id: "works-without-setting-up-a-model",
        name: "Works without setting up a model",
        values: ["verified", "partial"],
        note: "ComfyUI’s templates list what’s missing and can fetch it. Expect a download of several gigabytes.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/33390732264589-Creating-on-Web",
          "https://docs.comfy.org/interface/features/template",
        ],
      },
      {
        id: "works-on-any-computer",
        name: "Works on any computer",
        values: ["verified", "partial"],
        note: "Midjourney runs on its own machines. On a Mac, ComfyUI needs an Apple chip and at least 8 GB of memory, and 16 GB is better.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/33390732264589-Creating-on-Web",
          "https://docs.comfy.org/installation/desktop/faq",
        ],
      },
      {
        id: "browse-other-people-s-pictures-for-ideas",
        name: "Browse other people’s pictures for ideas",
        values: ["verified", "missing"],
        note: "Midjourney has an Explore page. ComfyUI has a browser of ready-made recipes.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/33329460426765-Website-Overview",
          "https://docs.comfy.org/interface/features/template",
        ],
      },
      {
        id: "learns-your-taste",
        name: "Learns your taste",
        values: ["verified", "partial"],
        note: "Midjourney builds a style from pictures you rate or collect. In ComfyUI you add a small style file, called a LoRA.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32433330574221-Personalization",
          "https://github.com/Comfy-Org/ComfyUI#readme",
        ],
      },
      {
        id: "reopen-the-steps-behind-a-picture",
        name: "Reopen the steps behind a picture",
        values: ["partial", "verified"],
        note: "ComfyUI saves every step and setting inside the picture. Midjourney lets you reuse the words and a number called a seed, and the result comes close.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32604356340877-Seeds",
          "https://github.com/Comfy-Org/ComfyUI/blob/master/nodes.py",
        ],
        tested: [1],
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
        values: ["missing", "verified"],
        note: "Once the model is on your computer, ComfyUI doesn’t need the internet. Midjourney runs only on its own machines.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/33390732264589-Creating-on-Web",
          "https://github.com/Comfy-Org/ComfyUI#readme",
        ],
        tested: [1],
      },
      {
        id: "keep-pictures-private",
        name: "Keep pictures private",
        values: ["partial", "verified"],
        note: "Midjourney’s Stealth mode comes with Pro and Mega. ComfyUI keeps pictures on your computer unless you use a cloud model.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32019750070669-Stealth-Mode",
          "https://github.com/Comfy-Org/ComfyUI#readme",
        ],
      },
      {
        id: "run-a-job-on-many-files-by-itself",
        name: "Run a job on many files by itself",
        values: ["missing", "verified"],
        note: "ComfyUI can be driven by a script. Midjourney’s rules don’t allow automated use.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32083055291277-Terms-of-Service",
          "https://github.com/Comfy-Org/ComfyUI#readme",
        ],
        tested: [1],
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
        note: "Midjourney can add detail as it enlarges. ComfyUI can resize plainly or use an enlarging model.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/32804058614669-Upscalers",
          "https://github.com/Comfy-Org/ComfyUI/blob/master/nodes.py",
        ],
      },
      {
        id: "short-videos",
        name: "Short videos",
        values: ["verified", "verified"],
        note: "Midjourney’s start at 5 seconds and can grow to 21. ComfyUI’s length depends on the model and your memory.",
        sources: [
          "https://docs.midjourney.com/hc/en-us/articles/37460773864589-Video",
          "https://github.com/Comfy-Org/ComfyUI#readme",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Midjourney",
      love: "**Its style**, and the ideas it gives them when they have none.",
      miss: "**Exact control.** It can ignore part of a request, and small changes are hard.",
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
      "Yes, on Macs with Apple's own chips. The bigger the model, the more memory it needs. One person waited more than six minutes for a picture from a newer model. Another got a small picture in about six seconds from an older model on a high-end Mac.",
      "Installing ComfyUI",
      "https://docs.comfy.org/installation/desktop/install",
    ],
    [
      "Can I sell what I make?",
      "Midjourney allows it on paid plans, and larger companies need Pro or Mega. In ComfyUI it depends on the model you choose, so check its license.",
      "Midjourney's plans",
      "https://docs.midjourney.com/hc/en-us/articles/27870484040333-Comparing-Midjourney-Plans",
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
  takeaway:
    "Keep Midjourney if you want ideas. Mood boards, book covers, slides and gifts are what it does best, and nobody has to learn anything first.\n\nChoose ComfyUI if you make pictures as part of a job. A shop with two hundred products, a private project or a style that must stay the same is worth the harder start. You also need a computer with a strong graphics card, or a recent Mac with plenty of memory and some patience. If you don't have one, compare Comfy Cloud's $20 plan with Midjourney's $30 one. Adding models of your own to Comfy Cloud takes the $35 plan.\n\nUse both if you can. Find the look in Midjourney, then bring the picture into ComfyUI to edit and repeat it. **Before you cancel, rebuild one picture you really use.** If you get there in a weekend, you won't miss the bill.",
  method:
    "We compared what each product offers from its own documentation, ran ComfyUI 0.49.0 on a Mac to edit photos and read firsthand reports from people who use them. We didn't buy a Midjourney plan, so we haven't tested how closely it follows reference pictures. It has no free trial and its terms rule out automated use, so there's no speed grade for either product.\n\nIn ComfyUI, we built a six-step recipe for photos and saved a picture. Dropping that picture on an empty canvas brought back all six steps and their settings. The same recipe also worked on five more photos. It didn't use a picture model. We haven't yet made a picture from words.\n\nThe bird photos are by NASA's Kennedy Space Center. The Midjourney pictures were made and shared by Dennis Sylvester Hurd and Chikorita on Flickr and Wikimedia Commons, with older versions. We didn't make them, and they don't show what the newest version can do.\n\nLast updated December 2026.",
};
