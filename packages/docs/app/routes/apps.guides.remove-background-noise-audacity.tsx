// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import { AudacityNoisePlayer } from "../components/store-site/audacity-noise-player";
import { useStorePath } from "../components/store-site/store-site-flag";
import {
  FurtherReading,
  TaskCustomization,
  TaskGuide,
  TaskHero,
  TaskStep,
} from "../components/store-site/task-guide";
import { audacityNoiseGuide } from "../components/store-site/task-pages";

export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: audacityNoiseGuide.title + " | Agent-Native" },
  { name: "description", content: audacityNoiseGuide.description },
];

const media = "/store-preview/guides/remove-background-noise-audacity";

export default function Page() {
  const path = useStorePath();
  if (!useLoaderData()) return <h1>404</h1>;

  return (
    <TaskGuide>
      <TaskHero app="audacity" title={audacityNoiseGuide.title}>
        <p>
          Quiet steady fan noise, room hiss or constant hum in Audacity 4
          without making your voice sound hollow. Sample a quiet moment first,
          apply Noise Reduction to the track, and check{" "}
          <strong>Noise only</strong> before keeping the edit.
        </p>
      </TaskHero>

      <AudacityNoisePlayer />

      <TaskStep
        title="1. Sample pure background noise"
        src={`${media}/audacity-noise-profile-selection.webp`}
        width={1280}
        height={800}
        alt="Audacity 4 waveform with a 1.5-second stretch of steady room noise highlighted before the human voice begins"
        caption="Select only room tone. Even one breath or syllable in the profile teaches Audacity to cut into your voice."
      >
        <p>
          Drag across <strong>0.5 to 2 seconds</strong> containing only
          background noise, before speech starts or in a clean pause between
          sentences.
        </p>
        <p>
          Choose{" "}
          <strong>Effect → Noise removal and repair → Noise reduction</strong>{" "}
          and click <strong>Get noise profile</strong>. The dialog closes as
          soon as Audacity learns the noise, unlocking <strong>Preview</strong>{" "}
          and <strong>Apply</strong>.
        </p>
      </TaskStep>

      <TaskStep
        title="2. Apply Noise Reduction and check Noise only"
        src={`${media}/audacity-noise-reduction-dialog.webp`}
        width={560}
        height={557}
        alt="Audacity 4 Noise reduction window set to 15 dB noise reduction, Sensitivity 6, Frequency smoothing 0 bands, and Audio with noise removed selected"
        caption="Audacity 4 opens at 6 dB, Sensitivity 6 and 6 smoothing bands. Preview Noise only before clicking Apply."
      >
        <p>
          Select the whole track (<kbd>Command+A</kbd> on Mac, <kbd>Ctrl+A</kbd>{" "}
          on Windows and Linux) and reopen <strong>Noise reduction</strong>.
          Start around <strong>12 to 15 dB</strong> Noise reduction and{" "}
          <strong>Sensitivity 6</strong>.
        </p>
        <p>
          Switch <strong>Output</strong> to <strong>Noise only</strong> and
          click <strong>Preview</strong>. You should hear steady hiss, not
          recognizable words. If speech leaks through, lower{" "}
          <strong>Noise reduction</strong> first, then{" "}
          <strong>Sensitivity</strong>, and audition{" "}
          <strong>Frequency smoothing</strong> both ways (Audacity’s default{" "}
          <strong>6 bands</strong> vs. <strong>0 to 3 bands</strong>). Switch
          back to <strong>Audio with noise removed</strong> and click{" "}
          <strong>Apply</strong>.
        </p>
      </TaskStep>

      <TaskStep
        title="3. Check the result without overprocessing"
        src={`${media}/audacity-before-after-waveform.webp`}
        width={1280}
        height={800}
        alt="Two equal-height tracks in Audacity 4 comparing the raw recording on top with a thick noise band against the cleaned track below with a thin noise floor and matching speech peaks"
        caption="Before (top) and after (bottom) at the same scale: the room-tone floor thins while speech peaks hold their height."
      >
        <p>
          Quiet gaps should thin out while speech peaks stay near their original
          height. Leaving a hint of natural room tone sounds better than chasing
          dead silence. If the voice sounds hollow, undo (<kbd>Command+Z</kbd>{" "}
          or <kbd>Ctrl+Z</kbd>) and try a lighter pass.
        </p>
        <table className="w-full text-left text-sm [&_tr]:border-b [&_tr]:border-[var(--b-border-subtle)] [&_th]:py-2.5 [&_td]:py-2.5 [&_td]:ps-2">
          <thead>
            <tr>
              <th>Goal</th>
              <th className="ps-2">Starting point</th>
              <th className="ps-2">What you hear</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" className="font-medium">
                Light hiss
              </th>
              <td>6 to 12 dB · Sens 6</td>
              <td>Softens faint room noise while keeping natural air.</td>
            </tr>
            <tr>
              <th scope="row" className="font-medium">
                Steady fan or hiss
              </th>
              <td>12 to 15 dB · Sens 6</td>
              <td>
                Drops hiss in pauses while speech stays clear and Noise only
                stays free of words.
              </td>
            </tr>
            <tr>
              <th scope="row" className="font-medium">
                Too strong
              </th>
              <td>24+ dB · Sens 12+</td>
              <td>
                Thins the voice, adds a hollow edge, and pulls clear speech into
                Noise only.
              </td>
            </tr>
          </tbody>
        </table>
      </TaskStep>

      <section
        aria-labelledby="other-fixes-heading"
        className="border-t border-[var(--b-border-subtle)] py-8"
      >
        <div className="max-w-[74ch] space-y-2">
          <h2
            id="other-fixes-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            When to use a different tool
          </h2>
          <p>
            Noise Reduction only targets steady background hiss. For pops, harsh
            S sounds, hum or one-off noises, use a targeted fix instead:
          </p>
        </div>

        <table className="mt-5 w-full text-left text-sm sm:text-base [&_tr]:border-b [&_tr]:border-[var(--b-border-subtle)] [&_th]:py-3 [&_td]:py-3 [&_td]:ps-3">
          <thead>
            <tr>
              <th>Sound</th>
              <th className="ps-3">Use instead in Audacity 4</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" className="font-medium">
                P and B pops (plosives)
              </th>
              <td>
                Mark each burst with{" "}
                <a
                  className="underline underline-offset-4"
                  href={path("/apps/mods/audacity-detect-plosives/")}
                >
                  Detect plosives
                </a>{" "}
                (<strong>Analyze → Nyquist</strong>), then apply a high-pass
                filter only to the labeled pops.
              </td>
            </tr>
            <tr>
              <th scope="row" className="font-medium">
                Harsh S sounds (sibilance)
              </th>
              <td>
                Use a de-esser such as{" "}
                <a
                  className="underline underline-offset-4"
                  href={path("/apps/mods/audacity-tame-sibilance/")}
                >
                  Tame sibilance
                </a>{" "}
                (<strong>Effect → Nyquist</strong>) so only sharp S spikes are
                turned down.
              </td>
            </tr>
            <tr>
              <th scope="row" className="font-medium">
                Tonal electrical hum (50/60 Hz)
              </th>
              <td>
                Use <strong>Effect → EQ and filters → Notch filter</strong> on
                the hum and its upper harmonics, or Noise Reduction if the hum
                is steady throughout.
              </td>
            </tr>
            <tr>
              <th scope="row" className="font-medium">
                Low rumble or wind
              </th>
              <td>
                Run <strong>Effect → EQ and filters → High-pass filter</strong>{" "}
                set just below the lowest notes of the voice before Noise
                Reduction.
              </td>
            </tr>
            <tr>
              <th scope="row" className="font-medium">
                One-off clicks or beeps
              </th>
              <td>
                Use{" "}
                <strong>
                  Effect → Noise removal and repair → Click removal
                </strong>
                , silence gaps between words, or box a stray tone with{" "}
                <strong>Effect → Spectral tools → Delete selection</strong>.
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <TaskCustomization
        title="Customize Audacity"
        src="/store-preview/mods/audacity-detect-plosives"
        poster="/store-preview/mods/audacity-detect-plosives-result.webp?v=103c28e905"
        width={1280}
        height={800}
        caption="Detect plosives labels low-frequency P and B thumps in Audacity so you can repair each one without touching the rest of the track."
        app="Audacity"
        id="audacity"
        mods={["audacity-detect-plosives", "audacity-tame-sibilance"]}
        prompt="Add a Nyquist analyzer that labels any silent pause louder than -40 dBFS so I can inspect leftover room hiss."
      />

      <section className="border-t border-[var(--b-border-subtle)] py-8">
        <h2 className="mb-6 text-2xl font-semibold">Troubleshooting</h2>
        <div className="grid items-start gap-6 md:grid-cols-2 md:gap-x-14">
          <div className="min-w-0 space-y-3">
            <p>
              <strong>Preview and Apply are greyed out?</strong> Select at least
              half a second of isolated room noise and click{" "}
              <strong>Get noise profile</strong> first.
            </p>
            <p>
              <strong>No quiet start to sample?</strong> Zoom into a short pause
              between sentences without breaths. Next time, stay quiet for two
              seconds before speaking.
            </p>
          </div>
          <div className="min-w-0 space-y-3">
            <p>
              <strong>Voice sounds hollow?</strong> Undo (<kbd>Command+Z</kbd>{" "}
              or <kbd>Ctrl+Z</kbd>), lower <strong>Noise reduction</strong>{" "}
              first, then <strong>Sensitivity</strong>, and compare{" "}
              <strong>Frequency smoothing</strong> settings with{" "}
              <strong>Noise only</strong>.
            </p>
            <p>
              <strong>Using Audacity 3?</strong> The steps are the same, but
              Audacity 3 labels the Output options <strong>Reduce</strong> and{" "}
              <strong>Residue</strong> and confirms with <strong>OK</strong>.
            </p>
          </div>
        </div>
      </section>

      <FurtherReading
        links={[
          [
            "Audacity 4 Noise Reduction manual",
            "https://www.audacityteam.org/manual/effects/noise-removal-and-repair/noise-reduction/",
          ],
          [
            "Audacity 4 Notch Filter manual",
            "https://www.audacityteam.org/manual/effects/eq-and-filters/notch-filter/",
          ],
          ["Audacity review", "/apps/reviews/audacity/"],
        ]}
      />
    </TaskGuide>
  );
}
