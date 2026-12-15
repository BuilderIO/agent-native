//! Keeps a running meeting capture on the microphone in use.
//!
//! Meeting capture opens one microphone when the meeting starts and kept it
//! for the whole call. Putting in AirPods, unplugging a USB headset or
//! choosing another input in System Settings left the capture on the old
//! device, so the rest of the meeting recorded silence and the transcript lost
//! every line from this side of the call.
//!
//! A follower asks once a second which microphone Clips would choose if the
//! meeting started now, and moves the running capture there when the answer
//! changes. Each capture path supplies its own choice and its own way to
//! move, so this module needs only the standard library and its rules are
//! tested on any platform.

use std::sync::{Arc, Condvar, Mutex, PoisonError};
use std::thread::JoinHandle;
use std::time::Duration;

/// How often the follower checks the inputs.
const POLL_INTERVAL: Duration = Duration::from_secs(1);

/// Polls in a row that must name the same new microphone before the capture
/// moves, so a device that appears and vanishes while macOS sets it up does
/// not move the capture twice.
const CONFIRM_POLLS: u32 = 2;

/// Failed moves to one microphone before the follower stops trying it. It
/// tries again once another microphone becomes the choice.
const MAX_FAILURES: u32 = 3;

/// How long stopping waits for a move already under way. A ScreenCaptureKit
/// reconfiguration can hang, and stopping the meeting must not hang with it.
const STOP_TIMEOUT: Duration = Duration::from_secs(3);

/// A microphone the capture can move to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Target {
    /// The device's unique ID, as AVFoundation and ScreenCaptureKit name it.
    pub(crate) id: String,
    pub(crate) name: String,
}

/// Decides when a running capture should move to another microphone.
#[derive(Debug, Default)]
pub(crate) struct MicFollow {
    /// The microphone the capture is on, when known.
    current: Option<String>,
    /// The microphone the last polls chose instead, and how many polls in a
    /// row chose it.
    candidate: Option<String>,
    seen: u32,
    /// Failed moves to `candidate`.
    failures: u32,
}

impl MicFollow {
    pub(crate) fn new(current: Option<String>) -> Self {
        Self {
            current,
            ..Self::default()
        }
    }

    /// Takes the microphone Clips would choose now and returns true when the
    /// capture should move to it: it differs from the one capturing, enough
    /// polls in a row chose it, and moving to it has not failed too often.
    /// `None` means no microphone could be chosen, which never moves the
    /// capture.
    pub(crate) fn observe(&mut self, choice: Option<&str>) -> bool {
        let Some(choice) = choice.filter(|choice| Some(*choice) != self.current.as_deref()) else {
            self.candidate = None;
            self.seen = 0;
            self.failures = 0;
            return false;
        };
        if self.candidate.as_deref() == Some(choice) {
            self.seen = self.seen.saturating_add(1);
        } else {
            self.candidate = Some(choice.to_owned());
            self.seen = 1;
            self.failures = 0;
        }
        self.failures < MAX_FAILURES && self.seen >= CONFIRM_POLLS
    }

    /// Records that the capture moved to `id`.
    pub(crate) fn moved(&mut self, id: &str) {
        self.current = Some(id.to_owned());
        self.candidate = None;
        self.seen = 0;
        self.failures = 0;
    }

    /// Records a failed move to the current candidate, which is tried again
    /// after `CONFIRM_POLLS` more polls. Returns true once the follower has
    /// given up on it.
    pub(crate) fn failed(&mut self) -> bool {
        self.seen = 0;
        self.failures = self.failures.saturating_add(1);
        self.failures >= MAX_FAILURES
    }
}

/// Returns the microphone Clips would choose if the meeting started now.
pub(crate) type ChooseTarget = Box<dyn FnMut() -> Option<Target> + Send>;

/// Moves the running capture to a microphone.
pub(crate) type MoveTo = Box<dyn FnMut(&Target) -> Result<(), String> + Send>;

#[derive(Default)]
struct FollowerState {
    stop: bool,
    finished: bool,
}

/// A thread that keeps a capture on the chosen microphone until it is
/// dropped. Drop it before stopping the capture it moves.
pub(crate) struct MicFollower {
    state: Arc<(Mutex<FollowerState>, Condvar)>,
    thread: Option<JoinHandle<()>>,
    label: &'static str,
}

impl MicFollower {
    /// Starts following. `current` is the microphone's unique ID the capture
    /// opened, when known. `label` names the capture path in the log.
    pub(crate) fn start(
        label: &'static str,
        current: Option<String>,
        mut choose: ChooseTarget,
        mut move_to: MoveTo,
    ) -> Option<Self> {
        let state = Arc::new((Mutex::new(FollowerState::default()), Condvar::new()));
        let thread_state = state.clone();
        eprintln!(
            "[mic-follow] {label}: following microphone changes from {}",
            current.as_deref().unwrap_or("an unknown input")
        );
        let spawned = std::thread::Builder::new()
            .name("clips-mic-follow".into())
            .spawn(move || {
                let mut follow = MicFollow::new(current);
                while wait_for_poll(&thread_state) {
                    let choice = choose();
                    if !follow.observe(choice.as_ref().map(|target| target.id.as_str())) {
                        continue;
                    }
                    let Some(target) = choice else {
                        continue;
                    };
                    match move_to(&target) {
                        Ok(()) => {
                            eprintln!(
                                "[mic-follow] {label}: moved capture to {} ({})",
                                target.name, target.id
                            );
                            follow.moved(&target.id);
                        }
                        Err(error) => {
                            let gave_up = follow.failed();
                            eprintln!(
                                "[mic-follow] {label}: could not move capture to {} ({}): {error}{}",
                                target.name,
                                target.id,
                                if gave_up { "; giving up on it" } else { "" }
                            );
                        }
                    }
                }
                let (lock, done) = &*thread_state;
                lock.lock().unwrap_or_else(PoisonError::into_inner).finished = true;
                done.notify_all();
            });
        match spawned {
            Ok(thread) => Some(Self {
                state,
                thread: Some(thread),
                label,
            }),
            Err(error) => {
                eprintln!("[mic-follow] {label}: could not start following: {error}");
                None
            }
        }
    }
}

