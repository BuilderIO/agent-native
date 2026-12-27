import type { GuideData } from "./types";

// i18n-copy-ignore: i18n-raw-literal-disable-file for English source translated by the guide loader.
export const wisprFlow: GuideData = {
  slug: "wispr-flow",
  grid: {
    apps: ["Wispr Flow", "Hex", "Handy", "OpenWhispr"],
    rows: [
      {
        id: "dictation-anywhere",
        name: "Dictates into any app",
        values: ["verified", "verified", "verified", "verified"],
        sources: [
          "https://wisprflow.ai/pricing",
          "https://github.com/anomalyco/hex",
          "https://github.com/cjpais/Handy",
          "https://github.com/OpenWhispr/openwhispr",
        ],
        note: "Wispr Flow lists dictation in any app. Hex pastes into whatever app you are in, Handy into any text field, and OpenWhispr at your cursor.",
        tested: [1],
      },
      {
        id: "offline",
        name: "Works offline",
        values: ["missing", "verified", "verified", "verified"],
        sources: [
          "https://wisprflow.ai/data-controls",
          "https://github.com/anomalyco/hex",
          "https://github.com/cjpais/Handy",
          "https://github.com/OpenWhispr/openwhispr",
        ],
        note: "Wispr Flow always transcribes in the cloud. Hex downloads its model on first run and then transcribes on your machine. Handy works completely offline. OpenWhispr's local models keep audio on your device, and its cloud mode is optional.",
        tested: [1],
      },
      {
        id: "cleanup",
        name: "Removes filler words and fixes punctuation",
        values: ["partial", "partial", "unknown", "partial"],
        sources: [
          "https://wisprflow.ai/data-controls",
          "https://github.com/anomalyco/hex",
          "https://github.com/cjpais/Handy",
          "https://github.com/OpenWhispr/openwhispr",
        ],
        note: 'Wispr Flow formats with the app and textbox around your words. Hex removed "um" and "you know" when dictating on Linux and turned "one thousand two hundred forty dollars" into $1,240, but a spoken new-paragraph instruction stayed as words; in a Mac file test the same fillers stayed. OpenWhispr documents an AI cleanup pass. Handy\'s maker describes plain transcription, and its Mac file test returned the same words as Hex on the same script. Our Linux dictation test for Handy and OpenWhispr is still to come.',
        tested: [1],
      },
      {
        id: "vocabulary",
        name: "Learns your names",
        values: ["verified", "verified", "unknown", "verified"],
        sources: [
          "https://wisprflow.ai/data-controls",
          "https://github.com/anomalyco/hex",
          "https://github.com/cjpais/Handy",
          "https://github.com/OpenWhispr/openwhispr",
        ],
        note: "Wispr Flow can add words you correct to its dictionary automatically. Hex has a vocabulary list; adding Priya Nair did not change our Linux retest, where the synthetic voice's pronunciation still came out wrong. OpenWhispr lists a custom dictionary. We found no built-in vocabulary list on the Handy pages we read.",
        tested: [1],
      },
      {
        id: "translate",
        name: "Dictate in one language, paste in another",
        values: ["unknown", "unknown", "unknown", "verified"],
        sources: [
          "https://wisprflow.ai/pricing",
          "https://github.com/anomalyco/hex",
          "https://github.com/cjpais/Handy",
          "https://github.com/OpenWhispr/openwhispr",
        ],
        note: "OpenWhispr documents a translation hotkey. We found no translation mode for the other three on the pages we read.",
      },
      {
        id: "repaste",
        name: "Pastes your last dictation again",
        values: ["unknown", "verified", "unknown", "unknown"],
        sources: [
          "https://wisprflow.ai/pricing",
          "https://github.com/anomalyco/hex",
          "https://github.com/cjpais/Handy",
          "https://github.com/OpenWhispr/openwhispr",
        ],
        note: "Hex lists a shortcut that pastes the last dictation again, and Ctrl+Alt+V did so in our Linux test, one copy per press. We found no equivalent on the other makers' pages we read.",
        tested: [1],
      },
      {
        id: "phones",
        name: "Runs on iPhone or Android",
        values: ["verified", "missing", "missing", "missing"],
        sources: [
          "https://wisprflow.ai/pricing",
          "https://github.com/anomalyco/hex",
          "https://github.com/cjpais/Handy",
          "https://github.com/OpenWhispr/openwhispr",
        ],
        note: "Wispr Flow runs on Mac, Windows, iPhone and Android. Hex, Handy and OpenWhispr are desktop apps for Mac, Windows and Linux.",
      },
      {
        id: "open-source",
        name: "Open source",
        values: ["missing", "verified", "verified", "verified"],
        sources: [
          "https://wisprflow.ai/pricing",
          "https://github.com/anomalyco/hex",
          "https://github.com/cjpais/Handy",
          "https://github.com/OpenWhispr/openwhispr",
        ],
        note: "Hex 3.9.1 (December 19, 2026), Handy 0.10.3 (December 7, 2026) and OpenWhispr 1.12.8 (December 24, 2026) are MIT on GitHub, with about 12,000, 44,000 and 14,000 stars when we checked on December 26, 2026. Wispr Flow is a hosted product.",
      },
    ],
  },
  gridIntro:
    "**All three free apps dictate on your own computer; Wispr Flow dictates in its cloud.** What you give up is the phone apps, and what you gain is offline dictation with no weekly allowance.",
  feedback: [
    {
      name: "Wispr Flow",
      love: "**Dictation in any app, formatted for where you are.** Wispr Flow uses the app name and surrounding textbox to shape its output.",
      miss: "**Cloud-only, with training on by default.** Transcription always happens in the cloud, and model improvement is on for Free and Pro until you switch it off.",
      takeaway:
        "Choose Wispr Flow if you mainly want polished dictation everywhere, phone included, and you accept the cloud and the monthly price.",
      quotes: [
        {
          text: "Wispr Flow is shockingly good at dictation",
          emphasis: "Wispr Flow is shockingly good at dictation",
          source: "Hacker News, August 2025",
          href: "https://news.ycombinator.com/item?id=44899087",
        },
        {
          text: "i didnt want to pay $12/month for wispr flow or have my audio sent to the cloud",
          emphasis: "have my audio sent to the cloud",
          source: "Hacker News, March 2026",
          href: "https://news.ycombinator.com/item?id=47514710",
        },
      ],
    },
    {
      name: "Hex",
      love: '**It pasted at the cursor and removed our filler words.** In our Linux test Hex delivered text in a blank document and an unsent draft, took out "um" and "you know", and kept working the same offline.',
      miss: "**It got the name wrong every time, and the first run downloads 731 MB.** Our synthetic voice says Priya as pree-ya, adding the name to its vocabulary changed nothing, and a spoken new paragraph stayed as words.",
      takeaway:
        "Choose Hex if you want local dictation with cleanup steps you control, and can check names it gets wrong. There is no phone app.",
      quotes: [
        {
          text: "I basically have moved completely away from typing",
          emphasis: "moved completely away from typing",
          source: "Hacker News, December 2026",
          href: "https://news.ycombinator.com/item?id=50898156",
        },
      ],
    },
    {
      name: "Handy",
      love: "**Completely offline plain transcription.** Handy pastes what you say into any text field, on your own computer.",
      miss: "**No phone app, and cleanup is not promised.** Handy's maker describes plain transcription into any field.",
      takeaway:
        "Choose Handy if you want the simplest free offline dictation and do not need cleanup steps.",
      quotes: [
        {
          text: "I am using it daily to drive Claude and it works really-well for me (much better than macOS dictation mode)",
          emphasis: "much better than macOS dictation mode",
          source: "Hacker News, March 2026",
          href: "https://news.ycombinator.com/item?id=47225335",
        },
        {
          text: "convert phrases like \"period\" or \"exclamation point\" or \"new line\" into punctuation and formatting rather than inserting literal strings",
          emphasis: "rather than inserting literal strings",
          source: "GitHub discussion, January 2026",
          href: "https://github.com/cjpais/Handy/discussions/662",
        },
      ],
    },
    {
      name: "OpenWhispr",
      love: "**Local or cloud, with cleanup and translation.** OpenWhispr documents local models, AI cleanup, a custom dictionary and a translation hotkey.",
      miss: "**Cloud mode sends audio to the provider you connect, and there is no phone app.** Local mode keeps audio on your device.",
      takeaway:
        "Choose OpenWhispr if you want cleanup, translation and an assistant, with local models or your own provider key.",
      quotes: [
        {
          text: "it already supports a greater variety of models than Yogurt",
          emphasis: "greater variety of models",
          source: "Hacker News, November 2026",
          href: "https://news.ycombinator.com/item?id=50458956",
        },
        {
          text: "I have dictated for more than a minute and then learned that nothing was picked up, so I had to say all of it again.",
          emphasis: "then learned that nothing was picked up",
          source: "GitHub issue, December 2026",
          href: "https://github.com/OpenWhispr/openwhispr/issues/4027",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Wispr Flow free?",
      "**Partly.** Free includes a weekly dictation allowance. Pro costs $15 a month, or $12 a month billed yearly, for unlimited dictation.",
      "Wispr Flow pricing",
      "https://wisprflow.ai/pricing",
    ],
    [
      "Does Wispr Flow work offline?",
      "**No.** Wispr says transcription always occurs in the cloud.",
      "Wispr Flow data controls",
      "https://wisprflow.ai/data-controls",
    ],
    [
      "Can Wispr Flow train on what I dictate?",
      "**By default on Free and Pro, yes.** Wispr's help center says Improve the model for everyone is on by default there and always off on Growth and Enterprise. You can switch it off in Settings > Data and Privacy. Third-party AI providers never train on your data, Wispr says.",
      "Wispr Flow help center",
      "https://docs.wisprflow.ai/articles/3665250541-Getting-started-with-Notetaker",
    ],
    [
      "What is the best free Wispr Flow alternative?",
      "**Handy** if you want plain offline dictation. **Hex** if you want cleanup steps and a vocabulary list. **OpenWhispr** if you want cleanup, translation and an assistant, locally or through a provider you connect.",
      "Handy on GitHub",
      "https://github.com/cjpais/Handy",
    ],
    [
      "Do the free apps work on phones?",
      "**No.** Hex, Handy and OpenWhispr are desktop apps for Mac, Windows and Linux. Wispr Flow also runs on iPhone and Android.",
      "Wispr Flow pricing",
      "https://wisprflow.ai/pricing",
    ],
  ],
  takeaway:
    "**Switch to Handy** if you want free, completely offline dictation and nothing else.\n\n**Switch to Hex** if you want local dictation with cleanup steps and names you teach it.\n\n**Switch to OpenWhispr** if you want cleanup, translation and an assistant, on local models or a provider you connect.\n\n**Who should stay with Wispr Flow?** Stay if the cloud is fine, you want phone apps, and polished formatting everywhere matters more than the monthly price. Switch its model-training choice off in Settings > Data and Privacy if you do not want your dictation used to improve its models.",
  method:
    "Versions checked on GitHub on December 26, 2026: Hex 3.9.1 (December 19, 2026), MIT, about 12,000 stars; Handy 0.10.3 (December 7, 2026), MIT, about 44,000 stars; OpenWhispr 1.12.8 (December 24, 2026), MIT, about 14,000 stars. Wispr Flow prices and plan limits come from its own pricing page, checked December 26, 2026: Free has a weekly dictation allowance, Pro is $15 a month or $12 a month billed yearly. Cloud transcription, model-training defaults and context handling come from Wispr's own data controls page and help center, checked December 26, 2026. Where the table doesn't say we tested something, the answer comes from the makers' own pages. On Linux, Hex 3.9.1 dictated our invented passages, spoken by a synthetic voice, through a virtual microphone into a blank document and an unsent message draft. Hex was tested from its official Linux .deb package on Ubuntu 24.04. Fillers were removed, the spoken correction was transcribed word for word rather than applied, and $1,240 was kept, a spoken new-paragraph instruction stayed as words, and the name Priya came out wrong in every try. The same passage came out word for word the same with the network cut, and Ctrl+Alt+V pasted the last dictation again. In separate Mac file tests with the same invented passages on December 26, 2026, Hex kept Priya correctly and the filler words stayed, the opposite result. The two tests used a different voice, operating system and input method, so the results are not directly comparable. Handy and OpenWhispr still follow maker documentation until their Linux runs finish. Separately, on a rented Mac on December 26, 2026, Hex 3.9.1's command-line tool transcribed a different made-up recording offline, keeping Tuesday at 10, Maya's Friday budget, the April 15 launch and the $500 total, with numbers and dates reformatted. Its download checks (maker checksum, signing and notarization) passed. That was not the same recording as our passages, and not a test of its window or live dictation. User quotes in the feedback sections are word-for-word from Hacker News comments and GitHub issues and discussions, linked there and checked December 26, 2026. We found no suitable negative Hex quote on those sources, so Hex has only a praise quote. Screenshot capture in Wispr Flow is not stated on the Wispr pages we could read, so we make no claim about it.",
};
