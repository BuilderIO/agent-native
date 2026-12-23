import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const midjourneyAlternatives: AlternativesGuide = {
  slug: "midjourney",
  lead: "Midjourney can turn a sentence into a picture you’d happily frame. ComfyUI can do it for free on your own computer, but you have to put the pieces together yourself. **One gives you a beautiful surprise. The other gives you the recipe.**",
  original: {
    intro:
      "Describe the scene in a sentence and let Midjourney fill in the details.",
    unique:
      "Midjourney has a look of its own, and it can learn yours. **Rank pictures to build a style profile** you can use with new prompts.",
    good: "**You can start with a vague idea.** Try “a blue enamel kettle in soft window light.” You don’t have to set up a model first.",
    bad: "**Getting one exact detail right can take several tries.** A reference picture gives Midjourney inspiration. We haven’t tested how closely it follows one.",
    slides: [
      {
        src: "/store-preview/guides/midjourney/garden-town-midjourney.webp",
        alt: "Finished Midjourney image of a riverside town with glass domes and hanging gardens",
        caption:
          "Dennis Sylvester Hurd shared this finished Midjourney image. Look at the gardens spilling over the balconies along the river.",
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
        alt: "Finished Midjourney image of a castle on a wooded hill at sunset",
        caption:
          "Chikorita made this panorama with an older version, Midjourney 4. The prompt was “castle on a hill, forest, england, evening, sunset, ultrarealistic 8k --ar 2:1”.",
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
        alt: "Finished Midjourney image of a fluffy white bear cub in snow",
        caption:
          "Chikorita made this cub with an older version, Midjourney 4. The German prompt translates to “Gismo the fluffy potato.”",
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
        "Chikorita asked Midjourney for a castle on a hill in England, with a forest and a sunset. That left Midjourney to decide what the castle looked like and how to light it. **It’s like handing a note to an artist with strong opinions.**",
      good: [
        "**You can show it what you mean.** If “old-fashioned” keeps giving you the wrong decade, try a reference picture from the right one.",
        "**It can get a presentation moving.** One person saved hours on slide illustrations, even after touching them up in Photoshop.",
        "**You can fix part of a picture.** If the castle looks right but the tower looks wrong, erase just the tower in the editor and try again.",
      ],
      bad: [
        "**It doesn’t always listen.** Ask for three red chairs by a window and you may love the light but still be a chair short. One regular user found other models followed the details of a prompt more closely.",
        "**A seed won’t save the whole recipe.** Keep the prompt, model version and settings too if you plan to come back to a picture.",
        "**The subscription adds up.** Midjourney Basic costs $10 a month, or $96 if you pay for a year.",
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
          text: "I've only been using Midjourney but the other models you showcase really do adhere much better to the details of the prompt.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46807122",
        },
      ],
      questions: [
        {
          q: "Can I use a picture as a starting point in Midjourney?",
          a: "Yes. Give Midjourney a reference picture and describe what you want to make. It uses the picture as inspiration, so leave room for the details to change.",
          sources: [
            [
              "Using reference pictures",
              "https://docs.midjourney.com/hc/en-us/articles/32040250122381-Inspiration-Images",
            ],
          ],
        },
        {
          q: "Can I make a Midjourney picture larger?",
          a: "Yes. Midjourney offers creative upscaling. Compare the two versions before you send one to print.",
          sources: [
            [
              "Midjourney’s upscalers",
              "https://docs.midjourney.com/hc/en-us/articles/32804058614669-Upscalers",
            ],
          ],
        },
        {
          q: "How can I give a series of pictures a similar look?",
          a: "Rank pictures to build a personal style profile. Apply that profile to each prompt in the series.",
          sources: [
            [
              "Midjourney personalization",
              "https://docs.midjourney.com/hc/en-us/articles/32433330574221-Personalization",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    comfyui: {
      intro:
        "A free, open-source app that lets you choose the model and connect the steps that turn your words into a picture.",
      unique:
        "A PNG from ComfyUI can remember how it was made. **Drag it back onto the canvas to reopen the recipe**, ready to change.",
      good: "**You can reuse the work.** Once you’ve settled on a size for your shop’s product photos, use the same steps for the next delivery. With a local model you can work offline, too.",
      bad: "**There’s more to set up.** To make pictures from words in the Store edition, you supply the model files. A single download can take several gigabytes.",
      slides: [
        {
          src: "/store-preview/apps/comfyui.webp",
          alt: "A list of finished pictures in ComfyUI beside the connected steps that made one, a purple bottle",
          caption:
            "Each box in ComfyUI is one step. The lines carry the work from the model and the words to the finished picture.",
          width: 1200,
          height: 952,
          credit: {
            text: "Picture: ComfyUI’s tutorials",
            href: "https://docs.comfy.org/",
          },
        },
      ],
      review: {
        intro:
          "ComfyUI looks like a wiring diagram. You type your words in one box, choose the model in another and set the size in a third. **Follow the lines to see how the picture comes together.**",
        good: [
          "**You can fix one thing at a time.** If the picture needs to fit a tall book cover, change the dimensions and leave the words and model alone.",
          "**You can bring your own style.** One user made a comic with a model trained on their own drawings.",
          "**Client work can stay on your computer.** Once you have the model and files you need, you can work offline.",
        ],
        bad: [
          "**The first canvas can be baffling.** Start with a template. It lists the model files you’ll need to make the picture.",
          "**Your computer sets the pace.** Before you promise a client a whole set of illustrations, try making one at the size you’ll deliver.",
          "**An update can interrupt a job.** A Windows user ran into software conflicts after updating. If a deadline is close, finish the job first.",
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
            a: "No. ComfyUI also supports some AMD and Intel cards. On a Mac, ComfyUI Desktop needs an Apple chip and at least 8 GB of memory. ComfyUI recommends 16 GB. Larger models may need more.",
            sources: [
              [
                "ComfyUI’s requirements",
                "https://docs.comfy.org/installation/system_requirements",
              ],
              [
                "ComfyUI Desktop on Mac",
                "https://docs.comfy.org/installation/desktop/faq",
              ],
            ],
          },
          {
            q: "Can I copy someone else’s ComfyUI recipe?",
            a: "Yes, if the recipe is still in the PNG. Drop it onto the canvas to open the steps. If nothing appears, ask for the workflow file. You’ll also need the models and add-ons it uses.",
            sources: [
              [
                "ComfyUI’s workflow guide",
                "https://docs.comfy.org/basic-concepts/workflow",
              ],
            ],
          },
          {
            q: "Can ComfyUI make videos?",
            a: "Yes, with a video model. Allow plenty of time and memory. One person used nearly all the computer’s memory turning a photo into a clip. Another spent over an hour making nine seconds of video on a MacBook Pro.",
            sources: [
              [
                "Making a clip from a photo",
                "https://news.ycombinator.com/item?id=44050109",
              ],
              [
                "Making video on a MacBook Pro",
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
    body: "Yes, as finished pictures. **Keep the prompt as well as the picture.** You can edit a Midjourney download in ComfyUI, but you’ll have to build the recipe yourself. Even with the same words, a different model can give you a different look.\n\nA ComfyUI PNG can carry its recipe inside it. If you share one, the recipient may be able to see your settings too.",
    evidence: {
      label: "How ComfyUI saves a workflow",
      href: "https://docs.comfy.org/basic-concepts/workflow",
    },
  },
  overview:
    "In Midjourney you write a sentence and pick from the results. In ComfyUI you can see each step, from the first words to the finished file. **That’s more to learn, and it’s also why you can change just one thing.**",
};
