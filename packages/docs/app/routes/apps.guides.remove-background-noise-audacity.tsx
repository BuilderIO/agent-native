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
          Remove steady fan noise, room hiss or constant hum from a voice
          recording in Audacity 4 without making speech sound hollow or
          metallic. You sample a quiet stretch of background noise first, then
          apply Noise Reduction to the full track and check the{" "}
          <strong>Noise only</strong> preview before committing.
        </p>
      </TaskHero>

      <AudacityNoisePlayer />

      <TaskStep
        title="1. Select noise-only audio and get a noise profile"
        src={`${media}/audacity-noise-profile-selection.webp`}
        width={1280}
        height={800}
        alt="Audacity 4 waveform with a 1.5-second stretch of steady room noise highlighted before the human voice begins"
        caption="Highlight at least half a second of pure room tone before speech starts. Even one breath or syllable in the profile teaches Audacity to cut into your voice."
      >
        <p>
          Zoom into the beginning of the recording (or a clean pause between
          sentences) and drag across <strong>0.5 to 2 seconds</strong> that
          contain only background noise.
        </p>
        <p>
          Choose{" "}
          <strong>Effect → Noise removal and repair → Noise reduction</strong>{" "}
          and click <strong>Get noise profile</strong>. The window closes as
          soon as Audacity learns the noise spectrum.
        </p>
        <p>
          <strong>Preview</strong> and <strong>Apply</strong> stay disabled
          until you complete this step, and Audacity will not fall back to the
          whole project if nothing is selected.
        </p>
      </TaskStep>

      <TaskStep
        title="2. Apply Noise Reduction and check with Noise only"
        src={`${media}/audacity-noise-reduction-dialog.webp`}
        width={560}
        height={557}
        alt="Audacity 4 Noise reduction window set to 15 dB noise reduction, Sensitivity 6, Frequency smoothing 0 bands, and Audio with noise removed selected"
        caption="Audacity 4 defaults to 6 dB, Sensitivity 6 and 6 smoothing bands. On this steady-hiss recording, 15 dB / Sensitivity 6 / 0 bands kept the voice clear; audition both 6 bands and lower smoothing on your own track."
      >
        <p>
          Select the entire track (<kbd>Command+A</kbd> on Mac or{" "}
          <kbd>Ctrl+A</kbd> on Windows and Linux) and reopen{" "}
          <strong>Effect → Noise removal and repair → Noise reduction</strong>.
        </p>
        <p>
          Start with <strong>Noise reduction</strong> at{" "}
          <strong>12 to 15 dB</strong> and <strong>Sensitivity</strong> at{" "}
          <strong>6</strong>. Audacity 4 opens with{" "}
          <strong>Frequency smoothing</strong> at <strong>6 bands</strong>,
          which can soften metallic chirps on uneven noise but may also dull
          vocal harmonics on steady broadband hiss. Audition both{" "}
          <strong>6 bands</strong> and lower settings (such as{" "}
          <strong>0 to 3 bands</strong>) to hear which preserves your voice
          best.
        </p>
        <p>
          Before committing, switch <strong>Output</strong> to{" "}
          <strong>Noise only</strong> and click <strong>Preview</strong>. You
          should hear steady hiss, not recognizable words. If speech leaks
          through, lower <strong>Noise reduction</strong> first, then lower{" "}
          <strong>Sensitivity</strong>, and audition{" "}
          <strong>Frequency smoothing</strong> both ways before switching back
          to <strong>Audio with noise removed</strong> and clicking{" "}
          <strong>Apply</strong>.
        </p>
      </TaskStep>

      <TaskStep
        title="3. Compare before and after without overprocessing"
        src={`${media}/audacity-before-after-waveform.webp`}
        width={1280}
        height={800}
        alt="Two equal-height tracks in Audacity 4 comparing the raw recording on top with a thick noise band against the cleaned 15 dB track below with a thin noise floor and matching speech peaks"
        caption="Same recording before (top) and after 15 dB / Sensitivity 6 / 0 bands (bottom) at matching vertical scale: the room-tone band thins sharply while spoken peaks hold their height."
      >
        <p>
          Check the quiet gaps at the start and between sentences: the steady
          band should thin out while spoken peaks stay near their original
          height. Leaving a faint hint of natural room tone almost always sounds
          better than chasing dead silence.
        </p>
        <p>
          If the voice sounds hollow, watery or robotic, press{" "}
          <kbd>Command+Z</kbd> (<kbd>Ctrl+Z</kbd>) to undo, reduce{" "}
          <strong>Noise reduction</strong> first, then{" "}
          <strong>Sensitivity</strong>, and compare{" "}
          <strong>Frequency smoothing</strong> settings with{" "}
          <strong>Preview</strong>.
        </p>
        <table className="w-full text-left text-sm [&_tr]:border-b [&_tr]:border-[var(--b-border-subtle)] [&_th]:py-2.5 [&_td]:py-2.5 [&_td]:ps-2">
          <thead>
            <tr>
              <th>Preset</th>
              <th className="ps-2">Reduction / Sens / Smooth</th>
              <th className="ps-2">What you hear</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" className="font-medium">
                Light hiss
              </th>
              <td>6 to 12 dB · 6 · audition 0 to 6</td>
              <td>
                Gently lowers faint room hiss while keeping natural air and full
                vocal tone.
              </td>
            </tr>
            <tr>
              <th scope="row" className="font-medium">
                Steady fan or room hiss
              </th>
              <td>12 to 15 dB · 6 · audition 0 to 6</td>
              <td>
                Drops steady hiss sharply in the pauses while speech stays clear
                and Noise only sounds like hiss rather than words.
              </td>
            </tr>
            <tr>
              <th scope="row" className="font-medium">
                Too aggressive
              </th>
              <td>24+ dB · 12+ · 6</td>
              <td>
                Pushes pauses even quieter, but thins the voice, adds a hollow
                underwater edge, and lets clear speech phrases leak into Noise
                only.
              </td>
            </tr>
          </tbody>
        </table>
      </TaskStep>

      <section
        aria-labelledby="other-fixes-heading"
        className="border-t border-[var(--b-border-subtle)] py-8"
      >
        <div className="max-w-[74ch] space-y-3">
          <h2
            id="other-fixes-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            What Noise Reduction will not fix: hiss vs. plosives, sibilance, and
            hum
          </h2>
          <p>
            Audacity’s Noise Reduction is built for{" "}
            <strong>steady, repeating background hiss</strong>. Using it on
            voice spikes or one-off sounds strips out parts of the words
            themselves. Match the symptom to the right tool instead:
          </p>
        </div>

        <table className="mt-5 w-full text-left text-sm sm:text-base [&_tr]:border-b [&_tr]:border-[var(--b-border-subtle)] [&_th]:py-3 [&_td]:py-3 [&_td]:ps-3">
          <thead>
            <tr>
              <th>Sound you hear</th>
              <th className="ps-3">Why Noise Reduction misses</th>
              <th className="ps-3">Use instead in Audacity 4</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" className="font-medium">
                P and B pops (plosives)
              </th>
              <td>
                Brief low-frequency blasts of air, not steady noise. Profiling
                one damages normal consonants.
              </td>
              <td>
                Flag each pop with{" "}
                <a
                  className="underline underline-offset-4"
                  href={path("/apps/mods/audacity-detect-plosives/")}
                >
                  Detect plosives
                </a>{" "}
                from Audacity’s <strong>Analyze → Nyquist</strong> menu, then
                apply a targeted high-pass filter only to the labeled bursts.
              </td>
            </tr>
            <tr>
              <th scope="row" className="font-medium">
                Harsh S and SH hiss (sibilance)
              </th>
              <td>
                Spikes inside the voice itself. Noise Reduction dulls every S
                and leaves speech lispy.
              </td>
              <td>
                Use a de-esser such as{" "}
                <a
                  className="underline underline-offset-4"
                  href={path("/apps/mods/audacity-tame-sibilance/")}
                >
                  Tame sibilance
                </a>{" "}
                from Audacity’s <strong>Effect → Nyquist</strong> menu, which
                lowers only the harsh upper band when it crosses a threshold.
              </td>
            </tr>
            <tr>
              <th scope="row" className="font-medium">
                Tonal electrical hum (50/60 Hz)
              </th>
              <td>
                Hum carries upper harmonics (100/120 Hz, 150/180 Hz) that a
                blanket high-pass filter misses or thins the voice trying to
                reach.
              </td>
              <td>
                Use <strong>Effect → EQ and filters → Notch filter</strong> on
                the hum fundamental and its loudest harmonics, or Noise
                Reduction if the hum stays steady throughout.
              </td>
            </tr>
            <tr>
              <th scope="row" className="font-medium">
                Low rumble or wind
              </th>
              <td>
                Sub-speech vibration fluctuates and can skew the noise profile.
              </td>
              <td>
                Use <strong>Effect → EQ and filters → High-pass filter</strong>{" "}
                set just below the lowest notes of the speaker’s voice before
                running Noise Reduction.
              </td>
            </tr>
            <tr>
              <th scope="row" className="font-medium">
                One-off clicks, coughs, or beeps
              </th>
              <td>
                Non-repeating sounds cannot be learned from a steady profile.
              </td>
              <td>
                Use{" "}
                <strong>
                  Effect → Noise removal and repair → Click removal
                </strong>
                , silence gaps between words, or box a stray tone in Spectrogram
                view with{" "}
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
              <strong>Preview and Apply are greyed out?</strong> Audacity
              disables Step 2 until it holds a noise profile. Select at least
              half a second of isolated room noise and click{" "}
              <strong>Get noise profile</strong> first.
            </p>
            <p>
              <strong>No clean silence at the start?</strong> Zoom into a short
              pause between sentences and select only the gap without breaths.
              Next time, stay silent for two seconds before speaking so you
              always have clean room tone to sample.
            </p>
          </div>
          <div className="min-w-0 space-y-3">
            <p>
              <strong>Voice sounds hollow or underwater?</strong> Undo (
              <kbd>Command+Z</kbd> or <kbd>Ctrl+Z</kbd>), lower{" "}
              <strong>Noise reduction</strong> first, then lower{" "}
              <strong>Sensitivity</strong>, and audition{" "}
              <strong>Frequency smoothing</strong> both ways (default 6 bands
              vs. lower values) while checking <strong>Noise only</strong> until
              words stop leaking through.
            </p>
            <p>
              <strong>Using Audacity 3?</strong> The two-pass workflow is the
              same, but Audacity 3 labels the Output options{" "}
              <strong>Reduce</strong> and <strong>Residue</strong> (instead of{" "}
              <strong>Audio with noise removed</strong> and{" "}
              <strong>Noise only</strong>) and uses <strong>OK</strong> instead
              of <strong>Apply</strong>.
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
