// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useState } from "react";
import { useLoaderData } from "react-router";

import { StoreActions } from "../components/store-site/store-open";
import {
  FurtherReading,
  TaskCode,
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
          Record what your computer plays (a browser tab, desktop app or the
          other side of a call) directly into a clean stereo track in Audacity
          without room noise or speaker feedback. System output captures only
          what plays through your speakers or headphones, not your own
          microphone: for a call or interview, record your mic separately.
          Download{" "}
          <a
            href="https://www.audacityteam.org/download/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Audacity from audacityteam.org
          </a>{" "}
          for recording on Mac or Windows.
        </p>
        <p>
          <strong>Mac</strong> needs a free virtual loopback driver (BlackHole
          2ch) plus a Multi-Output Device. <strong>Windows</strong> captures
          system playback natively through Windows WASAPI loopback with no extra
          software.
        </p>
        <nav
          aria-label="Jump to platform steps"
          className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-base font-medium"
        >
          <a href="#mac">Mac steps (BlackHole 2ch)</a>
          <a href="#windows">Windows steps (WASAPI loopback)</a>
          <a href="#test-cue">Stereo test cue</a>
          <a href="#save-export">Save and export</a>
          <a href="#troubleshooting">Troubleshooting silence</a>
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
          macOS has no built-in loopback input. BlackHole 2ch is a free,
          open-source virtual audio driver that works on both Apple silicon and
          Intel Macs (unlike older Soundflower builds, which do not support
          Apple silicon).
        </p>

        <TaskStep
          title="1. Install BlackHole 2ch and create a Multi-Output Device"
          src={media + "/mac-multi-output-device.webp"}
          width={800}
          height={774}
          alt="macOS Audio MIDI Setup with Multi-Output Device selected as sound output, Primary Device set to Mac mini Speakers, and both BlackHole 2ch and Mac mini Speakers checked under Use"
          caption="Choose your built-in speakers from Primary Device and keep Sync (Drift Correction) enabled on BlackHole 2ch."
        >
          <p>
            Quit Audacity and other audio apps first, then install{" "}
            <a
              href="https://existential.audio/blackhole/"
              target="_blank"
              rel="noopener noreferrer"
            >
              BlackHole 2ch
            </a>{" "}
            from its installer or with Homebrew.{" "}
            <strong>Restart your Mac afterward</strong> (both the installer and
            Homebrew require a restart before macOS loads BlackHole 2ch).
          </p>
          <TaskCode name="blackholeInstall" framed />
          <p>
            Open <strong>Audio MIDI Setup</strong> (in{" "}
            <code>/Applications/Utilities</code>), click <strong>+</strong> at
            the bottom left and choose{" "}
            <strong>Create Multi-Output Device</strong>.
          </p>
          <p>
            In the panel on the right, check both your built-in speakers (or
            wired headphones) and <strong>BlackHole 2ch</strong>. Open the{" "}
            <strong>Primary Device</strong> menu at the top and choose your
            built-in speakers (as pictured), and keep{" "}
            <strong>Drift Correction</strong> (or <strong>Sync</strong>) turned
            on for <strong>BlackHole 2ch</strong>. Avoid using AirPods as the
            Primary Device: their microphone runs at a lower sample rate and can
            break Multi-Output clocking.
          </p>
          <p>
            Right-click <strong>Multi-Output Device</strong> in the left sidebar
            (or click the gear button) and choose{" "}
            <strong>Use This Device For Sound Output</strong>. Now system audio
            plays to your speakers and into BlackHole 2ch at the same time.
          </p>
        </TaskStep>

        <TaskStep
          title="2. Choose BlackHole 2ch and stereo channels in Audacity"
          src={media + "/mac-audacity-blackhole-device.webp"}
          width={1280}
          height={800}
          alt="Audacity 4 Audio setup menu expanded to Recording device with BlackHole 2ch selected"
          caption="If BlackHole 2ch does not appear, click Rescan audio devices at the bottom of Audio setup."
        >
          <p>
            Open Audacity and click <strong>Audio setup</strong> in the top bar.
            Keep <strong>Playback device</strong> set to your normal speakers or
            headphones, and set <strong>Recording device</strong> to{" "}
            <strong>BlackHole 2ch</strong>.
          </p>
          <p>
            In the same <strong>Audio setup</strong> menu, open{" "}
            <strong>Recording channels</strong> and select{" "}
            <strong>2 (Stereo) Recording channels</strong>. Audacity 4 defaults
            to 1 (Mono) channel, which collapses left and right audio together.
          </p>
          <p>
            Click the <strong>Microphone</strong> icon in the toolbar and check
            that{" "}
            <strong>
              Turn on input monitoring (hear yourself while recording)
            </strong>{" "}
            is <strong>unchecked</strong>. Leaving input monitoring on feeds
            playback back into BlackHole and causes loud echo or screeching
            feedback.
          </p>
          <p>
            Click <strong>Record</strong> (<kbd>R</kbd>). When macOS asks
            whether Audacity may access your microphone, click{" "}
            <strong>Allow</strong>: macOS treats BlackHole 2ch as a microphone
            input. Play the <a href="#test-cue">stereo test cue below</a> (or
            your app audio) for at least one full cycle, click back in Audacity
            and press <kbd>Space</kbd> to stop, then pause the browser player
            before pressing <kbd>Space</kbd> in Audacity to listen back.
          </p>
        </TaskStep>

        <div className="my-6 rounded-xl border border-[var(--b-border-subtle)] bg-current/[0.03] p-5">
          <h3 className="m-0 text-lg font-semibold">
            3. Restore your normal Mac output and recording input when you
            finish
          </h3>
          <p className="mt-2 mb-3 max-w-[74ch]">
            While <strong>Multi-Output Device</strong> is active, macOS disables
            your keyboard volume keys (adjust volume inside the app you are
            recording, or with the per-device sliders in Audio MIDI Setup). When
            you finish recording, open{" "}
            <strong>System Settings → Sound → Output</strong> (or right-click
            your speakers in <strong>Audio MIDI Setup</strong>) and switch back
            to your normal speakers or headphones so volume keys work again.
            Also set <strong>Audio setup → Recording device</strong> in Audacity
            (and <strong>System Settings → Sound → Input</strong> if you changed
            it) back to your microphone so future voice recordings do not
            capture silence.
          </p>
          <p className="mb-2 text-sm text-[var(--b-text-secondary)]">
            Want to remove BlackHole completely afterward? Run the Homebrew
            uninstall command (or use the{" "}
            <a
              href="https://github.com/ExistentialAudio/BlackHole#uninstallation-instructions"
              target="_blank"
              rel="noopener noreferrer"
            >
              official BlackHole uninstaller
            </a>
            ):
          </p>
          <div className="max-w-md">
            <TaskCode name="blackholeUninstall" framed />
          </div>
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
          Windows includes digital loopback natively through Windows WASAPI. You
          do not need virtual cables or legacy Stereo Mix, and WASAPI works with
          USB and wireless headphones as well as built-in speakers.
        </p>

        <div className="grid max-w-[78ch] gap-5">
          <div className="grid gap-2">
            <h3 className="m-0 text-xl font-semibold">
              1. Switch Host to Windows WASAPI and pick the (loopback) device
            </h3>
            <p className="m-0">
              In Audacity, click <strong>Audio setup → Host</strong> and choose{" "}
              <strong>Windows WASAPI</strong>.
            </p>
            <p className="m-0">
              Open <strong>Audio setup → Recording device</strong> and select
              the exact playback device you are listening through, marked{" "}
              <strong>(loopback)</strong> after its name (for example,{" "}
              <code>Speakers (loopback)</code> or{" "}
              <code>Headphones (loopback)</code>). Under{" "}
              <strong>Recording channels</strong>, choose{" "}
              <strong>2 (Stereo) Recording channels</strong>.
            </p>
          </div>

          <div className="grid gap-2">
            <h3 className="m-0 text-xl font-semibold">
              2. Confirm input monitoring is off
            </h3>
            <p className="m-0">
              In Audacity 4, click the <strong>Microphone</strong> icon in the
              toolbar and confirm{" "}
              <strong>
                Turn on input monitoring (hear yourself while recording)
              </strong>{" "}
              is unchecked. In Audacity 3, open{" "}
              <strong>Transport → Transport Options</strong> and make sure{" "}
              <strong>Enable audible input monitoring</strong> (or Software
              playthrough) has no checkmark.
            </p>
          </div>

          <div className="grid gap-2">
            <h3 className="m-0 text-xl font-semibold">
              3. Start playback first, then press Record
            </h3>
            <p className="m-0">
              Windows WASAPI loopback pauses when no active audio stream is
              running. Start playing the{" "}
              <a href="#test-cue">stereo test cue below</a> first (with{" "}
              <strong>Repeat</strong> enabled so switching to Audacity does not
              miss the opening left-channel beeps, or replay the cue once
              recording starts), then switch to Audacity and click{" "}
              <strong>Record</strong> (<kbd>R</kbd>). Let at least one full
              cycle record, click back in Audacity and press <kbd>Space</kbd> to
              stop, then pause the browser player before pressing{" "}
              <kbd>Space</kbd> in Audacity to listen back.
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
          title="Check your recording with a short stereo test cue"
          src={media + "/mac-audacity-stereo-playback.webp"}
          width={1280}
          height={800}
          alt="Audacity 4 playing back the recorded stereo test cue with two beeps on the top left channel, two beeps on the bottom right channel, a sustained tone on both channels, and the playback meter peaking at -12 dB"
          caption="Captured live on macOS with Audacity 4.0.2 and BlackHole 2ch, then played back with both stereo meters peaking at -12 dB."
        >
          <p>
            Use this original nonmusical calibration cue to prove system audio
            is reaching Audacity in stereo before you record anything important.
            It loops while playing (never autoplays), so on Windows you can
            start it first, switch to Audacity and hit Record, and still capture
            a complete cycle.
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
              <span>
                4.4 s · 48 kHz stereo · nonmusical calibration bursts (-12 dB
                peak)
              </span>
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
          <p className="text-sm">
            Each full cycle draws the same three-part pattern in Audacity:
          </p>
          <ul className="list-disc space-y-1.5 ps-5 text-sm">
            <li>
              <strong>Top lane first (Left only):</strong> two short 600 Hz
              beeps appear only in the top waveform lane.
            </li>
            <li>
              <strong>Bottom lane next (Right only):</strong> two short 1,000 Hz
              beeps appear only in the bottom lane.
            </li>
            <li>
              <strong>Both lanes last (Center):</strong> one sustained 800 Hz
              tone fills both lanes equally and peaks near{" "}
              <strong>-12 dB</strong> on Audacity’s playback meter, safely below
              0 dB clipping.
            </li>
          </ul>
          <p className="text-sm text-[var(--b-text-secondary)]">
            After one full cycle records, click back in Audacity and press{" "}
            <kbd>Space</kbd> to stop, then pause this browser player before
            pressing <kbd>Space</kbd> in Audacity to verify playback. If both
            lanes look identical during the beeps, recheck{" "}
            <strong>Audio setup → Recording channels</strong> and choose{" "}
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
          Save your project or export WAV / MP3
        </h2>
        <div className="grid max-w-[78ch] gap-4 md:grid-cols-2 md:gap-10">
          <div className="space-y-2">
            <h3 className="m-0 text-lg font-semibold">
              Keep an editable project
            </h3>
            <p className="m-0">
              Choose <strong>File → Save project</strong> (<kbd>Command+S</kbd>{" "}
              on Mac, <kbd>Ctrl+S</kbd> on Windows) and pick{" "}
              <strong>Save to computer</strong> to store an editable{" "}
              <code>.aup4</code> project on your internal drive so you can trim
              clips or undo changes later.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="m-0 text-lg font-semibold">
              Export a finished audio file
            </h3>
            <p className="m-0">
              Choose <strong>File → Export audio</strong> (
              <kbd>Command+Shift+E</kbd> on Mac, <kbd>Ctrl+Shift+E</kbd> on
              Windows). Leave <strong>Type</strong> on{" "}
              <strong>Export full project audio</strong> (or pick{" "}
              <strong>Export selected audio</strong>), choose{" "}
              <strong>WAV</strong> for uncompressed audio or{" "}
              <strong>MP3</strong> (128 kbps for speech, 256 kbps for music),
              and keep <strong>Stereo</strong> channels.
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
              <strong>Flat line (silence) on Mac?</strong> Check three things:
              (1) macOS output is set to <strong>Multi-Output Device</strong>{" "}
              with <strong>BlackHole 2ch</strong> checked; (2) Audacity is
              enabled in{" "}
              <strong>
                System Settings → Privacy &amp; Security → Microphone
              </strong>{" "}
              (without permission, macOS feeds silent zeros); (3){" "}
              <strong>Audio setup → Recording device</strong> is{" "}
              <strong>BlackHole 2ch</strong>. Run{" "}
              <strong>Audio setup → Rescan audio devices</strong> if it is
              missing.
            </p>
            <p>
              <strong>Mac volume keys stopped working?</strong> That is normal
              while a Multi-Output Device is active. Change volume inside the
              source app while recording, then switch back to your speakers or
              headphones in <strong>System Settings → Sound → Output</strong>.
            </p>
          </div>
          <div className="min-w-0 space-y-4">
            <p>
              <strong>Nothing records or cursor stalls on Windows?</strong>{" "}
              Start playback before pressing Record so WASAPI sees an active
              stream. Confirm the <code>(loopback)</code> device matches the
              exact speakers or headphones currently playing sound. For
              Bluetooth headsets that record silence, switch off hands-free
              telephony mode or test with wired speakers.
            </p>
            <p>
              <strong>Loud echo, feedback or notification pings?</strong> Turn
              off <strong>Turn on input monitoring</strong> (Audacity 4) or{" "}
              <strong>Enable audible input monitoring</strong> (Audacity 3)
              immediately. Turn on Focus or Do Not Disturb so system alerts do
              not end up inside your capture.
            </p>
          </div>
        </div>
      </section>

      <section
        id="customize"
        aria-labelledby="customize-heading"
        className="border-t border-[var(--b-border-subtle)] py-8"
      >
        <div className="grid max-w-[74ch] gap-3">
          <h2
            id="customize-heading"
            className="m-0 text-2xl font-semibold tracking-tight"
          >
            Clean up recorded speech and customize Audacity
            <span className="ms-2 inline-block rounded-full bg-current/5 px-2 py-1 align-middle text-xs font-medium tracking-normal text-[var(--b-text-secondary)]">
              Optional
            </span>
          </h2>
          <p className="m-0">
            If your recording contains speech (such as an interview, call or
            webinar) and you edit on an Apple silicon Mac,{" "}
            <a
              href="/apps/store/audacity/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Agent-Native
            </a>{" "}
            lets you use your own agent to customize Audacity for editing.
          </p>
          <p className="m-0">
            Try asking your own agent: “Add a Nyquist analyzer that flags clips
            peaking above -1 dB or dropping to silence for more than two
            seconds.”
          </p>
          <p className="m-0">
            For speech recordings, you can also browse{" "}
            <a
              href="/apps/store/audacity/#mods"
              target="_blank"
              rel="noopener noreferrer"
            >
              community Audacity mods
            </a>{" "}
            such as{" "}
            <a
              href="/apps/mods/audacity-detect-plosives/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Detect plosives
            </a>{" "}
            and{" "}
            <a
              href="/apps/mods/audacity-tame-sibilance/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Tame sibilance
            </a>
            .
          </p>
          <StoreActions
            type="app"
            id="audacity"
            guide="task"
            agentNativeLabel="Get Audacity with Agent-Native"
            agentNativeDescription="Edit speech recordings and add Nyquist mods on Apple silicon Macs."
          />
        </div>
      </section>

      <details className="border-t border-[var(--b-border-subtle)] pt-5 text-sm text-[var(--b-text-secondary)]">
        <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
          Tested platforms and versions
        </summary>
        <p className="mt-2 max-w-[74ch]">
          Mac steps, screenshots and stereo playback (-12 dB peak on both
          meters) were verified live on macOS 27.0.1 (Apple M4) with upstream
          Audacity 4.0.2 and BlackHole 2ch 0.7.1. Windows WASAPI loopback steps
          and Audacity 3 menu labels were verified from Audacity’s official
          manual and Microsoft’s WASAPI loopback documentation rather than live
          Windows hardware.
        </p>
      </details>

      <FurtherReading
        links={[
          [
            "Audacity 4 manual: Recording desktop audio",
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
