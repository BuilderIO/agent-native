import { dictationTrial } from "../dictation-performance";
import type { GuideData } from "./types";

// i18n-copy-ignore: i18n-raw-literal-disable-file for English source translated by the guide loader.
export const wisprFlow: GuideData = {
  slug: "wispr-flow",
  trial: dictationTrial,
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
        note: "Wispr Flow lists dictation in any app. Hex, Handy and OpenWhispr all paste straight at your cursor in documents and drafts.",
        tested: [1, 2, 3],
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
        note: "Wispr Flow always transcribes in the cloud. Hex, Handy and OpenWhispr all transcribe locally offline once you download a speech model (OpenWhispr also offers optional cloud mode).",
        tested: [1, 2, 3],
      },
      {
        id: "cleanup",
        name: "Removes filler words and fixes punctuation",
        values: ["partial", "partial", "partial", "partial"],
        sources: [
          "https://wisprflow.ai/data-controls",
          "https://github.com/anomalyco/hex/blob/v3.9.1/src/app_settings/labs.rs#L773",
          "https://github.com/cjpais/Handy",
          "https://github.com/OpenWhispr/openwhispr",
        ],
        note: 'Wispr Flow formats using the app and textbox around your words. Hex strips "um" and "you know" and formats dollar amounts during Linux dictation, though "new paragraph" stays literal unless you enable Spoken formatting in Labs (and Mac file transcription left fillers in). Handy strips "um" but keeps "you know", with uneven punctuation on Linux. OpenWhispr leaves fillers in until you turn cleanup on.',
        tested: [1, 2, 3],
      },
      {
        id: "vocabulary",
        name: "Learns your names",
        values: ["verified", "partial", "partial", "partial"],
        sources: [
          "https://wisprflow.ai/data-controls",
          "https://github.com/anomalyco/hex/blob/v3.9.1/src/app_settings/labs.rs#L836",
          "https://github.com/cjpais/Handy",
          "https://github.com/OpenWhispr/openwhispr",
        ],
        note: "Wispr Flow can add words you correct to its dictionary automatically. Handy handled names accurately on Mac without custom entries, though custom words didn’t reliably fix unfamiliar names on Linux in Hex or Handy, and Hex’s vocabulary didn’t fix misspelled names on Mac either. OpenWhispr’s default Ribbon 1 model can’t use its dictionary for dictation.",
        tested: [0, 1, 2, 3],
      },
      {
        id: "translate",
        name: "Dictate in one language, paste in another",
        values: ["partial", "missing", "partial", "verified"],
        sources: [
          "https://docs.wisprflow.ai/articles/4816967992-how-to-use-command-mode",
          "https://github.com/anomalyco/hex/blob/26e54a836bad1398b825bccd436b67eb573004b5/src/labs/feature.rs#L319",
          "https://github.com/cjpais/Handy/blob/bd77b22ee33231114da09aff91b37810b9d0e955/src-tauri/src/managers/transcription.rs#L1811",
          "https://github.com/OpenWhispr/openwhispr",
        ],
        note: "OpenWhispr has a translation shortcut. With Wispr Flow Pro, select the text after dictating and ask Command Mode to translate it. Handy translates only into English with a compatible model. Hex reserves translation for development builds on Mac.",
      },
      {
        id: "repaste",
        name: "Pastes your last dictation again",
        values: ["verified", "verified", "partial", "partial"],
        sources: [
          "https://docs.wisprflow.ai/articles/7971211038-fix-text-not-pasting-after-dictation",
          "https://github.com/anomalyco/hex",
          "https://github.com/cjpais/Handy/blob/bd77b22ee33231114da09aff91b37810b9d0e955/src-tauri/src/tray.rs#L852",
          "https://github.com/OpenWhispr/openwhispr/blob/58b4c8a60e56e3e1340295bcd886e287a84ec62c/src/components/HistoryView.tsx#L265",
        ],
        note: "Wispr Flow lists a Paste last transcript shortcut on Mac and Windows, and Hex uses Ctrl+Alt+V on Linux. Handy and OpenWhispr have no equivalent shortcut. Copy from history and paste manually.",
        tested: [1, 2, 3],
      },
      {
        id: "phones",
        name: "Runs on iPhone or Android",
        values: ["verified", "missing", "missing", "verified"],
        sources: [
          "https://wisprflow.ai/pricing",
          "https://github.com/anomalyco/hex",
          "https://github.com/cjpais/Handy",
          "https://openwhispr.com/use-cases/iphone",
        ],
        note: "Wispr Flow runs on iPhone and Android. OpenWhispr offers an iPhone and iPad app. Hex and Handy run on Mac, Windows and Linux.",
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
        note: "Hex, Handy and OpenWhispr are MIT-licensed on GitHub. Wispr Flow is a hosted product.",
      },
    ],
  },
  gridIntro:
    "**All three free apps dictate on your own computer; Wispr Flow dictates in its cloud.** On an iPhone, try OpenWhispr for offline dictation without a weekly allowance.",
  feedback: [
    {
      name: "Wispr Flow",
      love: "**Dictation in any app, formatted for where you are.** Wispr Flow uses the app name and surrounding textbox to shape its output.",
      miss: "**Cloud-only, with training on by default.** Transcription always happens in the cloud, and model improvement is on for Free and Pro until you switch it off.",
      takeaway:
        "Choose Wispr Flow if you mainly want polished dictation everywhere, phone included, and you accept the cloud and the monthly price.",
      quotes: [],
    },
    {
      name: "Hex",
      love: "**Hex pastes at the cursor and strips filler words** while working offline once its model is downloaded.",
      miss: "**Check names before sending.** Unfamiliar names can still come out wrong even after adding them to the vocabulary.",
      takeaway:
        "Choose Hex if you want local dictation with cleanup steps you control. Double-check names, and note there is no phone app.",
      quotes: [],
    },
    {
      name: "Handy",
      love: "**Handy offers simple, completely offline dictation** that handled names cleanly on Mac without a custom word list.",
      miss: '**Punctuation can vary on Linux**, final periods can drop, and "you know" stays in.',
      takeaway:
        "Choose Handy if you want free, completely offline dictation and don’t need cleanup steps. Proof punctuation and unfamiliar names on Linux.",
      quotes: [],
    },
    {
      name: "OpenWhispr",
      love: "**OpenWhispr dictates offline with live text as you speak**, with optional cloud models and an iPhone app.",
      miss: "**Cleanup is off by default, and Ribbon 1 ignores your dictionary.** Check names and fillers, and watch for truncated SRT subtitle exports.",
      takeaway:
        "Choose OpenWhispr if you want cleanup, translation and an assistant, locally or with your own provider key. Turn cleanup on and switch off Ribbon 1 if custom names matter.",
      quotes: [],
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
      "**OpenWhispr offers free on-device dictation on iPhone and iPad.** Hex and Handy are desktop apps. Our results cover the desktop versions.",
      "OpenWhispr for iPhone and iPad",
      "https://openwhispr.com/use-cases/iphone",
    ],
  ],
  takeaway:
    "**Switch to Handy** if you want free, completely offline dictation and nothing else.\n\n**Switch to Hex** if you want local dictation with cleanup steps you control and filler words removed.\n\n**Switch to OpenWhispr** if you want cleanup, translation and an assistant, on local models or a provider you connect.\n\n**Who should stay with Wispr Flow?** Stay if you dictate across your phone and computer and polished formatting is worth the monthly price. For offline dictation on an iPhone, try OpenWhispr first. Switch its model-training choice off in Settings > Data and Privacy if you do not want your dictation used to improve its models.",
  method:
    "On December 28 we played three LibriSpeech readings through a virtual microphone on a Mac. Handy 0.10.3 and Hex 3.9.1 used the same Parakeet Unified English 0.6B Q8_0 model. Across 528 words, Handy made 6 errors and Hex made 11. With Whisper Base, Handy made 37. We counted substitutions, insertions and deletions. These readings don’t tell us how well the apps handle conversation. Wispr Flow, which needs the internet, ran the same readings on a different Mac. It made 14 errors before we added the names to its dictionary and 15 after. We don’t compare its waiting times with Handy’s or Hex’s. We didn’t run OpenWhispr on them. With internet access blocked, we tested the files directly and got 7 errors in Handy and 11 in Hex. We couldn’t verify live dictation offline on this Mac. In the name check, Handy and Wispr Flow got all eight right both before and after custom entries, while Hex got five of eight both times and wrote Rudolfo for Rodolfo three times despite a phonetic hint. On our Mac, Hex automatically downloaded about 733 MB of speech model files on first launch. In OpenWhispr 1.12.8 with Ribbon, importing a 10.7-second clip exported a single SRT caption covering only the first three seconds.\n\nVersions checked on GitHub on December 26, 2026: Hex 3.9.1 (December 19, 2026), MIT, about 12,000 stars; Handy 0.10.3 (December 7, 2026), MIT, about 44,000 stars; OpenWhispr 1.12.8 (December 24, 2026), MIT, about 14,000 stars. Wispr Flow prices and plan limits come from its own pricing page, checked December 26, 2026: Free has a weekly dictation allowance, Pro is $15 a month or $12 a month billed yearly. Cloud transcription, model-training defaults and context handling come from Wispr's own data controls page and help center, checked December 26, 2026. Where the table doesn't say we tested something, the answer comes from the makers' own pages. On Linux, Hex 3.9.1 dictated our invented passages, spoken by a synthetic voice, through a virtual microphone into a blank document and an unsent message draft. Hex was tested from its official Linux .deb package on Ubuntu 24.04. Fillers were removed, the spoken correction was transcribed word for word rather than applied, and $1,240 was kept, a spoken new-paragraph instruction stayed as words, and the name Priya came out wrong in every try. The same passage came out word for word the same with the network cut, and Ctrl+Alt+V pasted the last dictation again. In separate Mac file tests with the same invented passages on December 26, 2026, Hex kept Priya correctly and the filler words stayed, the opposite result. The two tests used a different voice, operating system and input method, so the results are not directly comparable. On Linux, Handy 0.10.3 (its official .deb package, started as shipped with no sandbox switch) dictated the same passages through a virtual microphone. It removed \"um\" but kept \"you know\", its punctuation varied between tries of the same recording and final full stops were missing, the name Priya came out wrong every try even after adding Priya Nair to its custom words, and a spoken new-paragraph instruction stayed as words. With the network cut it came out like its online try. We found no shortcut in Handy to paste the last dictation again. OpenWhispr 1.12.8 on Linux (its official .deb package; we passed no sandbox switch, and the app starts one window with the sandbox off itself) dictated the same passages on its on-device route with no account and its cleanup off, as shipped. Fillers stayed, the name Priya came out wrong every try, one sentence split in the wrong place, and the space before the dollar amount was missing. Its dictionary could not guide the default Ribbon 1 model, which its makers state on the dictionary page. With the network cut it came out word for word the same. We found no shortcut to paste the last dictation again on OpenWhispr's Shortcuts page. Its cloud route needs an account and was not tested. Separately, on a rented Mac on December 26, 2026, Hex 3.9.1's command-line tool transcribed a different made-up recording offline, keeping Tuesday at 10, Maya's Friday budget, the April 15 launch and the $500 total, with numbers and dates reformatted. Its download checks (maker checksum, signing and notarization) passed. That was not the same recording as our passages, and not a test of its window or live dictation. User quotes sit in each app's review on the alternatives page. They come from Hacker News comments and GitHub issues written by people describing their own use or tests, checked December 26, 2026. We found no suitable negative Hex comment and no firsthand praise comment for OpenWhispr on those sources. These individual experiences do not show how common a problem or benefit is. Screenshot capture in Wispr Flow is not stated on the Wispr pages we could read, so we make no claim about it.",
};
