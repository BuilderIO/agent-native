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
    review: {
      intro:
        "Midjourney is a website with one box to type in. Describe a picture and four versions appear, usually moodier and better lit than what you had in mind. **It feels like handing a note to an artist who has strong opinions.**",
      good: [
        "**It has taste when you’re out of ideas.** People who’ve tried the newer rivals still come back for artwork that doesn’t look like a photo.",
        "**It gets you unstuck.** Scroll through what other people have made, borrow a style and try your own words with it. One contractor uses it for slide artwork and says it saves several hours each time, even though the pictures usually need work in Photoshop.",
        "**Any computer will do.** Midjourney’s own machines do the work, so an old laptop is fine.",
      ],
      bad: [
        "**It doesn’t always listen.** If you need three red chairs by a window, expect to try again and again. One regular user tried newer models and found they follow details much better.",
        "**You pay before you know if it suits you.** There’s no free trial on the website, and the cheapest month is $10.",
        "**Strangers can see your work.** Your pictures are open to other people unless you pay for Pro or Mega, which start at $60 a month or $48 a month if you pay for a year, and switch on Stealth mode.",
      ],
      link: ["Visit Midjourney", "https://www.midjourney.com/"],
      quotes: [
        {
          kind: "good",
          text: "I still use Midjourney, because all of these major players are so bad at stylistic and creative work.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=46292074",
        },
        {
          kind: "good",
          text: "I suspect a lot of people try it then bounce off back to Midjourney, like I did.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43919768",
        },
        {
          kind: "bad",
          text: "I just cancelled my Midjourney subscription, it feels like it's fallen too far behind for the stuff I'd like to do.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=41824926",
        },
        {
          kind: "bad",
          text: 'I remember really enjoying Midjourney for months, until one day my normal generations were hit with the error "your prompt was safe, but we think the image that was generated goes against our guidelines".',
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=51010253",
        },
      ],
      questions: [
        {
          q: "Can Midjourney draw the same character twice?",
          a: "Yes, more or less. You can give it up to four pictures to work from, and it tries to keep the face and clothes. Small details can still change, so check them side by side.",
          sources: [
            [
              "Midjourney on its Edit Model",
              "https://docs.midjourney.com/hc/en-us/articles/48495453462797-Edit-Model",
            ],
          ],
        },
        {
          q: "Do I need Discord to use Midjourney?",
          a: "No. You can do it all on the Midjourney website now. That wasn’t always so, and older guides still send you to Discord.",
          sources: [
            [
              "Midjourney on its website",
              "https://docs.midjourney.com/hc/en-us/articles/33390732264589-Creating-on-Web",
            ],
          ],
        },
        {
          q: "Do I keep my Midjourney pictures if I cancel?",
          a: "Yes. Midjourney says the pictures you made are still yours. If your company makes more than $1 million a year, read its terms first, because you’ll need a Pro or Mega plan when you make them.",
          sources: [
            ["Midjourney’s prices", "https://www.midjourney.com/pricing"],
            [
              "Midjourney’s terms",
              "https://docs.midjourney.com/hc/en-us/articles/32083055291277-Terms-of-Service",
            ],
          ],
        },
      ],
    },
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
      review: {
        intro:
          "ComfyUI looks more like a wiring diagram than an art app. Each box does one job, such as loading a photo or writing the description, and you join them with lines. **Press Run and the picture moves from box to box until it’s done.**",
        good: [
          "**A saved picture brings its recipe back.** Drop it onto an empty canvas and every step and setting returns. We tried it with a photo edit, without an AI model, and got exactly the same result.",
          "**You only work it out once.** Swap in the next photo, press Run, and every step repeats. We did six photos this way.",
          "**Nobody’s watching or counting.** Once a model is on your computer, you can work with the internet off and make as many pictures as you like.",
        ],
        bad: [
          "**The first hour is hard.** You’ll download several gigabytes and meet words like checkpoint and node. Starting from a template helps.",
          "**Even a good laptop can struggle.** One person waited 399 seconds for a picture on a 24 GB MacBook Pro, and the computer froze while it worked.",
          "**Updates can break things.** Add-ons made by other people sometimes clash with each other or stop working. If you’ve got a recipe you depend on, don’t update the day before a deadline.",
        ],
        quotes: [
          {
            kind: "good",
            text: "…I've found it a nice interface once you get used to it. Copy/paste a workflow to start with if you're lost.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48668446",
          },
          {
            kind: "good",
            text: "I was using ComfyUI recently and the docs told me to drag a screenshot of a node configuration to load it. I was in disbelief but it worked.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=38986286",
          },
          {
            kind: "good",
            text: "I love running Flux2 locally via ComfyUI.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49185135",
          },
          {
            kind: "bad",
            text: "In ComfyUI using default z-image workflow, generating a single image just took me 399 seconds, during which the computer froze and my airpods lost audio.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=46176998",
          },
          {
            kind: "bad",
            text: "On the hate side, ComfyUI is just so, so difficult to use on a normal size screen with a trackpad.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48246474",
          },
        ],
        questions: [
          {
            q: "Do I need an NVIDIA graphics card for ComfyUI?",
            a: "No. It also supports newer AMD cards, Intel’s Arc cards and Macs with Apple’s own chips. It can run without a graphics card, but its makers warn that’s slower. How long you wait depends on the model and your memory.",
            sources: [
              [
                "ComfyUI’s requirements",
                "https://docs.comfy.org/installation/system_requirements",
              ],
            ],
          },
          {
            q: "Can I copy someone else’s ComfyUI recipe?",
            a: "Yes. If they share the original picture, drop it onto your canvas and the steps appear. Some websites strip that hidden information out, so ask for the workflow file if nothing happens.",
            sources: [
              [
                "ComfyUI’s project page",
                "https://github.com/Comfy-Org/ComfyUI#readme",
              ],
            ],
          },
          {
            q: "Can ComfyUI make videos?",
            a: "Yes, with a video model and patience. One person made a short dance clip in a couple of minutes on a gaming computer. Another waited over an hour for nine seconds on a 64 GB MacBook Pro.",
            sources: [
              [
                "A Hacker News post",
                "https://news.ycombinator.com/item?id=44050109",
              ],
              [
                "A Hacker News post",
                "https://news.ycombinator.com/item?id=49252931",
              ],
            ],
          },
        ],
      },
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
