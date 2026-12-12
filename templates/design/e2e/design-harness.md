# Interactive Design scenarios

Start each brief in a fresh design. Record the model, Insane mode setting, inferred intent and resolved style,
first render, manual fixes and final result separately. For a paired comparison
repeat the same brief with only Insane mode changed. Keep replays separate from
runs where the model chooses its own actions.

Check that `start-design-task` receives visual intent and returns one style, that each requested
screen is saved once, and that `take-design-screenshot` covers each device.
Review findings at their reported widths. Then enter Interact and try the flows
below. Record the first failed step even if a repair fixes it.

## Timeline editor · desktop · Insane mode on · automatic style

> Build a nonlinear editor for Pacific Drift, a 24-second alpine film. At
> 1440 × 900 fit a searchable bin, layered vector preview, inspector, four
> tracks with thumbnails and waveforms, a playhead and timecode. Support
> scrubbing, playback, split, undo, opacity, mute and a simulated export
> with format, resolution and progress. Keep the project name editable.

- Select a different clip. Scrub to 2.5 seconds. Play and pause. The clock
  advances with the playhead and stays still after pausing.
- Split inside a clip. Check that the clip count increases by one and undo
  restores it. Set opacity to 47% and toggle mute.
- Read the Export label beside its icon. Dismiss the dialog with Escape,
  reopen it and finish a simulated render.
- Ask to change only the project name to Night Crossing. Reload. Compare
  source snapshots and verify all bytes outside the title are unchanged.

## Field dispatch · desktop, tablet and phone · Insane mode off · automatic style

> Build one adaptive bike repair schedule. Show four technicians, at least
> twelve appointments, an hour ruler, job search and an unassigned queue.
> Mina Chen has D-198 from 10 to 11 and is free at 14:00. D-204 needs 45
> minutes. Support assignment, conflict prevention and undo. Switch to a
> stacked agenda on phones.

- At 1440, 768 and 390 pixels search for D-198, reset, then open D-204.
  Check the last technician and the end of the day are reachable.
- Try Mina at 10:00. The overlap must keep D-204 unassigned. Retry at 14:00.
  Check the new lane, job and queue count, then undo and verify all three.
- A scrollable schedule may exceed the screen. Its container must fit and
  the user must be able to read the full appointment times.

## Ticket booking · phone · Insane mode on · automatic style

> Build three linked mobile screens for a concert app. Discover filters
> genres. Low Orbit at Meridian Theater opens a 6 × 8 seat map with B1
> reserved and B2 and B3 available. Charge $42 plus $3 per seat. Include
> email validation, local confirmation and a Wallet with a sample B2/B3
> ticket that expands. Do not send email or take payment.

- At 390 and 360 pixels filter to Jazz, restore all, then open Low Orbit.
  Verify the same venue, date and time throughout.
- Try continuing empty. Select B2 and B3, deselect B3 and restore it. Expect
  $90, $45 and $90. B1 stays unavailable.
- Reject a malformed address without losing either seat. Enter
  `visitor@example.test` and press Enter. Check both seats and the total,
  follow the Wallet link, enlarge the ticket, press Escape and return to Discover.