/// Waits one poll interval. Returns false once the follower should stop.
fn wait_for_poll(state: &(Mutex<FollowerState>, Condvar)) -> bool {
    let (lock, wake) = state;
    let guard = lock.lock().unwrap_or_else(PoisonError::into_inner);
    let (guard, _) = wake
        .wait_timeout_while(guard, POLL_INTERVAL, |state| !state.stop)
        .unwrap_or_else(PoisonError::into_inner);
    !guard.stop
}

impl Drop for MicFollower {
    fn drop(&mut self) {
        let (lock, wake) = &*self.state;
        let mut guard = lock.lock().unwrap_or_else(PoisonError::into_inner);
        guard.stop = true;
        wake.notify_all();
        let (guard, timeout) = wake
            .wait_timeout_while(guard, STOP_TIMEOUT, |state| !state.finished)
            .unwrap_or_else(PoisonError::into_inner);
        drop(guard);
        let Some(thread) = self.thread.take() else {
            return;
        };
        if timeout.timed_out() {
            // Leave the thread to finish its move; it exits right after.
            eprintln!(
                "[mic-follow] {}: a microphone move was still running at stop",
                self.label
            );
            return;
        }
        let _ = thread.join();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn polls(follow: &mut MicFollow, choice: Option<&str>, times: u32) -> Vec<bool> {
        (0..times).map(|_| follow.observe(choice)).collect()
    }

    #[test]
    fn stays_put_while_the_choice_is_the_current_mic() {
        let mut follow = MicFollow::new(Some("built-in".into()));
        assert_eq!(polls(&mut follow, Some("built-in"), 5), vec![false; 5]);
    }

    #[test]
    fn moves_once_a_new_choice_holds_for_two_polls() {
        let mut follow = MicFollow::new(Some("built-in".into()));
        assert_eq!(polls(&mut follow, Some("airpods"), 2), vec![false, true]);
        follow.moved("airpods");
        assert_eq!(polls(&mut follow, Some("airpods"), 3), vec![false; 3]);
    }

    #[test]
    fn a_choice_that_flickers_for_one_poll_does_not_move() {
        let mut follow = MicFollow::new(Some("built-in".into()));
        assert!(!follow.observe(Some("airpods")));
        assert!(!follow.observe(Some("built-in")));
        assert!(!follow.observe(Some("airpods")));
        assert!(!follow.observe(Some("usb")));
        assert!(follow.observe(Some("usb")));
    }

    #[test]
    fn no_choice_never_moves() {
        let mut follow = MicFollow::new(Some("built-in".into()));
        assert_eq!(polls(&mut follow, None, 4), vec![false; 4]);
    }

    #[test]
    fn an_unknown_starting_mic_moves_to_the_first_choice() {
        let mut follow = MicFollow::new(None);
        assert_eq!(polls(&mut follow, Some("built-in"), 2), vec![false, true]);
    }

    #[test]
    fn moves_back_when_the_first_mic_returns() {
        let mut follow = MicFollow::new(Some("usb".into()));
        assert_eq!(polls(&mut follow, Some("built-in"), 2), vec![false, true]);
        follow.moved("built-in");
        assert_eq!(polls(&mut follow, Some("usb"), 2), vec![false, true]);
    }

    #[test]
    fn retries_a_failed_move_then_gives_up() {
        let mut follow = MicFollow::new(Some("built-in".into()));
        assert_eq!(polls(&mut follow, Some("airpods"), 2), vec![false, true]);
        assert!(!follow.failed());
        assert_eq!(polls(&mut follow, Some("airpods"), 2), vec![false, true]);
        assert!(!follow.failed());
        assert_eq!(polls(&mut follow, Some("airpods"), 2), vec![false, true]);
        assert!(follow.failed());
        assert_eq!(polls(&mut follow, Some("airpods"), 6), vec![false; 6]);
    }

    #[test]
    fn a_new_choice_clears_earlier_failures() {
        let mut follow = MicFollow::new(Some("built-in".into()));
        for _ in 0..MAX_FAILURES {
            polls(&mut follow, Some("airpods"), 2);
            follow.failed();
        }
        assert!(!follow.observe(Some("airpods")));
        assert!(!follow.observe(Some("built-in")));
        assert_eq!(polls(&mut follow, Some("airpods"), 2), vec![false, true]);
    }

    #[test]
    fn the_follower_moves_the_capture_and_stops_when_dropped() {
        let moves = Arc::new(Mutex::new(Vec::new()));
        let recorded = moves.clone();
        let follower = MicFollower::start(
            "test",
            Some("built-in".into()),
            Box::new(|| {
                Some(Target {
                    id: "airpods".into(),
                    name: "AirPods".into(),
                })
            }),
            Box::new(move |target| {
                recorded.lock().unwrap().push(target.id.clone());
                Ok(())
            }),
        )
        .expect("the follower thread starts");
        std::thread::sleep(POLL_INTERVAL * (CONFIRM_POLLS + 1) + Duration::from_millis(300));
        let started = std::time::Instant::now();
        drop(follower);
        assert!(started.elapsed() < Duration::from_millis(500));
        assert_eq!(*moves.lock().unwrap(), vec!["airpods".to_string()]);
    }
}
