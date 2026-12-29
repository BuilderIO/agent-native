// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useState } from "react";
import { useLoaderData } from "react-router";

import {
  FurtherReading,
  TaskCustomization,
  TaskGuide,
  TaskHero,
  TaskStep,
} from "../components/store-site/task-guide";
import { audacitySystemAudioGuide } from "../components/store-site/task-pages";

export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: audacitySystemAudioGuide.title + " | Agent-Native" },
  { name: "description", content: audacitySystemAudioGuide.description },
];

const media = "/store-preview/guides/record-system-audio-audacity";

export default function Page() {
  const [repeatCue, setRepeatCue] = useState(true);
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="audacity" title={audacitySystemAudioGuide.title}>
        <p>
          Capture the sound of a product demo directly from your computer,
          without picking up your keyboard or the room around you.
        </p>
        <nav
          aria-label="Jump to platform steps"
          className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-base font-medium"
        >
          <a href="#mac">Mac</a>
          <a href="#windows">Windows</a>
        </nav>
      </TaskHero>

      <section
        id="mac"
        aria-labelledby="mac-heading"
        className="scroll-mt-24 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <h2
          id="mac-heading"
          className="mb-2 text-3xl font-semibold tracking-tight"
        >
          Mac: record system audio with BlackHole 2ch
        </h2>
        <p className="mb-6 max-w-[74ch] text-[var(--b-text-secondary)]">
          Audacity on Mac has no built-in loopback input. Install the free
          BlackHole 2ch virtual driver once, then route your Mac sound through a
          Multi-Output Device so you can hear and record at the same time.
        </p>

        <TaskStep
          title="1. Install BlackHole 2ch and create a Multi-Output Device"
          src={media + "/mac-multi-output-device.webp"}
          width={800}
          height={774}
          alt="macOS Audio MIDI Setup with Multi-Output Device selected as sound output, Primary Device set to Mac mini Speakers, and both BlackHole 2ch and Mac mini Speakers checked under Use"
          caption="Choose your built-in speakers from Primary Device and keep Sync (Drift Correction) checked on BlackHole 2ch."
        >
          <p>
            Quit Audacity first. Download and run the free{" "}
            <a
              href="https://existential.audio/blackhole/"
              target="_blank"
              rel="noopener noreferrer"
            >
              BlackHole 2ch installer
            </a>
            , then <strong>restart your Mac</strong> so macOS loads the driver.
          </p>
          <p>
            Open <strong>Audio MIDI Setup</strong> (in{" "}
            <code>/Applications/Utilities</code>), click <strong>+</strong> at
            the bottom left and choose{" "}
            <strong>Create Multi-Output Device</strong>.
          </p>
          <p>
            Check both your built-in speakers (or wired headphones) and{" "}
            <strong>BlackHole 2ch</strong>. Choose your built-in speakers from
            the <strong>Primary Device</strong> menu (avoid AirPods as Primary
            Device) and keep <strong>Drift Correction</strong> (or{" "}
            <strong>Sync</strong>) checked on <strong>BlackHole 2ch</strong>.
          </p>
          <p>
            Right-click <strong>Multi-Output Device</strong> in the left sidebar
            and choose <strong>Use This Device For Sound Output</strong>.
          </p>
        </TaskStep>

        <TaskStep
          title="2. Choose BlackHole 2ch and record in stereo"
          src={media + "/mac-audacity-blackhole-device.webp"}
          width={1280}
          height={800}
          alt="Audacity Audio setup menu expanded to Recording device with BlackHole 2ch selected"
          caption="If BlackHole 2ch does not appear, click Rescan audio devices at the bottom of Audio setup."
        >
          <p>
            Open{" "}
            <a
              href="https://www.audacityteam.org/download/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Audacity
            </a>{" "}
            and click <strong>Audio setup</strong>. Keep{" "}
            <strong>Playback device</strong> on your normal speakers or
            headphones, set <strong>Recording device</strong> to{" "}
            <strong>BlackHole 2ch</strong>, and set{" "}
            <strong>Recording channels</strong> to{" "}
            <strong>2 (Stereo) Recording channels</strong>.
          </p>
          <p>
            Click the <strong>Microphone</strong> icon in the toolbar and verify{" "}
            <strong>
              Turn on input monitoring (hear yourself while recording)
            </strong>{" "}
            is <strong>unchecked</strong> so playback does not feed back as
            echo.
          </p>
          <p>
            Click <strong>Record</strong> (<kbd>R</kbd>) and click{" "}
            <strong>Allow</strong> if macOS asks for microphone access. Audacity
            captures everything playing through that output (including other
            open apps and alert sounds), so pause other apps first. Play your
            demo or the <a href="#test-cue">stereo test cue below</a>, click
            back in Audacity and press <kbd>Space</kbd> to stop, then pause the
            browser player before pressing <kbd>Space</kbd> to listen back.
          </p>
        </TaskStep>

        <div className="my-6 rounded-xl border border-[var(--b-border-subtle)] bg-current/[0.03] p-5">
          <h3 className="m-0 text-lg font-semibold">
            3. Switch your Mac back when you finish
          </h3>
          <p className="mt-2 mb-0 max-w-[74ch]">
            Keyboard volume keys stay disabled while{" "}
            <strong>Multi-Output Device</strong> is active (adjust volume inside
            the app you are recording). When you finish, open{" "}
            <strong>System Settings → Sound → Output</strong> and switch back to
            your speakers or headphones, and set{" "}
            <strong>Audio setup → Recording device</strong> in Audacity back to
            your microphone. To uninstall BlackHole later, run the{" "}
            <a
              href="https://github.com/ExistentialAudio/BlackHole#uninstallation-instructions"
              target="_blank"
              rel="noopener noreferrer"
            >
              official BlackHole uninstaller
            </a>
            .
          </p>
        </div>
      </section>

      <section
        id="windows"
        aria-labelledby="windows-heading"
        className="scroll-mt-24 border-t border-[var(--b-border-subtle)] py-8"
      >
        <h2
          id="windows-heading"
          className="mb-2 text-3xl font-semibold tracking-tight"
        >
          Windows: record system audio with WASAPI loopback
        </h2>
        <p className="mb-6 max-w-[74ch] text-[var(--b-text-secondary)]">
          Windows captures system playback natively through Windows WASAPI with
          no extra driver, including over USB or wireless headphones.
        </p>

        <div className="grid max-w-[78ch] gap-5">
          <div className="grid gap-2">
            <h3 className="m-0 text-xl font-semibold">
              1. Pick Windows WASAPI and your (loopback) device
            </h3>
            <p className="m-0">
              In Audacity, click <strong>Audio setup → Host</strong> and choose{" "}
              <strong>Windows WASAPI</strong>. Under{" "}
              <strong>Recording device</strong>, select the speakers or
              headphones you are listening through with{" "}
              <strong>(loopback)</strong> after the name (for example{" "}
              <code>Speakers (loopback)</code>), and set{" "}
              <strong>Recording channels</strong> to{" "}
              <strong>2 (Stereo) Recording channels</strong>.
            </p>
          </div>

          <div className="grid gap-2">
            <h3 className="m-0 text-xl font-semibold">
              2. Confirm input monitoring is off
            </h3>
            <p className="m-0">
              Click the <strong>Microphone</strong> icon in the toolbar and make
              sure{" "}
              <strong>
                Turn on input monitoring (hear yourself while recording)
              </strong>{" "}
              is unchecked. In Audacity 3, uncheck{" "}
              <strong>
                Transport → Transport Options → Enable audible input monitoring
              </strong>
              .
            </p>
          </div>

          <div className="grid gap-2">
            <h3 className="m-0 text-xl font-semibold">
              3. Start playback first, then press Record
            </h3>
            <p className="m-0">
              Windows WASAPI loopback pauses until sound is playing and captures
              everything playing through that output (including other open apps
              and alerts). Pause other apps first, start your demo or the{" "}
              <a href="#test-cue">stereo test cue below</a> (with{" "}
              <strong>Repeat</strong> enabled), switch to Audacity and click{" "}
              <strong>Record</strong> (<kbd>R</kbd>), then click back in
              Audacity and press <kbd>Space</kbd> to stop. Pause the browser
              player before pressing <kbd>Space</kbd> in Audacity to listen
              back.
            </p>
          </div>
        </div>
      </section>

      <section
        id="test-cue"
        aria-labelledby="test-cue-heading"
        className="scroll-mt-24"
      >
        <TaskStep
          title="Check stereo capture with a short test cue"
          src={media + "/mac-audacity-stereo-playback.webp"}
          width={1280}
          height={800}
          alt="Audacity playing back the recorded stereo test cue with two beeps on the top left channel, two beeps on the bottom right channel, and a sustained tone on both channels"
          caption="A stereo recording shows two left-channel beeps in the top lane, two right-channel beeps in the bottom lane, then one steady tone across both lanes."
        >
          <p>
            Play this short nonmusical cue before recording a demo to confirm
            left and right channels reach Audacity cleanly. It loops while
            playing and never autoplays.
          </p>
          <div className="grid gap-2 rounded-xl border border-[var(--b-border-subtle)] bg-current/[0.03] p-4">
            <audio
              controls
              loop={repeatCue}
              preload="metadata"
              className="w-full"
              src={media + "/loopback-test-cue.mp3"}
            />
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--b-text-secondary)]">
              <span>Stereo test cue · nonmusical calibration tones</span>
              <div className="flex items-center gap-4">
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[var(--b-text-primary)]">
                  <input
                    type="checkbox"
                    checked={repeatCue}
                    onChange={(event) => setRepeatCue(event.target.checked)}
                  />
                  Repeat
                </label>
                <a
                  href={media + "/loopback-test-cue.mp3"}
                  download="audacity-loopback-test-cue.mp3"
                  className="underline"
                >
                  Download MP3
                </a>
              </div>
            </div>
          </div>
          <ul className="list-disc space-y-1.5 ps-5 text-sm">
            <li>
              <strong>Top lane first (Left):</strong> two short beeps in the top
              lane only.
            </li>
            <li>
              <strong>Bottom lane next (Right):</strong> two short beeps in the
              bottom lane only.
            </li>
            <li>
              <strong>Both lanes last (Center):</strong> one steady tone filling
              both lanes equally, peaking safely below 0 dB.
            </li>
          </ul>
          <p className="text-sm text-[var(--b-text-secondary)]">
            If both lanes look identical during the beeps, switch{" "}
            <strong>Audio setup → Recording channels</strong> to{" "}
            <strong>2 (Stereo)</strong>.
          </p>
        </TaskStep>
      </section>

      <section
        id="save-export"
        aria-labelledby="save-export-heading"
        className="scroll-mt-24 border-t border-[var(--b-border-subtle)] py-8"
      >
        <h2
          id="save-export-heading"
          className="mb-4 text-2xl font-semibold tracking-tight"
        >
          Save, export and recording limits
        </h2>
        <div className="grid max-w-[78ch] gap-5 md:grid-cols-3 md:gap-8">
          <div className="space-y-1.5">
            <h3 className="m-0 text-lg font-semibold">Save project</h3>
            <p className="m-0 text-sm">
              Choose <strong>File → Save project</strong> (<kbd>Command+S</kbd>{" "}
              / <kbd>Ctrl+S</kbd>) and pick <strong>Save to computer</strong> to
              keep an editable <code>.aup4</code> file.
            </p>
          </div>
          <div className="space-y-1.5">
            <h3 className="m-0 text-lg font-semibold">Export WAV or MP3</h3>
            <p className="m-0 text-sm">
              Choose <strong>File → Export audio</strong> (
              <kbd>Command+Shift+E</kbd> / <kbd>Ctrl+Shift+E</kbd>), keep{" "}
              <strong>Export full project audio</strong> (or selected audio),
              pick <strong>WAV</strong> or <strong>MP3</strong> (128 kbps
              speech, 256 kbps music), and keep <strong>Stereo</strong>.
            </p>
          </div>
          <div className="space-y-1.5">
            <h3 className="m-0 text-lg font-semibold">Recording limits</h3>
            <p className="m-0 text-sm">
              System audio captures everything playing through that output,
              including other apps and notification pings, not your own
              microphone (for a call or voiceover, record your mic separately).
              Mute other apps and turn on Focus or Do Not Disturb before
              recording.
            </p>
          </div>
        </div>
      </section>

      <section
        id="troubleshooting"
        aria-labelledby="troubleshooting-heading"
        className="scroll-mt-24 border-t border-[var(--b-border-subtle)] py-8"
      >
        <h2
          id="troubleshooting-heading"
          className="mb-6 text-2xl font-semibold"
        >
          Troubleshooting silence and echo
        </h2>
        <div className="grid items-start gap-6 md:grid-cols-2 md:gap-x-14">
          <div className="min-w-0 space-y-4">
            <p>
              <strong>Flat line (silence) on Mac?</strong> Check that macOS
              output is <strong>Multi-Output Device</strong> with{" "}
              <strong>BlackHole 2ch</strong> checked, Audacity is allowed under{" "}
              <strong>
                System Settings → Privacy &amp; Security → Microphone
              </strong>
              , and <strong>Audio setup → Recording device</strong> is{" "}
              <strong>BlackHole 2ch</strong>.
            </p>
            <p>
              <strong>Mac volume keys stopped working?</strong> That is expected
              while Multi-Output Device is active. Change volume inside your
              source app while recording, then switch back in{" "}
              <strong>System Settings → Sound → Output</strong>.
            </p>
          </div>
          <div className="min-w-0 space-y-4">
            <p>
              <strong>Nothing records or cursor stalls on Windows?</strong>{" "}
              Start playback before pressing Record so WASAPI sees an active
              stream, and confirm the <code>(loopback)</code> device matches the
              speakers or headphones playing sound. On Bluetooth headsets,
              switch off hands-free telephony mode or use wired speakers.
            </p>
            <p>
              <strong>Loud echo or screeching feedback?</strong> Uncheck{" "}
              <strong>Turn on input monitoring</strong> (or{" "}
              <strong>Enable audible input monitoring</strong> in Audacity 3)
              right away.
            </p>
          </div>
        </div>
      </section>

      <TaskCustomization
        title="Customize Audacity"
        src="/store-preview/mods/audacity-detect-plosives"
        poster="/store-preview/mods/audacity-detect-plosives-result.webp?v=103c28e905"
        width={1280}
        height={800}
        caption="Detect plosives labels low-frequency P and B thumps in Audacity so you can clean up spoken demos or calls."
        app="Audacity"
        id="audacity"
        mods={["audacity-detect-plosives", "audacity-tame-sibilance"]}
        prompt="Add a Nyquist analyzer that flags clips peaking above -1 dB or dropping to silence for more than two seconds."
      />

      <FurtherReading
        links={[
          [
            "Audacity manual: Recording desktop audio",
            "https://www.audacityteam.org/manual/recording-desktop-audio",
          ],
          [
            "BlackHole audio loopback driver on GitHub",
            "https://github.com/ExistentialAudio/BlackHole",
          ],
          ["Audacity review", "/apps/reviews/audacity/"],
        ]}
      />
    </TaskGuide>
  );
}
