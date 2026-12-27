import type { AlternativesGuide } from "../types";

export const wisprFlowAlternatives: AlternativesGuide = {
  slug: "wispr-flow",
  lead: "Thinking of leaving Wispr Flow: would you rather keep cloud dictation and pay monthly, or **run dictation on your own computer for free**? Hex, Handy and OpenWhispr take that trade three different ways.",
  overview:
    "Wispr Flow transcribes in the cloud and formats your words with the app around them. Its free plan has a weekly allowance, and model training is on by default there.\n\nHex, Handy and OpenWhispr are free and open source, and each transcribes on your own computer. Hex adds cleanup steps and a vocabulary list you choose. Handy keeps it plain and fully offline. OpenWhispr adds AI cleanup and an assistant, with local models or a cloud provider you connect yourself.",
  original: {
    intro:
      "Wispr Flow is a hosted dictation app that **puts cleaned-up text wherever your cursor is**.",
    slides: [],
    review: {
      intro:
        "**Wispr Flow is still the polished, everywhere option, if you accept the cloud.** It formats with the app around your text, on Mac, Windows, iPhone and Android. Its makers say transcription always happens in the cloud, and model training is on by default on Free and Pro.",
      good: [
        "**It dictates in any app.** Wispr Flow lists dictation in any app on its pricing page, with formatting that takes the app name and the surrounding textbox into account.",
        "**It runs on your phone too.** Wispr Flow offers Mac, Windows, iPhone and Android apps, which none of the three free apps here has.",
      ],
      bad: [
        "**Transcription always happens in the cloud.** Wispr's own data controls page says so, so there is no offline dictation in Wispr Flow.",
        "**Model training is on by default on Free and Pro.** Wispr's help center says the choice is on unless you switch it off in Settings > Data and Privacy, or choose Don't use my data for training while signing up.",
        "**The free plan runs out.** Free includes a weekly dictation allowance. Pro costs $15 a month, or $12 a month billed yearly.",
      ],
      questions: [
        {
          q: "Is Wispr Flow free?",
          a: "**Partly.** Free includes a weekly dictation allowance. Pro costs $15 a month, or $12 a month billed yearly, for unlimited dictation.",
          sources: [["Wispr Flow pricing", "https://wisprflow.ai/pricing"]],
        },
        {
          q: "Does Wispr Flow work offline?",
          a: "**No.** Wispr says transcription always occurs in the cloud, whether or not you allow your data to improve its models.",
          sources: [
            ["Wispr Flow data controls", "https://wisprflow.ai/data-controls"],
          ],
        },
        {
          q: "Is Wispr Flow open source?",
          a: "**No.** It is a hosted product from Wispr. Hex, Handy and OpenWhispr below are MIT-licensed on GitHub.",
          sources: [["Wispr Flow pricing", "https://wisprflow.ai/pricing"]],
        },
      ],
    },
  },
  outside: [
    {
      id: "hex",
      name: "Hex",
      icon: "hex.svg",
      href: "https://github.com/anomalyco/hex",
      action: "Visit Hex",
      ungraded: true,
    },
    {
      id: "handy",
      name: "Handy",
      icon: "handy.png",
      href: "https://github.com/cjpais/Handy",
      action: "Visit Handy",
      ungraded: true,
    },
    {
      id: "openwhispr",
      name: "OpenWhispr",
      icon: "openwhispr.svg",
      href: "https://github.com/OpenWhispr/openwhispr",
      action: "Visit OpenWhispr",
      ungraded: true,
    },
  ],
  apps: {
    hex: {
      intro:
        "Hex is free, open-source dictation that **transcribes on your device and pastes where you are**.",
      slides: [],
      review: {
        intro:
          "**Hex removed our filler words when dictating on Linux, but got the name wrong every time.** With synthetic speech through a virtual microphone, Hex pasted at the cursor in a blank document and an unsent message draft, transcribed the spoken correction word for word rather than applying it, and kept the $1,240 invoice, and brought a 26-second passage through complete. Its cleanup is on by default, and output can also run through steps you choose.",
        good: [
          "**It pasted at your cursor in both targets.** In our Linux test, text landed in a blank document and an unsent message draft, in one paste when you release the shortcut, and your clipboard kept its earlier contents afterwards.",
          '**It removed the filler words.** "Um" and "you know" did not reach the document, the spoken correction was transcribed word for word, not applied, and "one thousand two hundred forty dollars" became $1,240.',
          "**Offline held, and re-paste works.** With the network cut, the same passage came out word for word the same on Linux. Ctrl+Alt+V pasted the last dictation again, one copy per press.",
        ],
        bad: [
          '**It got the name wrong every time.** Our synthetic voice says Priya as pree-ya, and Hex wrote variants of "Prior" in every try. Adding Priya Nair to its vocabulary list did not change the retest. Some words also got odd capitals.',
          '**A spoken new paragraph stays words.** "New paragraph" was typed out instead of starting a new paragraph.',
          "**The first run downloads 731 MB without asking.** Hex downloaded Parakeet Unified English on first start, 734 MB with its detection and cleanup files.",
          '**There is no phone app, and Linux calls itself beta.** Hex is for Mac, Windows and Linux desktop, and its command line calls the Linux version "Linux beta".',
        ],
        questions: [
          {
            q: "Is Hex free?",
            a: "**Yes.** Hex 3.9.1 (December 19, 2026) is MIT-licensed on GitHub, with about 12,000 stars when we checked on December 26, 2026.",
            sources: [["Hex on GitHub", "https://github.com/anomalyco/hex"]],
          },
          {
            q: "Does Hex work offline?",
            a: "**Yes, after the first run.** Its maker says it downloads a speech model on first run and transcribes on your machine from then on. Separately, on a rented Mac on December 26, 2026, Hex 3.9.1's command-line tool transcribed a made-up recording offline and kept Tuesday at 10, Maya's Friday budget, April 15 and the $500 total, with numbers and dates reformatted. We haven't tested its Mac window. In file tests with our invented passages on the same Mac, Hex kept Priya, Thursday, $1,240 and the 36 views printout, but a spoken new-paragraph instruction stayed as comma text and filler words stayed in the second passage. On Linux with synthetic speech through a virtual microphone, the same passage came out word for word the same with the network cut.",
            sources: [["Hex on GitHub", "https://github.com/anomalyco/hex"]],
          },
        ],
      },
    },
    handy: {
      intro:
        "Handy is a free, open-source speech-to-text app that **works completely offline**.",
      slides: [],
      review: {
        intro:
          "**Handy is the plain, offline pick.** Press a shortcut, speak, and Handy pastes the transcription into your text field. Its maker says nothing is sent to the cloud.",
        good: [
          "**It works completely offline.** Handy's maker describes simple, privacy-focused transcription on your own computer, on Windows, Mac and Linux.",
          "**You can pick the speech model.** Handy offers Whisper models and Parakeet V3, with GPU acceleration when available.",
        ],
        bad: [
          "**It is plain transcription.** Handy's maker describes words appearing in your text field. Cleanup steps like Hex offers are not promised on the pages we read.",
          "**There is no phone app.** Handy is a desktop app for Windows, Mac and Linux.",
        ],
        questions: [
          {
            q: "Is Handy free?",
            a: "**Yes.** Handy 0.10.3 (December 7, 2026) is MIT-licensed on GitHub, with about 44,000 stars when we checked on December 26, 2026.",
            sources: [["Handy on GitHub", "https://github.com/cjpais/Handy"]],
          },
          {
            q: "Does Handy work offline?",
            a: "**Yes.** Its maker says Handy works completely offline, without sending information to the cloud. On a rented Mac on December 26, 2026, Handy's command-line tool transcribed a made-up recording offline with Whisper Small and returned the same words as Hex on the same script, with numbers and dates reformatted. We haven't tested its window, microphone or shortcut.",
            sources: [["Handy on GitHub", "https://github.com/cjpais/Handy"]],
          },
        ],
      },
    },
    openwhispr: {
      intro:
        "OpenWhispr is free, open-source dictation with **local models, or a cloud provider you connect**.",
      slides: [],
      review: {
        intro:
          "**OpenWhispr is the feature-rich pick.** Its maker lists local speech models whose audio never leaves your device, optional cloud processing with your own API key, AI cleanup, and a voice assistant that edits highlighted text in place.",
        good: [
          "**You choose where transcription runs.** Local models such as Parakeet and Whisper keep audio on your device. Cloud processing is optional, through a provider you connect.",
          "**It cleans up and translates.** OpenWhispr documents a cleanup pass, a custom dictionary, and a hotkey that dictates in one language and pastes in another.",
        ],
        bad: [
          "**Cloud mode sends your audio to a provider.** That only happens with a cloud provider you connect. The local mode stays on your machine.",
          "**Cloud features are paid.** OpenWhispr's maker lists the personal cloud API and MCP features as paid. On-device use has no account or word limit.",
          "**There is no phone app.** OpenWhispr is for Mac, Windows and Linux.",
        ],
        questions: [
          {
            q: "Is OpenWhispr free?",
            a: "**Yes for the open-source app.** OpenWhispr 1.12.8 (December 24, 2026) is MIT-licensed on GitHub, with about 14,000 stars when we checked on December 26, 2026. Cloud providers charge for their own minutes.",
            sources: [
              [
                "OpenWhispr on GitHub",
                "https://github.com/OpenWhispr/openwhispr",
              ],
            ],
          },
          {
            q: "Does OpenWhispr work offline?",
            a: "**Yes, with local models.** Its maker says local transcription means your audio never leaves your device. Cloud processing is a separate, optional choice.",
            sources: [
              [
                "OpenWhispr on GitHub",
                "https://github.com/OpenWhispr/openwhispr",
              ],
            ],
          },
        ],
      },
    },
  },
};
