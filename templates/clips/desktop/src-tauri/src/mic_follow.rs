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
//! changes. A capture that can tell when its microphone stopped sending audio
//! is also reopened on the chosen microphone, which covers a headset that
//! drops out and comes back under the same ID. Each capture path supplies its
//! own choice and its own way to move, so this module needs only the standard
//! library and its rules are tested on any platform.

use std::sync::{Arc, Condvar, Mutex, PoisonError};
use std::thread::JoinHandle;
use std::time::Duration;

/// How often the follower checks the inputs.
const POLL_INTERVAL: Duration = Duration::from_secs(1);

/// Polls in a row that must call for a move before the capture moves, so a
/// device that appears and vanishes while macOS sets it up does not move the
/// capture twice.
const CONFIRM_POLLS: u32 = 2;

/// The longest wait, in polls, between tries after moves keep failing.
const MAX_RETRY_POLLS: u32 = 30;

/// How long stopping waits for the follower thread to end. A move under way
/// can take a while, and stopping the meeting must not hang on it; each
/// capture also refuses moves once it stops.
const STOP_TIMEOUT: Duration = Duration::from_secs(3);

/// A microphone the capture can move to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Target {
    /// The device's unique ID, as AVFoundation and ScreenCaptureKit name it.
    pub(crate) id: String,
    pub(crate) name: String,
}

/// A running capture that the follower keeps on the chosen microphone.
pub(crate) trait FollowedCapture: Send {
    /// The microphone Clips would choose if the meeting started now.
    fn choose(&mut self) -> Option<Target>;

    /// Moves the capture to `target`, or reopens it when `target` is the
    /// microphone already in use.
    fn move_to(&mut self, target: &Target) -> Result<(), String>;

    /// True when no audio came from the microphone since the last call. A
    /// capture that cannot tell returns false.
    fn stalled(&mut self) -> bool {
        false
    }
}

/// Decides when a running capture should move to another microphone, or
/// reopen the one it has.
#[derive(Debug, Default)]
pub(crate) struct MicFollow {
    /// The microphone the capture is on, when known.
    current: Option<String>,
    /// The microphone the last polls called for, and how many polls in a row
    /// called for it.
    candidate: Option<String>,
    seen: u32,
    /// Tries for `candidate` that did not bring audio back: failed moves, and
    /// reopens of a stalled microphone. Each doubles the wait before the next.
    attempts: u32,
}

impl MicFollow {
    pub(crate) fn new(current: Option<String>) -> Self {
        Self {
            current,
            ..Self::default()
        }
    }

    pub(crate) fn current(&self) -> Option<&str> {
        self.current.as_deref()
    }

    /// Takes the microphone Clips would choose now, and whether the capture
    /// went quiet since the last poll. Returns true when the capture should
    /// move to (or reopen) that microphone: it differs from the one capturing
    /// or the capture is stalled, and enough polls in a row called for it.
    /// `None` means no microphone could be chosen, which never moves the
    /// capture.
    pub(crate) fn observe(&mut self, choice: Option<&str>, stalled: bool) -> bool {
        let wanted = choice.filter(|choice| stalled || Some(*choice) != self.current.as_deref());
        let Some(choice) = wanted else {
            self.candidate = None;
            self.seen = 0;
            self.attempts = 0;
            return false;
        };
        if self.candidate.as_deref() == Some(choice) {
            self.seen = self.seen.saturating_add(1);
        } else {
            self.candidate = Some(choice.to_owned());
            self.seen = 1;
            self.attempts = 0;
        }
        self.seen >= self.polls_needed()
    }

    /// Records that the capture moved to `id`. A reopen of the microphone
    /// already in use counts as a try, so a microphone that stays silent is
    /// reopened less and less often.
    pub(crate) fn moved(&mut self, id: &str) {
        self.seen = 0;
        if self.current.as_deref() == Some(id) {
            self.attempts = self.attempts.saturating_add(1);
        } else {
            self.current = Some(id.to_owned());
            self.candidate = None;
            self.attempts = 0;
        }
    }

