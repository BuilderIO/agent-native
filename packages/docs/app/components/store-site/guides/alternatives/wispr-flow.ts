// i18n-copy-ignore: i18n-raw-literal-disable-file for English source translated by the guide loader.
import { hexDictation, openWhisprDictation } from "../clips";
import type { AlternativesGuide } from "../types";

export const wisprFlowAlternatives: AlternativesGuide = {
  slug: "wispr-flow",
  lead: "Free dictation can cut every “um” and still **get your client’s name wrong**. How much editing will you have to do?",
  quickTake:
    "Pick **Handy** for simple offline dictation.\nChoose **Hex** to strip out filler words.\nUse **OpenWhispr** to dictate on an iPhone.",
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
      ],
      good: [
        "**It dictates in any app.** Wispr Flow lists dictation in any app on its pricing page, with formatting that takes the app name and the surrounding textbox into account.",
        "**It runs on your phone too.** Wispr Flow offers Mac, Windows, iPhone and Android apps. OpenWhispr also offers an iPhone and iPad app.",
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
      keepsWindow: true,
      intro:
        "Hex is free, open-source dictation that **transcribes on your device and pastes where you are**.",
      slides: [
        {
          src: "/store-preview/guides/wispr-flow/hex-document.webp",
          alt: "A blank document holding the passage dictated by Hex on Linux, with PRIAR misheard and the spoken words New paragraph typed as text.",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/hex-draft.webp",
          alt: "The same dictated passage in an unsent message draft addressed to Priya Nair.",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/hex-settings.webp",
          alt: "Hex settings on Linux after the dictation test.",
          width: 1960,
          height: 1472,
        },
        {
          src: "/store-preview/guides/wispr-flow/hex-models.webp",
          alt: "Hex speech model choices on Linux, with Parakeet Unified English selected.",
          width: 1960,
          height: 1472,
        },
        {
          src: "/store-preview/guides/wispr-flow/hex-while-talking.webp",
          alt: "A blank document with Hex's floating black waveform pill at the top, recorded while dictating on Linux.",
          width: 2560,
          height: 1600,
        },
      ],
      review: {
        clip: hexDictation,
        intro:
          "**Hex strips out filler words by default, though you still need to check names and spoken corrections.** It pastes straight at your cursor without wiping your clipboard, formats spoken dollar amounts into figures, and lets you add custom cleanup steps - but it types spoken corrections word for word instead of applying them.",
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
          "**Pastes right at your cursor without wiping your clipboard.** Text lands in documents and drafts in one paste when you release the shortcut, leaving your earlier clipboard intact.",
          '**Removes filler words and formats numbers.** Strips out "um" and "you know" and turns spoken dollar amounts into figures by default.',
          "**Works offline and supports one-key re-paste.** Once the speech model is downloaded, offline dictation behaves the same as online, and Ctrl+Alt+V pastes your last dictation again.",
        ],
        bad: [
          "**Check names even after adding them to the vocabulary.** Custom vocabulary entries didn’t reliably fix unfamiliar names on Linux or Mac.",
          "**“New paragraph” doesn’t work right away.** Hex types the words until you turn on Spoken formatting in Labs.",
          "**Expect a large first download.** Hex downloads about 733 MB of speech model files on first launch before you can dictate.",
          '**There is no phone app, and Linux calls itself beta.** Hex is for Mac, Windows and Linux desktop, and its command line calls the Linux version "Linux beta".',
        ],
        questions: [
          {
            q: "Is Hex free?",
            a: "**Yes.** You can dictate on your computer for free.",
            sources: [["Hex on GitHub", "https://github.com/anomalyco/hex"]],
          },
          {
            q: "Does Hex work offline?",
            a: "**Yes.** Download the speech model while you’re online, and Hex can then transcribe on your computer without an internet connection.",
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
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/handy-draft.webp",
          alt: "The same dictated passage in an unsent message draft addressed to Priya Nair.",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/handy-settings.webp",
          alt: "Handy settings on Linux after the dictation test.",
          width: 1440,
          height: 1200,
        },
        {
          src: "/store-preview/guides/wispr-flow/handy-models.webp",
          alt: "Handy speech model choices on Linux.",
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
          "**Pastes at your cursor offline.** Works across documents and drafts on Windows, Mac and Linux with nothing sent to the cloud.",
          "**For English, try Parakeet Unified English first.** It made fewer mistakes than Whisper Base (Wispr Flow wasn’t compared in the same test).",
        ],
        bad: [
          "**Punctuation can vary on Linux, and custom words don’t always fix names.** Final periods can drop, and unfamiliar names may still need a manual fix.",
          '**"You know" stays.** Handy strips "um", but keeps phrases like "you know" and types "new paragraph" as literal words.',
          "**There is no phone app or re-paste shortcut.** Handy is desktop-only; to re-paste, copy from the last five items in its history panel.",
        ],
        questions: [
          {
            q: "Is Handy free?",
            a: "**Yes.** Handy is free to download and use.",
            sources: [["Handy on GitHub", "https://github.com/cjpais/Handy"]],
          },
          {
            q: "Does Handy work offline?",
            a: "**Yes.** Download a speech model first, and Handy can then type what you say without an internet connection.",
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
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/openwhispr-draft.webp",
          alt: "The same dictated passage in an unsent message draft addressed to Priya Nair.",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/openwhispr-settings.webp",
          alt: "OpenWhispr settings on Linux after the dictation test.",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/openwhispr-cloud-or-device.webp",
          alt: "OpenWhispr's choice between cloud dictation and on-device transcription during setup.",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/openwhispr-privacy.webp",
          alt: "OpenWhispr privacy settings, with data-sharing choices off by default.",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/wispr-flow/openwhispr-while-talking.webp",
          alt: "A blank document with OpenWhispr's live-transcription box at the bottom right showing High Prior, during dictation on Linux.",
          width: 2560,
          height: 1600,
        },
      ],
      review: {
        clip: openWhisprDictation,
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
          "**You choose where transcription runs.** Local models such as Parakeet and Whisper keep audio on your device and work offline; cloud processing is optional through a provider you connect.",
          "**Optional cleanup and translation.** OpenWhispr includes a cleanup pass, a custom dictionary, and a hotkey that dictates in one language and pastes in another. Cleanup is off until you turn it on.",
        ],
        bad: [
          "**The default model cannot use its dictionary.** OpenWhispr's makers say Ribbon 1 can't use custom words for dictation, so check names carefully or pick another model.",
          "**Fillers and rough spacing stay until you turn cleanup on.** Out of the box, filler words stay in, sentence breaks can land in the wrong spot, and spaces before currency amounts can drop.",
          "**Cloud mode needs an account.** You connect a provider yourself. OpenWhispr charges for its personal cloud API and MCP features.",
          "**Exported SRT subtitles can cut off early.** Imported audio can export with only the opening seconds captioned when using Ribbon.",
        ],
        questions: [
          {
            q: "Is OpenWhispr free?",
            a: "**Yes, if you use a local model.** Cloud providers may charge for transcription.",
            sources: [
              [
                "OpenWhispr on GitHub",
                "https://github.com/OpenWhispr/openwhispr",
              ],
            ],
          },
          {
            q: "Does OpenWhispr work offline?",
            a: "**Yes.** Choose a local model and download it before going offline. Cloud transcription needs a connection and an account.",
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
