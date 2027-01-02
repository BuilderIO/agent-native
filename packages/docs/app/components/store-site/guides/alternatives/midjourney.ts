import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const midjourneyAlternatives: AlternativesGuide = {
  slug: "midjourney",
  credits: [
    works.castle,
    works.icebear,
    { text: "Midjourney pictures: made with an older version." },
    {
      text: "ComfyUI pictures: a real photo resized and a saved picture reopened with no AI model, plus a desert bus repainted locally with SD 1.5 inpainting.",
    },
  ],
  lead: "You can take your favorite Midjourney prompt to a free image generator. Will **the same words** give you the same look?",
  quickTake:
    "**Midjourney** for one-sentence cover ideas.\n**InvokeAI** to retouch one area at a time.\n**ComfyUI** to rerun saved steps across a catalog.",
  original: {
    intro:
      "Describe the scene in a sentence and **let Midjourney fill in the details**.",
    unique:
      "Midjourney has a look of its own, and it can learn yours. **Rank pictures to build a style profile** you can use with new prompts.",
    good: "**You can start with a vague idea.** Describe a scene such as a blue enamel kettle in soft window light without setting up a model first.",
    bad: "**Getting an exact detail right may take several tries.** A reference gives Midjourney inspiration, but we haven’t tested how closely it follows one.",
    slides: [
      {
        src: "/store-preview/guides/midjourney/castle-midjourney.webp",
        alt: "Finished Midjourney image of a castle on a wooded hill at sunset",
        caption: "Made with an older version.",
        credit: works.castle,
        width: 1728,
        height: 864,
      },
      {
        src: "/store-preview/guides/midjourney/garden-town-midjourney.webp",
        alt: "Finished Midjourney image of a riverside town with glass domes and hanging gardens",
        width: 2048,
        height: 1024,
      },
      {
        src: "/store-preview/guides/midjourney/bear-midjourney.webp",
        alt: "Finished Midjourney image of a fluffy white bear cub in snow",
        caption: "Made with an older version.",
        credit: works.icebear,
        width: 2048,
        height: 2048,
      },
    ],
    review: {
      intro:
        "**Describe a scene in plain words and let Midjourney fill in the style.** There’s no model to download, though it can miss small details in your prompt.",
      good: [
        "**You can show it what you mean.** If “old-fashioned” keeps giving you the wrong decade, try a reference picture from the right one.",
        "**It can get a presentation moving.** One person saved hours on slide illustrations, even after touching them up in Photoshop.",
        "**You can fix part of a picture.** If the castle looks right but the tower looks wrong, erase just the tower in the editor and try again.",
      ],
      bad: [
        "**Small details can go missing.** One user found other models followed exact prompt details more closely.",
        "**A seed won’t save the whole recipe.** Keep the prompt, model version and settings too if you plan to come back to a picture.",
        "**The subscription adds up.** Midjourney Basic costs $10 a month, or $96 if you pay for a year.",
      ],
      link: ["Visit Midjourney", "https://www.midjourney.com/"],
      quotes: [
        {
          kind: "good",
          text: "I still use Midjourney, because all of these major players are so bad at stylistic and creative work.",
          emphasis: "I still use Midjourney",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=46292074",
        },
        {
          kind: "good",
          text: "I suspect a lot of people try it then bounce off back to Midjourney, like I did.",
          emphasis: "bounce off back to Midjourney, like I did",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43919768",
        },
        {
          kind: "bad",
          text: "I just cancelled my Midjourney subscription, it feels like it's fallen too far behind for the stuff I'd like to do.",
          emphasis: "fallen too far behind",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=41824926",
        },
        {
          kind: "bad",
          text: "I've only been using Midjourney but the other models you showcase really do adhere much better to the details of the prompt.",
          emphasis: "other models you showcase really do adhere much better",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46807122",
        },
      ],
      questions: [
        {
          q: "Can I use a picture as a starting point in Midjourney?",
          a: "**Yes, as inspiration rather than an exact copy.** Give Midjourney a reference picture and describe the scene, and expect details to change.",
          sources: [
            [
              "Using reference pictures",
              "https://docs.midjourney.com/hc/en-us/articles/32040250122381-Inspiration-Images",
            ],
          ],
        },
        {
          q: "Can I make a Midjourney picture larger?",
          a: "**Yes, with creative upscaling.** Upscaling can alter fine details from the original image.",
          sources: [
            [
              "Midjourney’s upscalers",
              "https://docs.midjourney.com/hc/en-us/articles/32804058614669-Upscalers",
            ],
          ],
        },
        {
          q: "How can I give a series of pictures a similar look?",
          a: "**Rank pictures to build a personal style profile.** Apply that profile to each prompt in the series.",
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
    invokeai: {
      intro:
        "InvokeAI gives you a prompt box for making pictures and **a canvas for changing just the parts you choose**. It’s free and open source.",
      unique:
        "Every picture keeps its own settings inside the file. **Recall all brings back its model, words and starting number**, ready to change one thing.",
      good: "**Start with a form.** Choose a model, describe the picture and set its size.",
      bad: "**Download a model before making your first picture.** Model Manager offers a starter bundle in one click, but large downloads take time.",
      slides: [
        {
          src: "/store-preview/guides/midjourney/kettle-invokeai.webp",
          alt: "InvokeAI with a prompt and size settings on the left, a picture of a blue kettle on a wooden table in the middle and a gallery on the right",
          width: 1920,
          height: 960,
        },
        {
          src: "/store-preview/guides/midjourney/invoke-inpaint.webp",
          alt: "InvokeAI’s canvas with a blue kettle and a white bowl of lemons on a wooden table, two inpaint masks in the layer list and an Accept to layer button",
          width: 2032,
          height: 1073,
        },
      ],
      review: {
        intro:
          "InvokeAI lets you **start with a form** without connecting a diagram of steps.",
        good: [
          "**You can fix one part of a picture.** Paint a mask over the corner that looks wrong, describe what belongs there, and accept the result to a new layer. Everything outside the mask is kept.",
          "**You can pick up an old picture where you left off.** InvokeAI stores the settings used to make each picture inside the file, so Recall all can restore its model, words, starting number and size, even from a downloaded copy.",
          "**Client work can stay on your computer.** With a local model, prompts and pictures stay on your machine, and the internet is needed only to download the model.",
        ],
        bad: [
          "**Expect a local sign-in by default.** The administrator account stays on your server and doesn’t require an email address.",
          "**Allow enough memory.** The makers recommend at least 16 GB on Apple silicon Macs and more for larger models, and describe video support as a prototype.",
          "**Choose a style file for your model family.** Instead of ranking pictures as you would in Midjourney, add a matching concept or LoRA.",
        ],
        questions: [
          {
            q: "Can I run the same steps on many pictures at once?",
            a: "**Yes, through workflow loop nodes.** A workflow can repeat the same steps for every item in a collection or try several starting numbers one by one.",
            sources: [
              [
                "InvokeAI on loop nodes in workflows",
                "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/08.Workflows/loop-nodes.mdx#L9",
              ],
            ],
          },
          {
            q: "Do I need an account for InvokeAI?",
            a: "**InvokeAI normally asks for a local administrator account**, with an optional email. Its makers describe how to return to single-user mode.",
            sources: [
              [
                "InvokeAI installation",
                "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/start-here/installation.mdx#L52",
              ],
              [
                "Upgrading to InvokeAI 7",
                "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/start-here/upgrading.mdx#L16-L26",
              ],
            ],
          },
          {
            q: "Where do a picture’s settings go when I save it?",
            a: "**Your prompt and settings travel inside the downloaded file.** Anyone with the file can read that metadata or restore the settings with Recall all.",
            sources: [
              [
                "InvokeAI on recalling settings from a picture",
                "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/06.Gallery/gallery-reference.mdx#L83",
              ],
            ],
          },
          {
            q: "Can InvokeAI make a picture larger?",
            a: "**Yes, Upscale enlarges the picture with a dedicated model.** Refine can then add detail based on your prompt.",
            sources: [
              [
                "InvokeAI upscaling",
                "https://github.com/invoke-ai/InvokeAI/blob/v7.0.1/docs/src/content/docs/Users%20Guide/04.Image%20Generation/upscale.mdx#L21",
              ],
            ],
          },
        ],
      },
    },
    comfyui: {
      intro:
        "A free, open-source app that lets you **choose the model and connect the steps** that turn your words into a picture. The butterfly in our ComfyUI pictures is a real photo we resized with those steps, not a generated illustration.",
      unique:
        "A PNG from ComfyUI can remember how it was made. **Drag it back onto the canvas to reopen the recipe**, ready to change.",
      good: "**You can reuse the work.** Once you’ve settled on a size for your shop’s product photos, use the same steps for the next delivery. With a local model you can work offline, too.",
      bad: "**There’s more to set up.** To make pictures from words in the Agent-Native version, you supply the model files. A single download can take several gigabytes.",
      slides: [
        {
          src: "/store-preview/apps/comfyui-reopened.webp",
          alt: "ComfyUI canvas after dropping a saved PNG back: six restored steps with their settings beside the butterfly photo",
          caption: "A saved picture reopened. No AI model used.",
          width: 2880,
          height: 1800,
        },
      ],
      review: {
        intro:
          "**Follow the lines to see how the picture comes together.** You can change one step and keep the rest for the next picture.",
        good: [
          "**You can fix one thing at a time.** If the picture needs to fit a tall book cover, change the dimensions and leave the words and model alone.",
          "**You can bring your own style.** One user made a comic with a model trained on their own drawings.",
          "**Client work can stay on your computer.** Once you have the model and files you need, you can work offline.",
        ],
        bad: [
          "**Start with a template.** It shows how the steps connect and lists the model files you need.",
          "**Your computer sets the pace.** Local image generation took at least a minute per image on a 16 GB Mac, and much longer at larger sizes or with heavier models.",
          "**Leave updates until after a deadline.** A Windows user reported problems updating ComfyUI.",
        ],
        quotes: [
          {
            kind: "good",
            text: "…I've found it a nice interface once you get used to it. Copy/paste a workflow to start with if you're lost.",
            emphasis: "a nice interface",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48668446",
          },
          {
            kind: "good",
            text: "I was using ComfyUI recently and the docs told me to drag a screenshot of a node configuration to load it. I was in disbelief but it worked.",
            emphasis: "I was in disbelief but it worked",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=38986286",
          },
          {
            kind: "good",
            text: "I love running Flux2 locally via ComfyUI.",
            emphasis: "I love running Flux2 locally",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49185135",
          },
          {
            kind: "bad",
            text: "In ComfyUI using default z-image workflow, generating a single image just took me 399 seconds, during which the computer froze and my airpods lost audio.",
            emphasis: "the computer froze and my airpods lost audio",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=46176998",
          },
          {
            kind: "bad",
            text: "I am on an all AMD system with a 9070 (not XT ) I have been fighting Comfy UI for weeks…",
            emphasis: "fighting Comfy UI for weeks",
            source: "Level1Techs, 2025",
            url: "https://forum.level1techs.com/t/ai-shenanigans-on-9070xt-in-arch-linux-cachyos/230978/23",
          },
        ],
        questions: [
          {
            q: "Do I need an NVIDIA graphics card for ComfyUI?",
            a: "**No, some AMD and Intel cards also work.** On a Mac, ComfyUI Desktop needs Apple silicon and at least 8 GB of memory, with 16 GB recommended and more for larger models.",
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
            a: "**Drop the PNG onto the canvas to load any saved workflow.** If you see only the picture, ask for the workflow file. You’ll need the right models and add-ons to run it.",
            sources: [
              [
                "ComfyUI’s workflow guide",
                "https://docs.comfy.org/basic-concepts/workflow",
              ],
            ],
          },
          {
            q: "Can ComfyUI make videos?",
            a: "**Yes, but a short clip can take a lot of time and memory.** One MacBook Pro user spent over an hour making nine seconds of video. Another user nearly ran out of memory animating a photo.",
            sources: [
              [
                "Making a clip from a photo",
                "https://news.ycombinator.com/item?id=44050109",
              ],
              [
                "One MacBook Pro user’s nine-second video",
                "https://news.ycombinator.com/item?id=49252931",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "invokeai",
      name: "InvokeAI",
      icon: "invokeai.png",
      href: "https://invoke.ai/",
      action: "Visit InvokeAI",
    },
  ],
  compatibility: {
    heading: "Can you bring your Midjourney pictures with you?",
    table: {
      takeaway:
        "**Bring the prompt and settings with the picture**, and expect to rebuild the steps in the new tool.",
      columns: [
        "Finished Midjourney picture",
        "Pictures you make in the new app",
        "What to expect",
      ],
      rows: [
        {
          app: "InvokeAI",
          cells: [
            { status: "partial", text: "Editable as a picture" },
            {
              status: "partial",
              text: "Settings stored in the file (documentation)",
            },
            "Recall all works on pictures made in InvokeAI, **not on Midjourney downloads**. A different model can give a different look with the same words.",
          ],
        },
        {
          app: "ComfyUI",
          cells: [
            { status: "partial", text: "Editable as a picture" },
            {
              status: "partial",
              text: "PNG can carry its recipe",
            },
            "Drag a PNG made in ComfyUI back onto the canvas to reopen its steps. If the workflow data was stripped out, you’ll get just the picture. **You’ll need the models and add-ons to run those steps.**",
          ],
        },
      ],
      caption:
        "A finished Midjourney picture doesn’t contain a workflow to edit and send back.",
    },
    body: "**Keep the prompt as well as the picture.** If you share an InvokeAI or ComfyUI file, the recipient may be able to see the settings stored inside it.",
    evidence: {
      label: "How ComfyUI saves a workflow",
      href: "https://docs.comfy.org/basic-concepts/workflow",
    },
  },
  overview:
    "Midjourney handles the setup so you can concentrate on choosing between pictures. InvokeAI gives you a form and a canvas for corrections, while ComfyUI lets you change each step from the prompt to the final file.",
};