    /// Records a failed move to the current candidate. Returns how many polls
    /// pass before the next try.
    pub(crate) fn failed(&mut self) -> u32 {
        self.seen = 0;
        self.attempts = self.attempts.saturating_add(1);
        self.polls_needed()
    }

    fn polls_needed(&self) -> u32 {
        (CONFIRM_POLLS << self.attempts.min(4)).min(MAX_RETRY_POLLS)
    }
}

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
    /// Starts following. `current` is the unique ID of the microphone the
    /// capture opened, when known. `label` names the capture path in the log.
    pub(crate) fn start(
        label: &'static str,
        current: Option<String>,
        mut capture: impl FollowedCapture + 'static,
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
                    let choice = capture.choose();
                    let stalled = capture.stalled();
                    let choice_id = choice.as_ref().map(|target| target.id.as_str());
                    if !follow.observe(choice_id, stalled) {
                        continue;
                    }
                    let Some(target) = choice else {
                        continue;
                    };
                    let reopen = follow.current() == Some(target.id.as_str());
                    match capture.move_to(&target) {
                        Ok(()) => {
                            eprintln!(
                                "[mic-follow] {label}: {} {} ({})",
                                if reopen {
                                    "no audio, reopened"
                                } else {
                                    "moved capture to"
                                },
                                target.name,
                                target.id
                            );
                            follow.moved(&target.id);
                        }
                        Err(error) => {
                            let wait = follow.failed();
                            eprintln!(
                                "[mic-follow] {label}: could not move capture to {} ({}): {error}; trying again in {wait} s",
                                target.name, target.id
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
            // Leave the thread to finish its move; the capture refuses any
            // later one, and the thread exits after this one.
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

    fn polls(follow: &mut MicFollow, choice: Option<&str>, stalled: bool, times: u32) -> Vec<bool> {
        (0..times)
            .map(|_| follow.observe(choice, stalled))
            .collect()
    }

    #[test]
    fn stays_put_while_the_choice_is_the_current_mic() {
        let mut follow = MicFollow::new(Some("built-in".into()));
        assert_eq!(
            polls(&mut follow, Some("built-in"), false, 5),
            vec![false; 5]
        );
    }

    #[test]
    fn moves_once_a_new_choice_holds_for_two_polls() {
        let mut follow = MicFollow::new(Some("built-in".into()));
        assert_eq!(
            polls(&mut follow, Some("airpods"), false, 2),
            vec![false, true]
        );
        follow.moved("airpods");
        assert_eq!(follow.current(), Some("airpods"));
        assert_eq!(
            polls(&mut follow, Some("airpods"), false, 3),
            vec![false; 3]
        );
    }

    #[test]
    fn a_choice_that_flickers_for_one_poll_does_not_move() {
        let mut follow = MicFollow::new(Some("built-in".into()));
        assert!(!follow.observe(Some("airpods"), false));
        assert!(!follow.observe(Some("built-in"), false));
        assert!(!follow.observe(Some("airpods"), false));
        assert!(!follow.observe(Some("usb"), false));
        assert!(follow.observe(Some("usb"), false));
    }

    #[test]
    fn no_choice_never_moves() {
        let mut follow = MicFollow::new(Some("built-in".into()));
        assert_eq!(polls(&mut follow, None, false, 4), vec![false; 4]);
        assert_eq!(polls(&mut follow, None, true, 4), vec![false; 4]);
    }

    #[test]
    fn an_unknown_starting_mic_moves_to_the_first_choice() {
        let mut follow = MicFollow::new(None);
        assert_eq!(
            polls(&mut follow, Some("built-in"), false, 2),
            vec![false, true]
        );
    }

    #[test]
    fn moves_back_when_the_first_mic_returns() {
        let mut follow = MicFollow::new(Some("usb".into()));
        assert_eq!(
            polls(&mut follow, Some("built-in"), false, 2),
            vec![false, true]
        );
        follow.moved("built-in");
        assert_eq!(polls(&mut follow, Some("usb"), false, 2), vec![false, true]);
    }

    #[test]
    fn failed_moves_are_retried_less_and_less_often_but_never_dropped() {
        let mut follow = MicFollow::new(Some("built-in".into()));
        assert_eq!(
            polls(&mut follow, Some("airpods"), false, 2),
            vec![false, true]
        );
        for wait in [4, 8, 16, 30, 30] {
            assert_eq!(follow.failed(), wait);
            let mut expected = vec![false; wait as usize - 1];
            expected.push(true);
            assert_eq!(polls(&mut follow, Some("airpods"), false, wait), expected);
        }
    }

    #[test]
    fn a_new_choice_clears_earlier_failures() {
        let mut follow = MicFollow::new(Some("built-in".into()));
        polls(&mut follow, Some("airpods"), false, 2);
        follow.failed();
        follow.failed();
        assert!(!follow.observe(Some("built-in"), false));
        assert_eq!(
            polls(&mut follow, Some("airpods"), false, 2),
            vec![false, true]
        );
    }

    #[test]
    fn a_stalled_capture_reopens_its_mic_and_backs_off_while_it_stays_silent() {
        let mut follow = MicFollow::new(Some("airpods".into()));
        assert_eq!(
            polls(&mut follow, Some("airpods"), true, 2),
            vec![false, true]
        );
        follow.moved("airpods");
        assert_eq!(follow.current(), Some("airpods"));
        assert_eq!(
            polls(&mut follow, Some("airpods"), true, 4),
            vec![false, false, false, true]
        );
        follow.moved("airpods");
        // Audio came back: the backoff resets.
        assert!(!follow.observe(Some("airpods"), false));
        assert_eq!(
            polls(&mut follow, Some("airpods"), true, 2),
            vec![false, true]
        );
    }

    #[test]
    fn a_stalled_capture_moves_to_a_different_choice() {
        let mut follow = MicFollow::new(Some("usb".into()));
        assert_eq!(
            polls(&mut follow, Some("built-in"), true, 2),
            vec![false, true]
        );
        follow.moved("built-in");
        assert_eq!(follow.current(), Some("built-in"));
    }

    #[test]
    fn one_quiet_poll_does_not_reopen() {
        let mut follow = MicFollow::new(Some("airpods".into()));
        assert!(!follow.observe(Some("airpods"), true));
        assert!(!follow.observe(Some("airpods"), false));
        assert!(!follow.observe(Some("airpods"), true));
    }

    struct FakeCapture {
        moves: Arc<Mutex<Vec<String>>>,
    }

    impl FollowedCapture for FakeCapture {
        fn choose(&mut self) -> Option<Target> {
            Some(Target {
                id: "airpods".into(),
                name: "AirPods".into(),
            })
        }

        fn move_to(&mut self, target: &Target) -> Result<(), String> {
            self.moves.lock().unwrap().push(target.id.clone());
            Ok(())
        }
    }

    #[test]
    fn the_follower_moves_the_capture_and_stops_when_dropped() {
        let moves = Arc::new(Mutex::new(Vec::new()));
        let follower = MicFollower::start(
            "test",
            Some("built-in".into()),
            FakeCapture {
                moves: moves.clone(),
            },
        )
        .expect("the follower thread starts");
        std::thread::sleep(POLL_INTERVAL * (CONFIRM_POLLS + 1) + Duration::from_millis(300));
        let started = std::time::Instant::now();
        drop(follower);
        assert!(started.elapsed() < Duration::from_millis(500));
        assert_eq!(*moves.lock().unwrap(), vec!["airpods".to_string()]);
    }
}
