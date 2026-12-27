// i18n-copy-ignore: i18n-raw-literal-disable-file for English source translated by the guide loader.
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
      quotes: [
        {
          kind: "good",
          text: "Wispr Flow is shockingly good at dictation",
          emphasis: "Wispr Flow is shockingly good at dictation",
          source: "Hacker News, August 2025",
          url: "https://news.ycombinator.com/item?id=44899087",
        },
        {
          kind: "bad",
          text: "there's a clear regression: Word Error Rate rose from 9.0% to 11.2% (lower is better)",
          emphasis: "Word Error Rate rose from 9.0% to 11.2%",
          source: "Hacker News, June 2026",
          url: "https://news.ycombinator.com/item?id=48548002",
        },
      ],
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
      slides: [
        {
          src: "/store-preview/guides/wispr-flow/hex-document.webp",
          alt: "A blank document holding the passage dictated by Hex on Linux, with PRIAR misheard and the spoken words New paragraph typed as text.",
          source: "https://github.com/anomalyco/hex",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/hex-draft.webp",
          alt: "The same dictated passage in an unsent message draft addressed to Priya Nair.",
          source: "https://github.com/anomalyco/hex",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/hex-settings.webp",
          alt: "Hex settings on Linux after the dictation test.",
          source: "https://github.com/anomalyco/hex",
          width: 1960,
          height: 1472,
        },
        {
          src: "/store-preview/guides/wispr-flow/hex-models.webp",
          alt: "Hex speech model choices on Linux, with Parakeet Unified English selected.",
          source: "https://github.com/anomalyco/hex",
          width: 1960,
          height: 1472,
        },
        {
          src: "/store-preview/guides/wispr-flow/hex-while-talking.webp",
          alt: "A blank document with Hex's floating black waveform pill at the top, recorded while dictating on Linux.",
          source: "https://github.com/anomalyco/hex",
          width: 2560,
          height: 1600,
        },
      ],
      review: {
        clip: {
          src: "/store-preview/guides/wispr-flow/hex-dictation-clip.mp4?v=3d05269104",
          poster:
            "/store-preview/guides/wispr-flow/hex-dictation-clip.webp?v=cde852495f",
          width: 1280,
          height: 800,
          alt: "Hex dictating the test passage into a blank document on Linux.",
        },
        intro:
          "**Hex removed our filler words when dictating on Linux, but got the name wrong every time.** With synthetic speech through a virtual microphone, Hex pasted at the cursor in a blank document and an unsent message draft, transcribed the spoken correction word for word rather than applying it, and kept the $1,240 invoice, and brought a 26-second passage through complete. Its cleanup is on by default, and output can also run through steps you choose.",
        quotes: [
          {
            kind: "good",
            text: "I basically have moved completely away from typing",
            emphasis: "moved completely away from typing",
            source: "Hacker News, December 2026",
            url: "https://news.ycombinator.com/item?id=50898156",
          },
        ],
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
      slides: [
        {
          src: "/store-preview/guides/wispr-flow/handy-document.webp",
          alt: "A blank document holding the passage dictated by Handy on Linux, with Prior misheard, 430 without a colon, and no full stops.",
          source: "https://github.com/cjpais/Handy",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/handy-draft.webp",
          alt: "The same dictated passage in an unsent message draft addressed to Priya Nair.",
          source: "https://github.com/cjpais/Handy",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/handy-settings.webp",
          alt: "Handy settings on Linux after the dictation test.",
          source: "https://github.com/cjpais/Handy",
          width: 1440,
          height: 1200,
        },
        {
          src: "/store-preview/guides/wispr-flow/handy-models.webp",
          alt: "Handy speech model choices on Linux.",
          source: "https://github.com/cjpais/Handy",
          width: 1440,
          height: 1200,
        },
      ],
      review: {
        intro:
          "**Handy is the plain, offline pick.** Press a shortcut, speak, and Handy pastes the transcription into your text field. Its maker says nothing is sent to the cloud.",
        quotes: [
          {
            kind: "good",
            text: "I am using it daily to drive Claude and it works really-well for me (much better than macOS dictation mode)",
            emphasis: "much better than macOS dictation mode",
            source: "Hacker News, March 2026",
            url: "https://news.ycombinator.com/item?id=47225335",
          },
          {
            kind: "bad",
            text: "it was not accurate for my accent, was missing lot of words",
            emphasis: "not accurate for my accent",
            source: "Hacker News, October 2026",
            url: "https://news.ycombinator.com/item?id=50052237",
          },
        ],
        good: [
          "**It pasted at your cursor offline.** In our Linux test Handy delivered text in a blank document and an unsent draft, and worked the same with the network cut. Its maker describes simple, privacy-focused transcription on your own computer, on Windows, Mac and Linux.",
          "**You pick the speech model, and it asks first.** Handy offers Whisper models and Parakeet, with GPU acceleration when available. First run asks before downloading a model.",
        ],
        bad: [
          "**Its punctuation varied and names came out wrong.** The same recording got different punctuation between tries, final full stops were missing every time, and adding Priya Nair to its custom words did not correct the name.",
          '**"You know" stayed.** Handy removed "um" in our test, but "you know" stayed and a spoken new-paragraph instruction was typed as words.',
          "**There is no phone app.** Handy is a desktop app for Windows, Mac and Linux. We found no shortcut to paste the last dictation again in Handy 0.10.3 on Linux; its history keeps the last five dictations with copy buttons.",
        ],
        questions: [
          {
            q: "Is Handy free?",
            a: "**Yes.** Handy 0.10.3 (December 7, 2026) is MIT-licensed on GitHub, with about 44,000 stars when we checked on December 26, 2026.",
            sources: [["Handy on GitHub", "https://github.com/cjpais/Handy"]],
          },
          {
            q: "Does Handy work offline?",
            a: "**Yes.** Its maker says Handy works completely offline, without sending information to the cloud. On a rented Mac on December 26, 2026, Handy's command-line tool transcribed a made-up recording offline with Whisper Small and returned the same words as Hex on the same script, with numbers and dates reformatted. On Linux with synthetic speech through a virtual microphone, Handy pasted at the cursor in a blank document and an unsent draft and worked the same offline. Its punctuation varied between tries and the name came out wrong every try. We haven't tested it with a real microphone.",
            sources: [["Handy on GitHub", "https://github.com/cjpais/Handy"]],
          },
        ],
      },
    },
    openwhispr: {
      intro:
        "OpenWhispr is free, open-source dictation with **local models, or a cloud provider you connect**.",
      slides: [
        {
          src: "/store-preview/guides/wispr-flow/openwhispr-document.webp",
          alt: "A blank document holding the passage dictated by OpenWhispr on Linux, spelled harbour, with is$1,240 missing its space.",
          source: "https://github.com/OpenWhispr/openwhispr",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/openwhispr-draft.webp",
          alt: "The same dictated passage in an unsent message draft addressed to Priya Nair.",
          source: "https://github.com/OpenWhispr/openwhispr",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/openwhispr-settings.webp",
          alt: "OpenWhispr settings on Linux after the dictation test.",
          source: "https://github.com/OpenWhispr/openwhispr",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/openwhispr-cloud-or-device.webp",
          alt: "OpenWhispr's choice between cloud dictation and on-device transcription during setup.",
          source: "https://github.com/OpenWhispr/openwhispr",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/openwhispr-privacy.webp",
          alt: "OpenWhispr privacy settings, with data-sharing choices off by default.",
          source: "https://github.com/OpenWhispr/openwhispr",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/openwhispr-while-talking.webp",
          alt: "A blank document with OpenWhispr's live-transcription box at the bottom right showing High Prior, during dictation on Linux.",
          source: "https://github.com/OpenWhispr/openwhispr",
          width: 2560,
          height: 1600,
        },
      ],
      review: {
        clip: {
          src: "/store-preview/guides/wispr-flow/openwhispr-dictation-clip.mp4?v=633209d8c5",
          poster:
            "/store-preview/guides/wispr-flow/openwhispr-dictation-clip.webp?v=5db42d3536",
          width: 1280,
          height: 800,
          alt: "OpenWhispr dictating the test passage into a blank document on Linux.",
        },
        intro:
          "**OpenWhispr is the feature-rich pick.** Its maker lists local speech models whose audio never leaves your device, optional cloud processing with your own API key, AI cleanup, and a voice assistant that edits highlighted text in place.",
        quotes: [
          {
            kind: "bad",
            text: "I have dictated for more than a minute and then learned that nothing was picked up, so I had to say all of it again.",
            emphasis: "then learned that nothing was picked up",
            source: "GitHub issue, December 2026",
            url: "https://github.com/OpenWhispr/openwhispr/issues/4027",
          },
        ],
        good: [
          "**You choose where transcription runs.** Local models such as Parakeet and Whisper keep audio on your device. In our Linux test on its on-device route, OpenWhispr pasted at the cursor in both targets and worked the same offline. Cloud processing is optional, through a provider you connect.",
          "**It cleans up and translates, when you turn cleanup on.** OpenWhispr documents a cleanup pass, a custom dictionary, and a hotkey that dictates in one language and pastes in another. Cleanup is off by default; we tested with it off.",
        ],
        bad: [
          "**The default model cannot use its dictionary.** OpenWhispr's makers say Ribbon 1 can't use your dictionary for dictation, so added words did not change our result. The name Priya came out wrong every try.",
          '**Fillers stay unless you turn cleanup on.** In our test "um" and "you know" stayed, one sentence split in the wrong place, and the space before $1,240 was missing.',
          "**Cloud mode needs an account, and there is no phone app.** Cloud processing only happens with a provider you connect, and OpenWhispr's maker lists the personal cloud API and MCP features as paid. There are no phone apps; OpenWhispr is for Mac, Windows and Linux.",
          "**Check subtitle timing against the audio.** When we imported a 10.7-second clip with Ribbon, OpenWhispr 1.12.8 exported a single SRT caption covering only the first three seconds.",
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
            a: "**Yes, with local models.** Its maker says local transcription means your audio never leaves your device. Cloud processing is a separate, optional choice. On Linux with synthetic speech through a virtual microphone, its on-device route pasted at the cursor in both targets and came out word for word the same with the network cut. Its cloud route needs an account and was not tested.",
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
