//! Detects native and browser-based ad hoc calls.
//!
//! Samples supported conferencing apps and browsers every few seconds and asks
//! whether a call is underway. Native call apps use their process microphone
//! signal; browser calls also require the focused page to match a supported
//! provider host. Browser associations persist while the user works in another
//! app as long as the browser microphone remains active. On confirmation, the
//! watcher creates a meeting row via `create-meeting` (matched to a calendar
//! event when one lines up) and shows the existing meeting-notification overlay.
//!
//! Reuses `MeetingsWatcherState` session (server URL + cookie + auth token)
//! so the popover only needs to push credentials once, and its rejection
//! budget (`Poller::AdhocMeetings`) so a dead session stops attempting
//! `create-meeting` after a few 401s instead of once a minute per call.

use std::collections::{HashMap, HashSet};
use std::sync::Mutex;
use std::time::{Duration, Instant};

#[cfg(feature = "tauri-host")]
use tauri::{AppHandle, Emitter, Manager};

#[cfg(feature = "tauri-host")]
use crate::config::{feature_config, MeetingTranscriptionMode};
#[cfg(feature = "tauri-host")]
use crate::dlog;
#[cfg(feature = "tauri-host")]
use crate::meetings_watcher::{
    find_matching_calendar_meeting, parse_meetings, MeetingItem, MeetingsSessionSnapshot,
    MeetingsWatcherState, Poller, SessionCredentials, CALENDAR_MATCH_WINDOW_MINUTES,
};

const POLL_SECS: u64 = 2;

/// How strongly a detection identifies a meeting. CoreAudio reports browser
/// microphone use per process, so a browser candidate identified only by the
/// focused URL cannot tell the call from another tab using the microphone.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum DetectionEvidence {
    Strong,
    BrowserProcessOnly,
}

impl DetectionEvidence {
    pub(crate) fn for_browser_candidate(browser_process_mic_only: bool) -> Self {
        if browser_process_mic_only {
            Self::BrowserProcessOnly
        } else {
            Self::Strong
        }
    }

    /// Only strong evidence may start recording without asking.
    pub(crate) fn allows_auto_start(self) -> bool {
        self == Self::Strong
    }

    #[cfg_attr(feature = "tauri-host", allow(dead_code))]
    pub(crate) fn as_str(self) -> &'static str {
        match self {
            Self::Strong => "strong",
            Self::BrowserProcessOnly => "browserProcessOnly",
        }
    }
}

#[cfg_attr(feature = "tauri-host", allow(dead_code))]
pub(crate) fn detection_event(
    platform: &str,
    evidence: DetectionEvidence,
    browser_bundle_id: Option<&str>,
) -> serde_json::Value {
    match browser_bundle_id {
        Some(bundle) => serde_json::json!({
            "platform": platform,
            "source": "browser",
            "browserBundleId": bundle,
            "evidence": evidence.as_str(),
        }),
        None => serde_json::json!({
            "platform": platform,
            "source": "native",
            "evidence": evidence.as_str(),
        }),
    }
}

const MIC_DWELL: Duration = Duration::from_secs(3);

/// A browser call site only becomes a call when the browser's microphone was
/// seen off this recently before it turned on, or when its first reading is
/// already on and no other browser call is running. The browser shares one
/// microphone across all its tabs: a call in one tab must not turn another
/// call-site tab brought to the front into a second call.
const BROWSER_MIC_START_WINDOW: Duration = Duration::from_secs(3 * POLL_SECS + 1);

const FRONT_DWELL: Duration = Duration::from_secs(9);

const JOIN_GRACE: Duration = Duration::from_secs(20);

const MIC_DROP_GRACE: Duration = Duration::from_secs(8);

const MIC_UNREADABLE_GRACE: Duration = Duration::from_secs(45);

const CALL_END: Duration = Duration::from_secs(30);

const COOLDOWN_SECS: i64 = 8 * 60;

const CALENDAR_SOFT_GUARD_SECS: i64 = 3 * 60;

const CREATE_RETRY_BACKOFF_SECS: i64 = 60;

const CREATE_DOUBT_TTL_SECS: i64 = 5 * 60;

const RECONCILE_SKEW_SECS: i64 = 10;

const RECONCILE_PAGE_LIMIT: usize = 200;

const RECONCILE_MAX_PAGES: usize = 5;

type BrowserProcessKey = (i32, &'static str);

const STRONG_VC_BUNDLES: &[(&str, &str, &str)] = &[
    ("us.zoom.xos", "zoom", "Zoom meeting detected"),
    ("us.zoom.ZoomClips", "zoom", "Zoom meeting detected"),
    ("com.microsoft.teams2", "teams", "Teams meeting detected"),
    ("com.microsoft.teams", "teams", "Teams meeting detected"),
];

const BROWSER_PLATFORM_TITLES: &[(&str, &str)] = &[
    ("meet", "Google Meet meeting detected"),
    ("teams", "Teams meeting detected"),
    ("zoom", "Zoom meeting detected"),
    ("webex", "Webex meeting detected"),
];

#[derive(Default)]
pub struct AdhocMeetingsWatcherState {
    inner: Mutex<AdhocMeetingsWatcherInner>,
}

#[derive(Default)]
struct AdhocMeetingsWatcherInner {
    prompt_cooldown_until: HashMap<String, i64>,
    dismissed_until: HashMap<String, i64>,
    evidence: HashMap<String, CallEvidence>,
    browser_associations: HashMap<&'static str, BrowserCallAssociation>,
    /// Last time each browser process was seen with its microphone off, and
    /// the call site of that process in front at that moment, if any.
    browser_mic_off_at: HashMap<BrowserProcessKey, (Instant, Option<&'static str>)>,
    /// For each browser process whose microphone is on: the call site that was
    /// in front when it turned on, if the turn-on was seen in front at all.
    browser_mic_started_on: HashMap<BrowserProcessKey, Option<&'static str>>,
    browser_mic_read_at: HashMap<BrowserProcessKey, Instant>,
    session_notified: HashMap<String, bool>,
    create_in_doubt_since: HashMap<String, i64>,
}

#[cfg(feature = "tauri-host")]
#[derive(Debug)]
enum CreateFailure {
    NotCommitted(String),
    Ambiguous(String),
    /// The server rejected the session; nothing was written.
    Unauthorized(String),
}

#[cfg(feature = "tauri-host")]
impl CreateFailure {
    fn message(&self) -> &str {
        match self {
            CreateFailure::NotCommitted(m)
            | CreateFailure::Ambiguous(m)
            | CreateFailure::Unauthorized(m) => m,
        }
    }

    fn is_ambiguous(&self) -> bool {
        matches!(self, CreateFailure::Ambiguous(_))
    }
}

#[cfg(feature = "tauri-host")]
#[derive(Debug)]
enum LookupError {
    Unauthorized,
    Other(String),
}

#[cfg(feature = "tauri-host")]
impl std::fmt::Display for LookupError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            LookupError::Unauthorized => write!(f, "list-meetings http 401/403"),
            LookupError::Other(msg) => write!(f, "{msg}"),
        }
    }
}

#[cfg(feature = "tauri-host")]
fn is_auth_rejection(status: reqwest::StatusCode) -> bool {
    status == reqwest::StatusCode::UNAUTHORIZED || status == reqwest::StatusCode::FORBIDDEN
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum CallState {
    Live,
    Pending,
    Idle,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct BrowserCallCandidate {
    pid: i32,
    bundle_id: &'static str,
    platform: &'static str,
}

#[derive(Debug, Clone)]
struct BrowserCallAssociation {
    pid: i32,
    bundle_id: &'static str,
    platform: &'static str,
    evidence: CallEvidence,
}

#[derive(Debug, Default)]
struct BrowserCallUpdates {
    live_platforms: Vec<&'static str>,
    live_browser_bundle_ids: HashMap<&'static str, &'static str>,
    ended_platforms: Vec<&'static str>,
    abstained_platforms: Vec<&'static str>,
}

#[derive(Debug, Default, Clone, Copy)]
struct CallEvidence {
    front_since: Option<Instant>,
    mic_since: Option<Instant>,
    mic_last_true: Option<Instant>,
    mic_silent_since: Option<Instant>,
    mic_unreadable_since: Option<Instant>,
    call_ended: bool,
    mic_abstained: bool,
    mic_was_authoritative: bool,
}

impl CallEvidence {
    fn observe(&mut self, now: Instant, mic: Option<bool>, frontmost: bool) {
        if frontmost {
            self.front_since.get_or_insert(now);
        } else {
            self.front_since = None;
        }
        match mic {
            Some(true) => {
                self.mic_last_true = Some(now);
                self.mic_since.get_or_insert(now);
                self.mic_silent_since = None;
                self.mic_unreadable_since = None;
            }
            Some(false) => {
                self.mic_unreadable_since = None;
                let silent_since = *self.mic_silent_since.get_or_insert(now);
                let silent_for = now.saturating_duration_since(silent_since);
                if silent_for >= MIC_DROP_GRACE {
                    self.mic_since = None;
                }
                if self.mic_last_true.is_some() && silent_for >= CALL_END {
                    self.end_call(now);
                }
            }
            None => {
                self.mic_unreadable_since.get_or_insert(now);
                self.mic_silent_since = None;
            }
        }
        let authoritative = self.mic_is_authoritative(now);
        if self.mic_was_authoritative && !authoritative {
            self.mic_abstained = true;
        }
        self.mic_was_authoritative = authoritative;
    }

    fn end_call(&mut self, now: Instant) {
        self.call_ended = true;
        self.mic_since = None;
        self.mic_last_true = None;
        self.mic_silent_since = None;
        self.mic_was_authoritative = false;
        if self.front_since.is_some() {
            self.front_since = Some(now);
        }
    }

    fn mic_ever_spoke(&self) -> bool {
        self.mic_last_true.is_some() || self.mic_since.is_some()
    }

    fn mic_is_authoritative(&self, now: Instant) -> bool {
        self.mic_ever_spoke()
            && !self
                .mic_unreadable_since
                .is_some_and(|since| now.saturating_duration_since(since) >= MIC_UNREADABLE_GRACE)
    }

    fn mic_live(&self, now: Instant, mic: Option<bool>) -> bool {
        if mic == Some(true) {
            return true;
        }
        let (Some(since), Some(last)) = (self.mic_since, self.mic_last_true) else {
            return false;
        };
        if last.saturating_duration_since(since) < MIC_DWELL {
            return false;
        }
        if self
            .mic_silent_since
            .is_some_and(|since| now.saturating_duration_since(since) >= MIC_DROP_GRACE)
        {
            return false;
        }
        !self
            .mic_unreadable_since
            .is_some_and(|since| now.saturating_duration_since(since) >= MIC_UNREADABLE_GRACE)
    }

    fn classify(&self, now: Instant, mic: Option<bool>, frontmost: bool) -> CallState {
        if self.mic_live(now, mic) {
            let since = self.mic_since.unwrap_or(now);
            return if now.saturating_duration_since(since) >= MIC_DWELL {
                CallState::Live
            } else {
                CallState::Pending
            };
        }
        let Some(front_since) = self.front_since.filter(|_| frontmost) else {
            return CallState::Idle;
        };
        let front_for = now.saturating_duration_since(front_since);
        match mic {
            None => {
                if front_for >= FRONT_DWELL {
                    CallState::Live
                } else {
                    CallState::Pending
                }
            }
            _ => {
                if front_for < JOIN_GRACE {
                    CallState::Pending
                } else {
                    CallState::Idle
                }
            }
        }
    }

    fn mic_drop_in_grace(&self, now: Instant) -> bool {
        self.mic_silent_since
            .is_none_or(|since| now.saturating_duration_since(since) < MIC_DROP_GRACE)
    }

    fn take_call_ended(&mut self) -> bool {
        std::mem::take(&mut self.call_ended)
    }

    fn take_mic_abstained(&mut self) -> bool {
        std::mem::take(&mut self.mic_abstained)
    }
}

impl AdhocMeetingsWatcherInner {
    fn note_prompted(&mut self, platform: &str, now_ts: i64) {
        self.session_notified.insert(platform.to_string(), true);
        self.prompt_cooldown_until
            .insert(platform.to_string(), now_ts + COOLDOWN_SECS);
    }

    fn note_dismissed(&mut self, platform: &str, now_ts: i64) {
        self.session_notified.insert(platform.to_string(), true);
        self.dismissed_until
            .insert(platform.to_string(), now_ts + COOLDOWN_SECS);
    }

    fn end_call_session(&mut self, platform: &str) {
        self.session_notified.remove(platform);
        self.prompt_cooldown_until.remove(platform);
        self.dismissed_until.remove(platform);
        self.create_in_doubt_since.remove(platform);
    }

    fn note_create_failed(&mut self, platform: &str, now_ts: i64, ambiguous: bool) {
        self.session_notified.remove(platform);
        self.prompt_cooldown_until
            .insert(platform.to_string(), now_ts + CREATE_RETRY_BACKOFF_SECS);
        if ambiguous {
            self.create_in_doubt_since
                .entry(platform.to_string())
                .or_insert(now_ts);
        }
    }

    fn note_create_resolved(&mut self, platform: &str) {
        self.create_in_doubt_since.remove(platform);
    }

    fn defer_secondary_candidates(&mut self, platforms: &[&str]) {
        for platform in platforms {
            self.session_notified.insert((*platform).to_string(), true);
        }
    }

    fn create_doubt_since(&self, platform: &str) -> Option<i64> {
        self.create_in_doubt_since.get(platform).copied()
    }

    fn clear_tracking(&mut self, now_ts: i64) {
        self.evidence.clear();
        self.browser_associations.clear();
        self.browser_mic_off_at.clear();
        self.browser_mic_started_on.clear();
        self.browser_mic_read_at.clear();
        self.create_in_doubt_since.clear();
        let notified: Vec<String> = self.session_notified.drain().map(|(p, _)| p).collect();
        for platform in notified {
            let until = now_ts + COOLDOWN_SECS;
            self.prompt_cooldown_until
                .entry(platform)
                .and_modify(|existing| *existing = (*existing).max(until))
                .or_insert(until);
        }
    }

    fn retain_live_cooldowns(&mut self, now_ts: i64) {
        self.prompt_cooldown_until
            .retain(|_, until| *until > now_ts);
        self.dismissed_until.retain(|_, until| *until > now_ts);

        let expired: Vec<String> = self
            .create_in_doubt_since
            .iter()
            .filter(|(_, since)| *since + CREATE_DOUBT_TTL_SECS <= now_ts)
            .map(|(platform, _)| platform.clone())
            .collect();
        for platform in expired {
            self.create_in_doubt_since.remove(&platform);
            let until = now_ts + COOLDOWN_SECS;
            self.prompt_cooldown_until
                .entry(platform)
                .and_modify(|existing| *existing = (*existing).max(until))
                .or_insert(until);
        }
    }

    fn is_suppressed(&self, platform: &str, now_ts: i64) -> bool {
        self.prompt_cooldown_until
            .get(platform)
            .copied()
            .unwrap_or(0)
            > now_ts
            || self.dismissed_until.get(platform).copied().unwrap_or(0) > now_ts
            || self
                .session_notified
                .get(platform)
                .copied()
                .unwrap_or(false)
    }

    fn browser_processes(&self) -> Vec<BrowserProcessKey> {
        self.browser_associations
            .values()
            .map(|association| (association.pid, association.bundle_id))
            .collect()
    }

    fn observe_browser_calls(
        &mut self,
        now: Instant,
        candidate: Option<BrowserCallCandidate>,
        mic_by_process: &HashMap<BrowserProcessKey, Option<bool>>,
    ) -> BrowserCallUpdates {
        let front_candidate = candidate;
        let candidate = candidate.filter(|candidate| {
            mic_by_process
                .get(&(candidate.pid, candidate.bundle_id))
                .copied()
                .flatten()
                == Some(true)
        });
        let associated_processes: HashSet<BrowserProcessKey> =
            self.browser_processes().into_iter().collect();
        // Forget processes no longer sampled. An off reading only marks a
        // turn-on when the process was read on every poll since and it is
        // recent enough; a gap or an unreadable sample hides the transition.
        self.browser_mic_started_on.retain(|key, _| {
            mic_by_process.contains_key(key) || associated_processes.contains(key)
        });
        self.browser_mic_off_at.retain(|key, (off_at, _)| {
            matches!(mic_by_process.get(key), Some(Some(_)))
                && now.saturating_duration_since(*off_at) <= BROWSER_MIC_START_WINDOW
        });
        self.browser_mic_read_at
            .retain(|_, read_at| now.saturating_duration_since(*read_at) <= CALL_END);
        let recently_read: HashSet<BrowserProcessKey> =
            self.browser_mic_read_at.keys().copied().collect();
        for (key, mic) in mic_by_process {
            if mic.is_some() || self.browser_mic_read_at.contains_key(key) {
                self.browser_mic_read_at.insert(*key, now);
            }
        }
        for (key, mic) in mic_by_process {
            match mic {
                Some(false) => {
                    let front = front_candidate
                        .filter(|candidate| (candidate.pid, candidate.bundle_id) == *key)
                        .map(|candidate| candidate.platform);
                    self.browser_mic_off_at.insert(*key, (now, front));
                    // A brief off reading during a call keeps the call's
                    // origin. Once the microphone has been off for the whole
                    // drop grace, the next turn-on may start a new call, in
                    // this tab or another one.
                    if !self.browser_mic_drop_in_grace(*key, now) {
                        self.browser_mic_started_on.remove(key);
                    }
                }
                Some(true) if !self.browser_mic_started_on.contains_key(key) => {
                    // Only a turn-on seen right after an off reading has a known
                    // origin: the call site that was in front both for that off
                    // reading and now. The browser shares one microphone across
                    // its tabs, so a tab fronted between the two samples did not
                    // necessarily start it.
                    let off_front = self
                        .browser_mic_off_at
                        .get(key)
                        .filter(|(off_at, _)| {
                            now.saturating_duration_since(*off_at) <= BROWSER_MIC_START_WINDOW
                        })
                        .and_then(|(_, front)| *front);
                    let front = candidate
                        .filter(|candidate| (candidate.pid, candidate.bundle_id) == *key)
                        .map(|candidate| candidate.platform);
                    if front.is_none() && off_front.is_some() {
                        // No call site of this browser is in front yet: keep
                        // the origin open while the off reading is recent.
                        continue;
                    }
                    let first_reading_in_front = front.filter(|front| {
                        !recently_read.contains(key)
                            && !self.browser_call_running(key.1, front, now, mic_by_process)
                    });
                    let origin = front
                        .filter(|front| off_front == Some(*front))
                        .or(first_reading_in_front);
                    self.browser_mic_started_on.insert(*key, origin);
                }
                _ => {}
            }
        }
        // A call site whose association already exists keeps it; a new one
        // needs the microphone to have turned on while that site was in front.
        let candidate = candidate.filter(|candidate| {
            self.browser_associations
                .get(candidate.platform)
                .is_some_and(|association| {
                    association.pid == candidate.pid && association.bundle_id == candidate.bundle_id
                })
                || self
                    .browser_mic_started_on
                    .get(&(candidate.pid, candidate.bundle_id))
                    == Some(&Some(candidate.platform))
        });
        let mut replaced = Vec::new();
        if let Some(candidate) = candidate {
            // A new call in another tab of the same browser ends the previous
            // one: the browser has one microphone for all its tabs.
            self.browser_associations.retain(|platform, association| {
                let keep = *platform == candidate.platform
                    || association.pid != candidate.pid
                    || association.bundle_id != candidate.bundle_id;
                if !keep {
                    replaced.push(*platform);
                }
                keep
            });
            let association = self
                .browser_associations
                .entry(candidate.platform)
                .or_insert_with(|| BrowserCallAssociation {
                    pid: candidate.pid,
                    bundle_id: candidate.bundle_id,
                    platform: candidate.platform,
                    evidence: CallEvidence::default(),
                });
            if association.pid != candidate.pid || association.bundle_id != candidate.bundle_id {
                // The same call site in another browser process: the previous
                // call ends, so its session is cleaned up.
                replaced.push(candidate.platform);
                *association = BrowserCallAssociation {
                    pid: candidate.pid,
                    bundle_id: candidate.bundle_id,
                    platform: candidate.platform,
                    evidence: CallEvidence::default(),
                };
            }
        }

        let mut updates = BrowserCallUpdates {
            ended_platforms: replaced,
            ..BrowserCallUpdates::default()
        };
        let mut expired = Vec::new();
        let mut ended_processes = Vec::new();
        let mut unreadable_processes = Vec::new();
        for (platform, association) in &mut self.browser_associations {
            let key = (association.pid, association.bundle_id);
            let mic = mic_by_process.get(&key).copied().flatten();
            association.evidence.observe(now, mic, false);

            if association.evidence.take_call_ended() {
                updates.ended_platforms.push(*platform);
                expired.push(*platform);
                continue;
            }
            if association.evidence.take_mic_abstained() {
                updates.abstained_platforms.push(*platform);
                expired.push(*platform);
                if mic.is_none() {
                    unreadable_processes.push(key);
                }
                continue;
            }
            if mic != Some(true) && !association.evidence.mic_is_authoritative(now) {
                expired.push(*platform);
                if mic.is_none() {
                    unreadable_processes.push(key);
                }
                continue;
            }
            if association.evidence.classify(now, mic, false) == CallState::Live {
                updates.live_platforms.push(association.platform);
                updates
                    .live_browser_bundle_ids
                    .insert(association.platform, association.bundle_id);
            }
        }
        for platform in expired {
            if let Some(association) = self.browser_associations.remove(platform) {
                ended_processes.push((association.pid, association.bundle_id));
            }
        }
        // The call is over: the next turn-on of this microphone gets a fresh
        // origin from whichever call site is in front at that moment.
        for key in ended_processes {
            self.browser_mic_started_on.remove(&key);
        }
        // An association lost to unreadable microphone samples also forgets
        // where that microphone started: the next call from this browser
        // needs a fresh off-to-on transition with its site in front.
        for key in unreadable_processes {
            self.forget_browser_mic_origin(key, now);
        }
        updates
    }

    /// Whether this browser process has a call whose microphone has not yet
    /// been off for the whole drop grace.
    fn browser_mic_drop_in_grace(&self, key: BrowserProcessKey, now: Instant) -> bool {
        self.browser_associations.values().any(|association| {
            (association.pid, association.bundle_id) == key
                && association.evidence.mic_drop_in_grace(now)
        })
    }

    fn browser_call_running(
        &self,
        bundle_id: &str,
        platform: &str,
        now: Instant,
        mic_by_process: &HashMap<BrowserProcessKey, Option<bool>>,
    ) -> bool {
        self.browser_associations.values().any(|association| {
            let mic = mic_by_process
                .get(&(association.pid, association.bundle_id))
                .copied()
                .flatten();
            (association.bundle_id == bundle_id || association.platform == platform)
                && (mic != Some(false) || association.evidence.mic_drop_in_grace(now))
        })
    }

    fn forget_browser_mic_origin(&mut self, key: BrowserProcessKey, now: Instant) {
        self.browser_mic_started_on.remove(&key);
        self.browser_mic_off_at.remove(&key);
        self.browser_mic_read_at.insert(key, now);
    }
}

#[cfg(not(feature = "tauri-host"))]
#[derive(Default)]
pub(crate) struct DetectionEngine {
    inner: AdhocMeetingsWatcherInner,
}

#[cfg(not(feature = "tauri-host"))]
impl DetectionEngine {
    pub(crate) fn observe_native(
        &mut self,
        now: Instant,
        platform: &str,
        mic: Option<bool>,
        frontmost: bool,
    ) -> Option<String> {
        let now_ts = chrono::Utc::now().timestamp();
        self.inner.retain_live_cooldowns(now_ts);
        let evidence = self.inner.evidence.entry(platform.to_string()).or_default();
        evidence.observe(now, mic, frontmost);
        let call_state = evidence.classify(now, mic, frontmost);
        let ended = evidence.take_call_ended();
        let abstained = evidence.take_mic_abstained();
        let mic_live = evidence.mic_live(now, mic);
        let authoritative = evidence.mic_is_authoritative(now);
        if ended {
            self.inner.end_call_session(platform);
        }
        if abstained || (!mic_live && !frontmost && !authoritative) {
            self.inner.session_notified.remove(platform);
        }
        if call_state == CallState::Live && !self.inner.is_suppressed(platform, now_ts) {
            self.inner.note_prompted(platform, now_ts);
            return Some(platform.to_string());
        }
        None
    }

    #[cfg(target_os = "macos")]
    pub(crate) fn sample(&mut self, now: Instant) -> Vec<serde_json::Value> {
        let (context, _) = crate::accessibility::macos::active_window_context_with_pid_impl();
        let front = context.bundle_id.as_deref();
        let front_platform = front
            .and_then(match_vc_bundle)
            .map(|(platform, _)| platform);
        let candidate = active_browser_candidate(front);
        let mut events = Vec::new();
        for (platform, _) in platform_titles() {
            let mic =
                crate::call_activity::call_app_uses_microphone(&bundles_for_platform(platform));
            if let Some(platform) =
                self.observe_native(now, platform, mic, front_platform == Some(platform))
            {
                events.push(detection_event(&platform, DetectionEvidence::Strong, None));
            }
        }
        let mut processes = self.inner.browser_processes();
        if let Some(candidate) = candidate {
            processes.push((candidate.pid, candidate.bundle_id));
        }
        processes.sort_unstable();
        processes.dedup();
        let microphones = processes
            .into_iter()
            .map(|(pid, bundle)| {
                (
                    (pid, bundle),
                    crate::call_activity::call_process_uses_microphone(pid, bundle),
                )
            })
            .collect();
        let updates = self
            .inner
            .observe_browser_calls(now, candidate, &microphones);
        for platform in updates.ended_platforms {
            self.inner.end_call_session(platform);
        }
        for platform in updates.abstained_platforms {
            self.inner.session_notified.remove(platform);
        }
        let now_ts = chrono::Utc::now().timestamp();
        for platform in updates.live_platforms {
            if !self.inner.is_suppressed(platform, now_ts) {
                self.inner.note_prompted(platform, now_ts);
                events.push(detection_event(
                    platform,
                    DetectionEvidence::BrowserProcessOnly,
                    updates
                        .live_browser_bundle_ids
                        .get(platform)
                        .copied(),
                ));
            }
        }
        events
    }
}

#[cfg(feature = "tauri-host")]
pub fn refresh_dismissal_suppression(app: &AppHandle, platform: &str) -> Result<(), String> {
    let platform = platform.trim().to_lowercase();
    if platform.is_empty() {
        return Ok(());
    }
    let state = app
        .try_state::<AdhocMeetingsWatcherState>()
        .ok_or_else(|| "no AdhocMeetingsWatcherState".to_string())?;
    let mut g = state.inner.lock().map_err(|e| e.to_string())?;
    g.note_dismissed(&platform, chrono::Utc::now().timestamp());
    Ok(())
}

#[cfg(feature = "tauri-host")]
pub fn spawn_watcher(app: AppHandle) {
    use std::sync::OnceLock;
    static STARTED: OnceLock<()> = OnceLock::new();
    if STARTED.set(()).is_err() {
        return;
    }
    tauri::async_runtime::spawn(async move {
        run_watcher(app).await;
    });
}

#[cfg(feature = "tauri-host")]
async fn run_watcher(app: AppHandle) {
    let mut interval = tokio::time::interval(Duration::from_secs(POLL_SECS));
    interval.tick().await;
    let client = match reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .build()
    {
        Ok(c) => c,
        Err(err) => {
            eprintln!("[clips-tray] adhoc_meetings_watcher: reqwest build failed: {err}");
            return;
        }
    };
    loop {
        interval.tick().await;
        if let Err(err) = tick_once(&app, &client).await {
            eprintln!("[clips-tray] adhoc_meetings_watcher tick failed: {err}");
        }
    }
}

fn match_vc_bundle(bundle: &str) -> Option<(&'static str, &'static str)> {
    STRONG_VC_BUNDLES
        .iter()
        .find(|(id, _, _)| *id == bundle)
        .map(|(_, platform, title)| (*platform, *title))
}

fn platform_titles() -> Vec<(&'static str, &'static str)> {
    let mut out: Vec<(&'static str, &'static str)> = Vec::new();
    for (_, platform, title) in STRONG_VC_BUNDLES {
        if !out.iter().any(|(known, _)| known == platform) {
            out.push((*platform, *title));
        }
    }
    out
}

fn bundles_for_platform(platform: &str) -> Vec<String> {
    STRONG_VC_BUNDLES
        .iter()
        .filter(|(_, candidate, _)| *candidate == platform)
        .map(|(bundle_id, _, _)| bundle_id.to_lowercase())
        .collect()
}

fn platform_for_browser_host(host: &str) -> Option<&'static str> {
    let host = host.trim_end_matches('.').to_ascii_lowercase();
    match host.as_str() {
        "meet.google.com" => Some("meet"),
        "teams.microsoft.com" | "teams.live.com" => Some("teams"),
        _ if is_provider_host(&host, "zoom.us")
            || is_provider_host(&host, "zoom.com")
            || is_provider_host(&host, "zoomgov.com") =>
        {
            Some("zoom")
        }
        _ if is_provider_host(&host, "webex.com") || is_provider_host(&host, "webex.us") => {
            Some("webex")
        }
        _ => None,
    }
}

fn is_provider_host(host: &str, domain: &str) -> bool {
    host == domain || host.ends_with(&format!(".{domain}"))
}

fn platform_for_browser_url(url: &str) -> Option<&'static str> {
    let url = url::Url::parse(url).ok()?;
    if url.scheme() != "https"
        || !url.username().is_empty()
        || url.password().is_some()
        || url.port().is_some()
    {
        return None;
    }
    platform_for_browser_host(url.host_str()?)
}

#[cfg(target_os = "macos")]
fn active_browser_candidate(frontmost_bundle_id: Option<&str>) -> Option<BrowserCallCandidate> {
    let bundle_id = crate::call_activity::supported_browser_bundle_id(frontmost_bundle_id?)?;
    let (context, pid) = crate::accessibility::macos::active_window_context_with_pid_impl();
    let pid = pid?;
    if !context
        .bundle_id
        .as_deref()
        .is_some_and(|owner| owner.eq_ignore_ascii_case(bundle_id))
    {
        return None;
    }
    let fingerprint = crate::accessibility::macos::semantic_fingerprint_for_pid_impl(pid)?;
    let url = fingerprint.document?.url?;
    Some(BrowserCallCandidate {
        pid,
        bundle_id,
        platform: platform_for_browser_url(&url)?,
    })
}

#[cfg(feature = "tauri-host")]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct AdhocNotificationPlan {
    show_widget: bool,
    auto_start: bool,
}

#[cfg(feature = "tauri-host")]
fn adhoc_notification_plan(config: &crate::config::FeatureConfig) -> AdhocNotificationPlan {
    let auto_start = config.meeting_transcription_mode == MeetingTranscriptionMode::Auto;
    AdhocNotificationPlan {
        show_widget: config.show_meeting_widget_enabled
            || config.meeting_transcription_mode == MeetingTranscriptionMode::Ask
            || auto_start,
        auto_start,
    }
}

#[cfg(feature = "tauri-host")]
fn adhoc_notification_plan_for_evidence(
    config: &crate::config::FeatureConfig,
    browser_process_mic_only: bool,
) -> AdhocNotificationPlan {
    let plan = adhoc_notification_plan(config);
    // Auto mode must ask before recording a candidate identified only by the
    // focused URL.
    if !DetectionEvidence::for_browser_candidate(browser_process_mic_only).allows_auto_start()
        && plan.auto_start
    {
        AdhocNotificationPlan {
            show_widget: true,
            auto_start: false,
        }
    } else {
        plan
    }
}

#[cfg(feature = "tauri-host")]
async fn tick_once(app: &AppHandle, client: &reqwest::Client) -> Result<(), String> {
    let config = feature_config(app);
    if !config.meetings_enabled {
        reset_evidence(app);
        return Ok(());
    }

    let meetings_state = app
        .try_state::<MeetingsWatcherState>()
        .ok_or_else(|| "no MeetingsWatcherState".to_string())?;
    if !meetings_state.lab_enabled()? {
        reset_evidence(app);
        return Ok(());
    }

    #[cfg(not(target_os = "macos"))]
    {
        let _ = (app, client);
        return Ok(());
    }

    #[cfg(target_os = "macos")]
    {
        tick_macos(app, client, &config).await
    }
}

#[cfg(all(feature = "tauri-host", target_os = "macos"))]
async fn tick_macos(
    app: &AppHandle,
    client: &reqwest::Client,
    config: &crate::config::FeatureConfig,
) -> Result<(), String> {
    if crate::util::is_meeting_active(app) {
        reset_evidence(app);
        return Ok(());
    }

    if config.meeting_transcription_mode == MeetingTranscriptionMode::Manual
        && !config.show_meeting_widget_enabled
    {
        reset_evidence(app);
        return Ok(());
    }

    let front = crate::util::frontmost_bundle_id();
    let front_platform = front.as_deref().and_then(match_vc_bundle).map(|(p, _)| p);
    let browser_candidate = active_browser_candidate(front.as_deref());
    let now = Instant::now();
    let now_ts = chrono::Utc::now().timestamp();

    let mut browser_processes = {
        let state = app
            .try_state::<AdhocMeetingsWatcherState>()
            .ok_or_else(|| "no AdhocMeetingsWatcherState".to_string())?;
        let g = state.inner.lock().map_err(|e| e.to_string())?;
        g.browser_processes()
    };
    if let Some(candidate) = browser_candidate {
        browser_processes.push((candidate.pid, candidate.bundle_id));
    }
    browser_processes.sort_unstable();
    browser_processes.dedup();
    let browser_mic_by_process: HashMap<BrowserProcessKey, Option<bool>> = browser_processes
        .into_iter()
        .map(|(pid, bundle_id)| {
            let mic = crate::call_activity::call_process_uses_microphone(pid, bundle_id);
            ((pid, bundle_id), mic)
        })
        .collect();

    let mut confirmed: Option<(&'static str, &'static str, Option<&'static str>)> = None;
    let mut deferred: Vec<&'static str> = Vec::new();
    for (platform, fallback) in platform_titles() {
        let mic = crate::call_activity::call_app_uses_microphone(&bundles_for_platform(platform));
        let frontmost = front_platform == Some(platform);

        let state = app
            .try_state::<AdhocMeetingsWatcherState>()
            .ok_or_else(|| "no AdhocMeetingsWatcherState".to_string())?;
        let mut g = state.inner.lock().map_err(|e| e.to_string())?;
        g.retain_live_cooldowns(now_ts);

        let (call_state, call_ended, mic_abstained, mic_live, mic_authoritative) = {
            let evidence = g.evidence.entry(platform.to_string()).or_default();
            evidence.observe(now, mic, frontmost);
            (
                evidence.classify(now, mic, frontmost),
                evidence.take_call_ended(),
                evidence.take_mic_abstained(),
                evidence.mic_live(now, mic),
                evidence.mic_is_authoritative(now),
            )
        };

        if call_ended {
            g.end_call_session(platform);
        }
        if !mic_live && !frontmost && !mic_authoritative {
            g.session_notified.remove(platform);
        }
        if mic_abstained {
            g.session_notified.remove(platform);
        }

        if call_state == CallState::Live && !g.is_suppressed(platform, now_ts) {
            if confirmed.is_none() {
                confirmed = Some((platform, fallback, None));
            } else {
                deferred.push(platform);
            }
        }
    }

    let browser_confirmed = {
        let state = app
            .try_state::<AdhocMeetingsWatcherState>()
            .ok_or_else(|| "no AdhocMeetingsWatcherState".to_string())?;
        let mut g = state.inner.lock().map_err(|e| e.to_string())?;
        g.retain_live_cooldowns(now_ts);
        let updates = g.observe_browser_calls(now, browser_candidate, &browser_mic_by_process);
        for platform in &updates.ended_platforms {
            g.end_call_session(platform);
        }
        for platform in &updates.abstained_platforms {
            g.session_notified.remove(*platform);
        }
        updates
            .live_platforms
            .into_iter()
            .filter(|platform| !g.is_suppressed(platform, now_ts))
            .filter_map(|platform| {
                BROWSER_PLATFORM_TITLES
                    .iter()
                    .find(|(known, _)| *known == platform)
                    .map(|(_, title)| {
                        (
                            platform,
                            *title,
                            updates.live_browser_bundle_ids.get(platform).copied(),
                        )
                    })
            })
            .collect::<Vec<_>>()
    };
    for (platform, title, browser_bundle_id) in browser_confirmed {
        if confirmed.is_none() {
            confirmed = Some((platform, title, browser_bundle_id));
        } else {
            deferred.push(platform);
        }
    }

    let Some((platform, fallback_title, browser_bundle_id)) = confirmed else {
        return Ok(());
    };

    if let Some(state) = app.try_state::<MeetingsWatcherState>() {
        if state.recent_calendar_notify(platform, CALENDAR_SOFT_GUARD_SECS) {
            dlog!(
                "[clips-tray] adhoc skip: recent calendar notify for {}",
                platform
            );
            if let Some(adhoc) = app.try_state::<AdhocMeetingsWatcherState>() {
                if let Ok(mut g) = adhoc.inner.lock() {
                    g.note_prompted(platform, now_ts);
                }
            }
            return Ok(());
        }
    }

    let meetings_state = app
        .try_state::<MeetingsWatcherState>()
        .ok_or_else(|| "no MeetingsWatcherState".to_string())?;
    let session = meetings_state.session_snapshot();
    let credentials: SessionCredentials =
        (session.session_cookie.clone(), session.auth_token.clone());
    if !meetings_state.should_poll(Poller::AdhocMeetings, &credentials, now) {
        return Ok(());
    }

    let reconcile_since = {
        let state = app
            .try_state::<AdhocMeetingsWatcherState>()
            .ok_or_else(|| "no AdhocMeetingsWatcherState".to_string())?;
        let mut g = state.inner.lock().map_err(|e| e.to_string())?;
        g.note_prompted(platform, now_ts);
        g.create_doubt_since(platform)
    };

    dlog!(
        "[clips-tray] adhoc call confirmed for {} — creating meeting",
        platform
    );

    let meeting = match create_adhoc_meeting(app, client, &session, platform, reconcile_since).await
    {
        Ok(meeting) => {
            meetings_state.note_authorized(Poller::AdhocMeetings, &credentials);
            meeting
        }
        Err(failure) => {
            if matches!(failure, CreateFailure::Unauthorized(_)) {
                meetings_state.note_unauthorized(
                    Poller::AdhocMeetings,
                    credentials,
                    Duration::from_secs(CREATE_RETRY_BACKOFF_SECS as u64),
                    now,
                );
            }
            if let Some(state) = app.try_state::<AdhocMeetingsWatcherState>() {
                if let Ok(mut g) = state.inner.lock() {
                    g.note_create_failed(platform, now_ts, failure.is_ambiguous());
                }
            }
            return Err(failure.message().to_string());
        }
    };

    if !deferred.is_empty() {
        if let Some(state) = app.try_state::<AdhocMeetingsWatcherState>() {
            if let Ok(mut g) = state.inner.lock() {
                g.defer_secondary_candidates(&deferred);
            }
        }
    }

    {
        let state = app
            .try_state::<AdhocMeetingsWatcherState>()
            .ok_or_else(|| "no AdhocMeetingsWatcherState".to_string())?;
        let mut g = state.inner.lock().map_err(|e| e.to_string())?;
        g.note_create_resolved(platform);
    }

    let AdhocNotificationPlan {
        show_widget,
        auto_start,
    } = adhoc_notification_plan_for_evidence(config, browser_bundle_id.is_some());

    // Awaited, not spawned. `meetings:hide-notification` is dropped by the
    // overlay unless it already holds the matching payload, so auto-start
    // emitting first would race the card into existence *after* the only event
    // that clears it — leaving a "Take notes?" prompt stuck over a meeting that
    // is already recording. Installing the payload before startup is announced
    // makes that ordering impossible rather than unlikely.
    if show_widget {
        let title = meeting
            .title
            .clone()
            .unwrap_or_else(|| fallback_title.to_string());
        let notify_platform = meeting
            .platform
            .clone()
            .unwrap_or_else(|| platform.to_string());
        let scheduled_start = meeting
            .scheduled_start
            .clone()
            .or_else(|| Some(chrono::Utc::now().to_rfc3339()));
        if let Err(err) = crate::notifications::notify_meeting_starting(
            app.clone(),
            meeting.id.clone(),
            title,
            0,
            meeting.join_url.clone(),
            scheduled_start,
            meeting.scheduled_end.clone(),
            Some(notify_platform),
            Some(auto_start),
            meeting.source.clone().or_else(|| Some("adhoc".to_string())),
            browser_bundle_id.map(str::to_string),
        )
        .await
        {
            dlog!(
                "[clips-tray] adhoc notification failed for {}: {}",
                meeting.id,
                err
            );
        }
    }

    if auto_start {
        let _ = app.emit(
            "meetings:start-transcription",
            serde_json::json!({
                "meetingId": meeting.id,
                "joinUrl": meeting.join_url,
                "platform": platform,
                "browserBundleId": browser_bundle_id,
                "reason": "adhoc-auto",
                "scheduledStart": meeting.scheduled_start,
            }),
        );
    }

    Ok(())
}

#[cfg(all(test, feature = "tauri-host"))]
mod tests {
    use super::*;

    #[test]
    fn forbidden_responses_are_auth_rejections() {
        assert!(is_auth_rejection(reqwest::StatusCode::UNAUTHORIZED));
        assert!(is_auth_rejection(reqwest::StatusCode::FORBIDDEN));
        assert!(!is_auth_rejection(reqwest::StatusCode::NOT_FOUND));
    }

    fn config_with(
        mode: MeetingTranscriptionMode,
        show_meeting_widget_enabled: bool,
    ) -> crate::config::FeatureConfig {
        crate::config::FeatureConfig {
            meeting_transcription_mode: mode,
            show_meeting_widget_enabled,
            ..Default::default()
        }
    }

    #[test]
    fn platform_bundles_do_not_vouch_for_each_other() {
        let zoom = bundles_for_platform("zoom");
        assert!(zoom.contains(&"us.zoom.xos".to_string()));
        assert!(zoom.contains(&"us.zoom.zoomclips".to_string()));
        assert!(!zoom.iter().any(|id| id.contains("teams")));

        let teams = bundles_for_platform("teams");
        assert!(teams.contains(&"com.microsoft.teams2".to_string()));
        assert!(!teams.iter().any(|id| id.contains("zoom")));

        assert!(bundles_for_platform("webex").is_empty());
    }

    #[test]
    fn browser_meeting_hosts_require_an_exact_provider_domain() {
        for (url, platform) in [
            ("https://meet.google.com/abc-defg-hij", "meet"),
            ("https://teams.microsoft.com/v2/", "teams"),
            ("https://teams.live.com/meet/123", "teams"),
            ("https://zoom.us/wc/123/join", "zoom"),
            ("https://us02web.zoom.us/j/123", "zoom"),
            ("https://customer.webex.com/meet/alex", "webex"),
            ("https://webex.us/meet/alex", "webex"),
        ] {
            assert_eq!(platform_for_browser_url(url), Some(platform), "{url}");
        }

        for url in [
            "http://meet.google.com/abc-defg-hij",
            "https://meet.google.com.attacker.test/abc-defg-hij",
            "https://teams.microsoft.com.attacker.test/meet/123",
            "https://zoom.us.attacker.test/j/123",
            "https://notzoom.us/j/123",
            "https://webex.com.attacker.test/meet/alex",
            "https://webex.com:8443/meet/alex",
            "not a url",
        ] {
            assert_eq!(platform_for_browser_url(url), None, "{url}");
        }
    }

    fn browser_mic(pid: i32, state: Option<bool>) -> HashMap<BrowserProcessKey, Option<bool>> {
        HashMap::from([((pid, "com.google.chrome"), state)])
    }

    /// The call-site tab was in front with the microphone off just before
    /// `at`, as it is right before someone joins.
    fn saw_mic_off(
        state: &mut AdhocMeetingsWatcherInner,
        candidate: BrowserCallCandidate,
        at: Instant,
    ) {
        let before = at.checked_sub(Duration::from_secs(POLL_SECS)).unwrap_or(at);
        state.observe_browser_calls(
            before,
            Some(candidate),
            &browser_mic(candidate.pid, Some(false)),
        );
    }

    #[test]
    fn a_browser_microphone_without_a_matched_meeting_host_is_not_associated() {
        let now = Instant::now();
        let mut state = AdhocMeetingsWatcherInner::default();
        let mic = browser_mic(1234, Some(true));

        let updates = state.observe_browser_calls(now, None, &mic);

        assert!(state.browser_associations.is_empty());
        assert!(updates.live_platforms.is_empty());
    }

    #[test]
    fn a_different_browser_process_cannot_supply_candidate_microphone_evidence() {
        let now = Instant::now();
        let candidate = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let other_process_mic = browser_mic(5678, Some(true));
        let unknown_candidate_mic = browser_mic(candidate.pid, None);
        let mut state = AdhocMeetingsWatcherInner::default();

        state.observe_browser_calls(now, Some(candidate), &other_process_mic);
        state.observe_browser_calls(now, Some(candidate), &unknown_candidate_mic);

        assert!(state.browser_associations.is_empty());
    }

    #[test]
    fn a_different_browser_process_cannot_keep_an_association_alive() {
        let start = Instant::now();
        let candidate = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let own_mic = browser_mic(candidate.pid, Some(true));
        let mut state = AdhocMeetingsWatcherInner::default();

        saw_mic_off(&mut state, candidate, start);
        state.observe_browser_calls(start, Some(candidate), &own_mic);
        state.observe_browser_calls(start + Duration::from_secs(2), None, &own_mic);
        state.observe_browser_calls(start + Duration::from_secs(4), None, &own_mic);

        let foreign_process_mic = HashMap::from([
            ((candidate.pid, candidate.bundle_id), Some(false)),
            ((5678, candidate.bundle_id), Some(true)),
        ]);
        state.observe_browser_calls(start + Duration::from_secs(5), None, &foreign_process_mic);
        let ended = state.observe_browser_calls(
            start + Duration::from_secs(5) + CALL_END,
            None,
            &foreign_process_mic,
        );

        assert_eq!(ended.ended_platforms, vec!["meet"]);
        assert!(state.browser_associations.is_empty());
    }

    #[test]
    fn browser_association_survives_app_switch_while_its_mic_is_active() {
        let start = Instant::now();
        let candidate = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let mic = browser_mic(candidate.pid, Some(true));
        let mut state = AdhocMeetingsWatcherInner::default();

        saw_mic_off(&mut state, candidate, start);
        let first = state.observe_browser_calls(start, Some(candidate), &mic);
        assert!(first.live_platforms.is_empty());
        assert_eq!(state.browser_associations["meet"].pid, candidate.pid);

        let second = state.observe_browser_calls(start + Duration::from_secs(2), None, &mic);
        assert!(second.live_platforms.is_empty());
        assert!(state.browser_associations.contains_key("meet"));

        let third = state.observe_browser_calls(start + Duration::from_secs(4), None, &mic);
        assert_eq!(third.live_platforms, vec!["meet"]);
        assert_eq!(
            third.live_browser_bundle_ids.get("meet"),
            Some(&candidate.bundle_id)
        );
        assert_eq!(state.browser_associations["meet"].pid, candidate.pid);

        let mic_stopped = browser_mic(candidate.pid, Some(false));
        let still_active =
            state.observe_browser_calls(start + Duration::from_secs(5), None, &mic_stopped);
        assert!(still_active.ended_platforms.is_empty());
        assert!(state.browser_associations.contains_key("meet"));

        let ended = state.observe_browser_calls(
            start + Duration::from_secs(5) + CALL_END,
            None,
            &mic_stopped,
        );
        assert_eq!(ended.ended_platforms, vec!["meet"]);
        assert!(state.browser_associations.is_empty());
    }

    #[test]
    fn another_call_site_tab_during_a_call_keeps_the_original_call() {
        let start = Instant::now();
        let meet = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let zoom = BrowserCallCandidate {
            platform: "zoom",
            ..meet
        };
        let mic = browser_mic(meet.pid, Some(true));
        let mut state = AdhocMeetingsWatcherInner::default();

        saw_mic_off(&mut state, meet, start);
        state.observe_browser_calls(start, Some(meet), &mic);
        state.observe_browser_calls(start + Duration::from_secs(10), Some(zoom), &mic);

        assert!(state.browser_associations.contains_key("meet"));
        assert!(!state.browser_associations.contains_key("zoom"));

        let updates = state.observe_browser_calls(start + Duration::from_secs(12), None, &mic);
        assert_eq!(updates.live_platforms, vec!["meet"]);
    }

    #[test]
    fn a_brief_mic_drop_with_another_call_site_tab_in_front_keeps_the_original_call() {
        let start = Instant::now();
        let meet = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let zoom = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "zoom",
        };
        let on = browser_mic(meet.pid, Some(true));
        let off = browser_mic(meet.pid, Some(false));
        let mut state = AdhocMeetingsWatcherInner::default();

        saw_mic_off(&mut state, meet, start);
        state.observe_browser_calls(start, Some(meet), &on);
        let live = state.observe_browser_calls(start + Duration::from_secs(4), None, &on);
        assert_eq!(live.live_platforms, vec!["meet"]);

        // One mic-off sample inside the drop grace, then the microphone comes
        // back while a different call-site tab is in front.
        state.observe_browser_calls(start + Duration::from_secs(6), Some(zoom), &off);
        for secs in [8, 10, 12] {
            let updates =
                state.observe_browser_calls(start + Duration::from_secs(secs), Some(zoom), &on);
            assert_eq!(updates.live_platforms, vec!["meet"], "after {secs}s");
        }
        assert!(state.browser_associations.contains_key("meet"));
        assert!(!state.browser_associations.contains_key("zoom"));
    }

    #[test]
    fn after_the_browser_call_ends_another_call_site_tab_can_start_a_call() {
        let start = Instant::now();
        let meet = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let zoom = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "zoom",
        };
        let on = browser_mic(meet.pid, Some(true));
        let off = browser_mic(meet.pid, Some(false));
        let mut state = AdhocMeetingsWatcherInner::default();

        saw_mic_off(&mut state, meet, start);
        state.observe_browser_calls(start, Some(meet), &on);
        state.observe_browser_calls(start + Duration::from_secs(4), None, &on);

        // The microphone stays off until the meet call has ended.
        let mut secs = 6;
        let mut ended = Vec::new();
        while state.browser_associations.contains_key("meet") {
            assert!(
                secs <= 6 + CALL_END.as_secs() + POLL_SECS,
                "meet never ended"
            );
            let updates =
                state.observe_browser_calls(start + Duration::from_secs(secs), Some(zoom), &off);
            ended.extend(updates.ended_platforms);
            secs += POLL_SECS;
        }
        assert_eq!(ended, vec!["meet"]);

        // Now the microphone turns on with the zoom tab in front: a new call.
        state.observe_browser_calls(start + Duration::from_secs(secs), Some(zoom), &on);
        let confirmed =
            state.observe_browser_calls(start + Duration::from_secs(secs + 4), None, &on);
        assert_eq!(confirmed.live_platforms, vec!["zoom"]);
    }

    #[test]
    fn browser_processes_no_longer_sampled_are_forgotten() {
        let start = Instant::now();
        let key = (1234, "com.google.chrome");
        let mut state = AdhocMeetingsWatcherInner::default();

        state.observe_browser_calls(start, None, &browser_mic(key.0, Some(false)));
        state.observe_browser_calls(
            start + Duration::from_secs(2),
            None,
            &browser_mic(key.0, Some(true)),
        );
        assert!(state.browser_mic_off_at.contains_key(&key));
        assert!(state.browser_mic_started_on.contains_key(&key));

        let later = start + BROWSER_MIC_START_WINDOW + Duration::from_secs(1);
        state.observe_browser_calls(later, None, &HashMap::new());
        assert!(state.browser_mic_off_at.is_empty());
        assert!(state.browser_mic_started_on.is_empty());
    }

    #[test]
    fn the_microphone_origin_needs_the_same_call_site_in_front_for_off_and_on() {
        let start = Instant::now();
        let meet = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let zoom = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "zoom",
        };
        let key = (meet.pid, meet.bundle_id);
        let on = browser_mic(meet.pid, Some(true));
        let off = browser_mic(meet.pid, Some(false));

        // Meet in front for the off sample, zoom in front when the mic turns on.
        let mut state = AdhocMeetingsWatcherInner::default();
        state.observe_browser_calls(start, Some(meet), &off);
        state.observe_browser_calls(start + Duration::from_secs(2), Some(zoom), &on);
        assert_eq!(state.browser_mic_started_on.get(&key), Some(&None));
        for secs in [4, 6, 20, 40] {
            let updates =
                state.observe_browser_calls(start + Duration::from_secs(secs), Some(zoom), &on);
            assert!(updates.live_platforms.is_empty(), "after {secs}s");
        }
        assert!(state.browser_associations.is_empty());

        // The same call site in front for both samples is the origin.
        let mut state = AdhocMeetingsWatcherInner::default();
        state.observe_browser_calls(start, Some(zoom), &off);
        state.observe_browser_calls(start + Duration::from_secs(2), Some(zoom), &on);
        assert_eq!(state.browser_mic_started_on.get(&key), Some(&Some("zoom")));
        let confirmed = state.observe_browser_calls(start + Duration::from_secs(6), None, &on);
        assert_eq!(confirmed.live_platforms, vec!["zoom"]);
    }

    #[test]
    fn a_new_call_in_another_tab_after_the_mic_drop_grace_ends_the_previous_call() {
        let start = Instant::now();
        let meet = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let zoom = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "zoom",
        };
        let on = browser_mic(meet.pid, Some(true));
        let off = browser_mic(meet.pid, Some(false));
        let mut state = AdhocMeetingsWatcherInner::default();

        saw_mic_off(&mut state, meet, start);
        state.observe_browser_calls(start, Some(meet), &on);
        let live = state.observe_browser_calls(start + Duration::from_secs(4), None, &on);
        assert_eq!(live.live_platforms, vec!["meet"]);

        // The meet call hangs up; the microphone stays off past the drop
        // grace but well inside the call-end threshold.
        for secs in [6, 8, 10, 12, 14, 16] {
            let updates =
                state.observe_browser_calls(start + Duration::from_secs(secs), Some(meet), &off);
            assert!(updates.ended_platforms.is_empty(), "after {secs}s");
        }
        assert!(Duration::from_secs(18 - 6) < CALL_END);
        state.observe_browser_calls(start + Duration::from_secs(18), Some(zoom), &off);

        // A new call starts in the zoom tab: it replaces the meet call.
        let replaced =
            state.observe_browser_calls(start + Duration::from_secs(20), Some(zoom), &on);
        assert_eq!(replaced.ended_platforms, vec!["meet"]);
        assert!(!state.browser_associations.contains_key("meet"));
        let confirmed = state.observe_browser_calls(start + Duration::from_secs(24), None, &on);
        assert_eq!(confirmed.live_platforms, vec!["zoom"]);
    }

    #[test]
    fn an_off_reading_before_an_unsampled_gap_does_not_mark_a_turn_on() {
        let start = Instant::now();
        let meet = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let key = (meet.pid, meet.bundle_id);
        let on = browser_mic(meet.pid, Some(true));
        let mut state = AdhocMeetingsWatcherInner::default();

        state.observe_browser_calls(start, Some(meet), &browser_mic(meet.pid, Some(false)));
        // The browser is not sampled for one poll; when it is back, its
        // microphone is already on.
        state.observe_browser_calls(start + Duration::from_secs(2), None, &HashMap::new());
        assert!(!state.browser_mic_off_at.contains_key(&key));
        for secs in [4, 6, 8, 20] {
            let updates =
                state.observe_browser_calls(start + Duration::from_secs(secs), Some(meet), &on);
            assert!(updates.live_platforms.is_empty(), "after {secs}s");
        }
        assert!(state.browser_associations.is_empty());
    }

    #[test]
    fn a_turn_on_seen_before_its_call_site_is_in_front_can_still_find_its_origin() {
        let start = Instant::now();
        let meet = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let key = (meet.pid, meet.bundle_id);
        let on = browser_mic(meet.pid, Some(true));
        let mut state = AdhocMeetingsWatcherInner::default();

        state.observe_browser_calls(start, Some(meet), &browser_mic(meet.pid, Some(false)));
        // The first on sample has no call site in front.
        state.observe_browser_calls(start + Duration::from_secs(2), None, &on);
        assert!(!state.browser_mic_started_on.contains_key(&key));
        // The next one does, while the off reading is still recent.
        state.observe_browser_calls(start + Duration::from_secs(4), Some(meet), &on);
        assert_eq!(state.browser_mic_started_on.get(&key), Some(&Some("meet")));
        let confirmed = state.observe_browser_calls(start + Duration::from_secs(8), None, &on);
        assert_eq!(confirmed.live_platforms, vec!["meet"]);
    }

    #[test]
    fn the_same_call_site_in_another_browser_process_ends_the_previous_call() {
        let start = Instant::now();
        let first = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let second = BrowserCallCandidate {
            pid: 5678,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let mut state = AdhocMeetingsWatcherInner::default();

        saw_mic_off(&mut state, first, start);
        state.observe_browser_calls(start, Some(first), &browser_mic(first.pid, Some(true)));
        let live = state.observe_browser_calls(
            start + Duration::from_secs(4),
            None,
            &browser_mic(first.pid, Some(true)),
        );
        assert_eq!(live.live_platforms, vec!["meet"]);

        // A new meet call starts in another browser process.
        let at = start + Duration::from_secs(10);
        saw_mic_off(&mut state, second, at);
        let updates =
            state.observe_browser_calls(at, Some(second), &browser_mic(second.pid, Some(true)));
        assert_eq!(updates.ended_platforms, vec!["meet"]);
        assert_eq!(state.browser_associations["meet"].pid, second.pid);
    }

    #[test]
    fn a_call_site_tab_brought_to_the_front_while_the_mic_already_runs_is_not_a_call() {
        let start = Instant::now();
        let zoom = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "zoom",
        };
        let mic = browser_mic(zoom.pid, Some(true));
        let mut state = AdhocMeetingsWatcherInner::default();

        state.observe_browser_calls(start, None, &mic);
        for secs in [2, 4, 20, 40] {
            let updates =
                state.observe_browser_calls(start + Duration::from_secs(secs), Some(zoom), &mic);
            assert!(updates.live_platforms.is_empty(), "after {secs}s");
        }
        assert!(state.browser_associations.is_empty());
    }

    #[test]
    fn a_call_site_tab_fronted_after_another_tab_took_the_mic_is_not_a_call() {
        let start = Instant::now();
        let candidate = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "zoom",
        };
        let mut state = AdhocMeetingsWatcherInner::default();

        state.observe_browser_calls(start, None, &browser_mic(candidate.pid, Some(false)));
        // Another tab takes the microphone; then the call site comes to the front.
        let mic = browser_mic(candidate.pid, Some(true));
        state.observe_browser_calls(start + Duration::from_secs(2), None, &mic);
        for secs in [4, 6, 20, 40] {
            let updates = state.observe_browser_calls(
                start + Duration::from_secs(secs),
                Some(candidate),
                &mic,
            );
            assert!(updates.live_platforms.is_empty(), "after {secs}s");
        }
        assert!(state.browser_associations.is_empty());
    }

    #[test]
    fn a_call_site_tab_whose_first_microphone_reading_is_on_is_a_call() {
        let start = Instant::now();
        let meet = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let on = browser_mic(meet.pid, Some(true));
        let mut state = AdhocMeetingsWatcherInner::default();

        state.observe_browser_calls(start, Some(meet), &on);
        assert_eq!(state.browser_associations["meet"].pid, meet.pid);
        let confirmed = state.observe_browser_calls(start + Duration::from_secs(4), None, &on);
        assert_eq!(confirmed.live_platforms, vec!["meet"]);

        let off = browser_mic(meet.pid, Some(false));
        let mut secs = 6;
        while state.browser_associations.contains_key("meet") {
            assert!(
                secs <= 6 + CALL_END.as_secs() + POLL_SECS,
                "meet never ended"
            );
            state.observe_browser_calls(start + Duration::from_secs(secs), None, &off);
            secs += POLL_SECS;
        }

        let next = start + Duration::from_secs(secs) + CALL_END + Duration::from_secs(1);
        state.observe_browser_calls(next, Some(meet), &browser_mic(meet.pid, None));
        state.observe_browser_calls(next + Duration::from_secs(2), Some(meet), &on);
        let confirmed = state.observe_browser_calls(next + Duration::from_secs(6), None, &on);
        assert_eq!(confirmed.live_platforms, vec!["meet"]);
    }

    #[test]
    fn a_first_microphone_reading_that_is_on_does_not_take_over_a_running_browser_call() {
        let start = Instant::now();
        let zoom = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "zoom",
        };
        let meet_in_another_process = BrowserCallCandidate {
            pid: 5678,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let zoom_in_another_browser = BrowserCallCandidate {
            pid: 9012,
            bundle_id: "com.apple.safari",
            platform: "zoom",
        };
        let mut state = AdhocMeetingsWatcherInner::default();

        saw_mic_off(&mut state, zoom, start);
        state.observe_browser_calls(start, Some(zoom), &browser_mic(zoom.pid, Some(true)));

        for (index, candidate) in [meet_in_another_process, zoom_in_another_browser]
            .into_iter()
            .enumerate()
        {
            let at = start + Duration::from_secs(10 + 20 * index as u64);
            let mic = HashMap::from([
                ((zoom.pid, zoom.bundle_id), Some(true)),
                ((candidate.pid, candidate.bundle_id), Some(true)),
            ]);
            for secs in [0, 2, 4, 6] {
                let updates = state.observe_browser_calls(
                    at + Duration::from_secs(secs),
                    Some(candidate),
                    &mic,
                );
                assert!(
                    updates.ended_platforms.is_empty(),
                    "{candidate:?} after {secs}s"
                );
                assert_eq!(
                    updates.live_platforms,
                    vec!["zoom"],
                    "{candidate:?} after {secs}s"
                );
            }
            assert_eq!(state.browser_associations.len(), 1);
            assert_eq!(state.browser_associations["zoom"].pid, zoom.pid);
        }
    }

    #[test]
    fn a_first_reading_that_is_on_replaces_a_browser_call_gone_quiet() {
        let start = Instant::now();
        let chrome_zoom = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "zoom",
        };
        let safari_zoom = BrowserCallCandidate {
            pid: 9012,
            bundle_id: "com.apple.safari",
            platform: "zoom",
        };
        let mut state = AdhocMeetingsWatcherInner::default();

        saw_mic_off(&mut state, chrome_zoom, start);
        let chrome_on = browser_mic(chrome_zoom.pid, Some(true));
        state.observe_browser_calls(start, Some(chrome_zoom), &chrome_on);
        let live = state.observe_browser_calls(start + Duration::from_secs(4), None, &chrome_on);
        assert_eq!(live.live_platforms, vec!["zoom"]);

        let chrome_off = browser_mic(chrome_zoom.pid, Some(false));
        for secs in (6..=16).step_by(2) {
            state.observe_browser_calls(start + Duration::from_secs(secs), None, &chrome_off);
        }
        assert!(Duration::from_secs(18 - 6) < CALL_END);
        let mic = HashMap::from([
            ((chrome_zoom.pid, chrome_zoom.bundle_id), Some(false)),
            ((safari_zoom.pid, safari_zoom.bundle_id), Some(true)),
        ]);
        let replaced =
            state.observe_browser_calls(start + Duration::from_secs(18), Some(safari_zoom), &mic);
        assert_eq!(replaced.ended_platforms, vec!["zoom"]);
        assert_eq!(state.browser_associations["zoom"].pid, safari_zoom.pid);
        let safari_on = HashMap::from([((safari_zoom.pid, safari_zoom.bundle_id), Some(true))]);
        let confirmed =
            state.observe_browser_calls(start + Duration::from_secs(22), None, &safari_on);
        assert_eq!(confirmed.live_platforms, vec!["zoom"]);
    }

    #[test]
    fn a_first_reading_that_is_on_keeps_a_quiet_call_whose_microphone_comes_back() {
        let start = Instant::now();
        let chrome_zoom = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "zoom",
        };
        let safari_zoom = BrowserCallCandidate {
            pid: 9012,
            bundle_id: "com.apple.safari",
            platform: "zoom",
        };
        let mut state = AdhocMeetingsWatcherInner::default();

        saw_mic_off(&mut state, chrome_zoom, start);
        let chrome_on = browser_mic(chrome_zoom.pid, Some(true));
        state.observe_browser_calls(start, Some(chrome_zoom), &chrome_on);
        state.observe_browser_calls(start + Duration::from_secs(4), None, &chrome_on);
        let chrome_off = browser_mic(chrome_zoom.pid, Some(false));
        for secs in (6..=16).step_by(2) {
            state.observe_browser_calls(start + Duration::from_secs(secs), None, &chrome_off);
        }

        let both_on = HashMap::from([
            ((chrome_zoom.pid, chrome_zoom.bundle_id), Some(true)),
            ((safari_zoom.pid, safari_zoom.bundle_id), Some(true)),
        ]);
        for secs in [18, 20, 22, 24] {
            let updates = state.observe_browser_calls(
                start + Duration::from_secs(secs),
                Some(safari_zoom),
                &both_on,
            );
            assert!(updates.ended_platforms.is_empty(), "after {secs}s");
        }
        assert_eq!(state.browser_associations.len(), 1);
        assert_eq!(state.browser_associations["zoom"].pid, chrome_zoom.pid);
    }

    #[test]
    fn an_old_microphone_off_reading_does_not_make_a_running_microphone_a_new_call() {
        let start = Instant::now();
        let zoom = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "zoom",
        };
        let mut state = AdhocMeetingsWatcherInner::default();

        state.observe_browser_calls(start, None, &browser_mic(zoom.pid, Some(false)));
        let later = start + BROWSER_MIC_START_WINDOW + Duration::from_secs(1);
        state.observe_browser_calls(later, Some(zoom), &browser_mic(zoom.pid, Some(true)));

        assert!(state.browser_associations.is_empty());
    }

    #[test]
    fn an_association_lost_to_an_unreadable_microphone_does_not_reuse_its_origin() {
        let start = Instant::now();
        let meet = BrowserCallCandidate {
            pid: 1234,
            bundle_id: "com.google.chrome",
            platform: "meet",
        };
        let key = (meet.pid, meet.bundle_id);
        let on = browser_mic(meet.pid, Some(true));
        let unreadable = browser_mic(meet.pid, None);
        let mut state = AdhocMeetingsWatcherInner::default();

        saw_mic_off(&mut state, meet, start);
        state.observe_browser_calls(start, Some(meet), &on);
        let live = state.observe_browser_calls(start + Duration::from_secs(4), None, &on);
        assert_eq!(live.live_platforms, vec!["meet"]);

        // The microphone stays unreadable long enough to expire the association.
        let unreadable_from = start + Duration::from_secs(6);
        state.observe_browser_calls(unreadable_from, Some(meet), &unreadable);
        let expired = state.observe_browser_calls(
            unreadable_from + MIC_UNREADABLE_GRACE,
            Some(meet),
            &unreadable,
        );
        assert_eq!(expired.abstained_platforms, vec!["meet"]);
        assert!(state.browser_associations.is_empty());
        assert!(!state.browser_mic_started_on.contains_key(&key));
        assert!(!state.browser_mic_off_at.contains_key(&key));

        // Readable again and already on, with the call site in front: the old
        // origin is not reused, so this is not a call.
        let back = unreadable_from + MIC_UNREADABLE_GRACE + Duration::from_secs(2);
        for secs in [0, 2, 4, 20, 40] {
            let updates =
                state.observe_browser_calls(back + Duration::from_secs(secs), Some(meet), &on);
            assert!(updates.live_platforms.is_empty(), "after {secs}s");
        }
        assert!(state.browser_associations.is_empty());

        // A fresh off-to-on transition with the site in front is a call again.
        let fresh = back + Duration::from_secs(42);
        state.observe_browser_calls(fresh, Some(meet), &browser_mic(meet.pid, Some(false)));
        state.observe_browser_calls(fresh + Duration::from_secs(2), Some(meet), &on);
        let confirmed = state.observe_browser_calls(fresh + Duration::from_secs(6), None, &on);
        assert_eq!(confirmed.live_platforms, vec!["meet"]);
    }

    fn ago(now: Instant, secs: u64) -> Instant {
        now.checked_sub(Duration::from_secs(secs)).unwrap_or(now)
    }

    #[test]
    fn every_platform_is_sampled_once() {
        let platforms = platform_titles();
        assert_eq!(platforms.len(), 2);
        assert!(platforms.iter().any(|(p, _)| *p == "zoom"));
        assert!(platforms.iter().any(|(p, _)| *p == "teams"));
    }

    #[test]
    fn a_live_stream_confirms_a_call_from_the_background() {
        let now = Instant::now();
        let evidence = CallEvidence {
            front_since: None,
            mic_since: Some(ago(now, 6)),
            mic_last_true: Some(now),
            ..Default::default()
        };
        assert_eq!(evidence.classify(now, Some(true), false), CallState::Live);
    }

    #[test]
    fn a_live_stream_still_debounces() {
        let now = Instant::now();
        let evidence = CallEvidence {
            front_since: None,
            mic_since: Some(ago(now, 2)),
            mic_last_true: Some(now),
            ..Default::default()
        };
        assert_eq!(
            evidence.classify(now, Some(true), false),
            CallState::Pending
        );
    }

    #[test]
    fn mic_dwell_confirms_after_multiple_samples_and_three_seconds() {
        let start = Instant::now();
        let mut evidence = CallEvidence::default();
        evidence.observe(start, Some(true), false);
        evidence.observe(start + Duration::from_secs(2), Some(true), false);
        assert_eq!(
            evidence.classify(start + Duration::from_secs(2), Some(true), false),
            CallState::Pending
        );

        evidence.observe(start + Duration::from_secs(3), Some(true), false);
        assert_eq!(
            evidence.classify(start + Duration::from_secs(3), Some(true), false),
            CallState::Live
        );
        assert_eq!(MIC_DWELL, Duration::from_secs(3));
    }

    #[test]
    fn a_single_live_sample_is_not_a_call() {
        let now = Instant::now();
        let mut evidence = CallEvidence::default();
        evidence.observe(ago(now, 6), Some(true), false);
        evidence.observe(ago(now, 4), Some(false), false);
        evidence.observe(ago(now, 2), Some(false), false);
        evidence.observe(now, Some(false), false);

        assert!(!evidence.mic_live(now, Some(false)));
        assert_eq!(
            evidence.classify(now, Some(false), false),
            CallState::Idle,
            "one live sample never becomes a confirmed call"
        );
    }

    #[test]
    fn an_established_stream_still_gets_its_drop_grace() {
        let now = Instant::now();
        let mut evidence = CallEvidence::default();
        evidence.observe(ago(now, 20), Some(true), false);
        evidence.observe(ago(now, 14), Some(true), false);
        evidence.observe(now, Some(false), false);

        assert!(evidence.mic_live(now, Some(false)));
        assert_eq!(evidence.classify(now, Some(false), false), CallState::Live);
    }

    #[test]
    fn a_stream_that_blips_out_does_not_restart_the_dwell() {
        let now = Instant::now();
        let mut evidence = CallEvidence::default();
        evidence.observe(ago(now, 20), Some(true), false);
        evidence.observe(ago(now, 4), Some(true), false);
        evidence.observe(now, Some(false), false);
        assert_eq!(
            evidence.classify(now, Some(false), false),
            CallState::Live,
            "one silent read inside the drop grace is still the same call"
        );
    }

    #[test]
    fn a_freshly_opened_window_waits_out_the_join_grace() {
        let now = Instant::now();
        let joining = CallEvidence {
            front_since: Some(ago(now, 4)),
            ..Default::default()
        };
        assert_eq!(joining.classify(now, Some(false), true), CallState::Pending);

        let parked = CallEvidence {
            front_since: Some(ago(now, 60)),
            ..Default::default()
        };
        assert_eq!(
            parked.classify(now, Some(false), true),
            CallState::Idle,
            "past the grace window a silent window is Zoom parked open"
        );
    }

    #[test]
    fn an_unreadable_input_state_falls_back_to_foreground_dwell() {
        let now = Instant::now();
        let dwelled = CallEvidence {
            front_since: Some(ago(now, 10)),
            ..Default::default()
        };
        assert_eq!(dwelled.classify(now, None, true), CallState::Live);

        let fresh = CallEvidence {
            front_since: Some(ago(now, 3)),
            ..Default::default()
        };
        assert_eq!(fresh.classify(now, None, true), CallState::Pending);
        assert_eq!(dwelled.classify(now, None, false), CallState::Idle);
    }

    #[test]
    fn a_finished_call_releases_the_suppression_for_the_next_one() {
        let now = Instant::now();
        let mut evidence = CallEvidence::default();
        evidence.observe(ago(now, 90), Some(true), true);
        evidence.observe(ago(now, 60), Some(false), true);
        evidence.observe(now, Some(false), true);

        assert!(
            evidence.take_call_ended(),
            "no stream for 30s ends the call even with the window still front"
        );
        assert!(
            !evidence.take_call_ended(),
            "the end of a call fires once, not on every later tick"
        );

        let mut state = AdhocMeetingsWatcherInner::default();
        state.note_prompted("zoom", 1_000);
        assert!(state.is_suppressed("zoom", 1_001));
        state.end_call_session("zoom");
        assert!(
            !state.is_suppressed("zoom", 1_001),
            "back-to-back calls each get their own prompt"
        );
    }

    #[test]
    fn an_unreadable_read_does_not_end_a_live_call() {
        let now = Instant::now();
        let mut evidence = CallEvidence::default();
        evidence.observe(ago(now, 60), Some(true), false);
        for secs in (1..=50).rev() {
            evidence.observe(ago(now, secs), None, false);
            assert!(
                !evidence.take_call_ended(),
                "an unreadable read must never end a call"
            );
        }
        evidence.observe(now, Some(true), false);

        assert!(
            !evidence.take_call_ended(),
            "a stream that was never confirmed gone is still the same call"
        );
        assert_eq!(
            evidence.mic_since,
            Some(ago(now, 60)),
            "the original dwell survives the unreadable stretch"
        );
        assert_eq!(evidence.classify(now, Some(true), false), CallState::Live);
    }

    #[test]
    fn an_unreadable_stretch_hands_back_to_the_foreground_fallback() {
        let now = Instant::now();
        let mut evidence = CallEvidence::default();
        evidence.observe(ago(now, 300), Some(true), true);
        evidence.observe(ago(now, 200), None, true);
        evidence.observe(now, None, true);

        assert!(!evidence.mic_live(now, None));
        assert!(
            !evidence.take_call_ended(),
            "a state we could not read is not a confirmed call end"
        );
        assert_eq!(
            evidence.classify(now, None, true),
            CallState::Live,
            "foreground dwell is the only evidence left"
        );
        assert_eq!(evidence.classify(now, None, false), CallState::Idle);
    }

    #[test]
    fn a_stream_returning_inside_the_end_threshold_is_the_same_call() {
        let now = Instant::now();
        let mut evidence = CallEvidence::default();
        evidence.observe(ago(now, 40), Some(true), false);
        evidence.observe(ago(now, 20), Some(false), false);
        evidence.observe(ago(now, 12), Some(false), false);
        evidence.observe(ago(now, 10), Some(true), false);

        assert!(
            !evidence.take_call_ended(),
            "a 10s gap is a blip, not the end of the call"
        );
        assert!(
            evidence.mic_is_authoritative(now),
            "a readable stream still decides when this call ends"
        );
    }

    #[test]
    fn a_backgrounded_call_keeps_its_suppression_until_the_confirmed_end() {
        let now = Instant::now();
        let mut evidence = CallEvidence::default();
        evidence.observe(ago(now, 60), Some(true), false);
        evidence.observe(ago(now, 12), Some(false), false);

        assert!(!evidence.mic_live(now, Some(false)));
        assert!(
            evidence.mic_is_authoritative(now),
            "a readable silence run is the stream's business, not the window's"
        );
        assert!(!evidence.take_call_ended());
    }

    #[test]
    fn an_unreadable_background_call_gives_up_only_the_clockless_suppression() {
        let now = Instant::now();
        let mut evidence = CallEvidence::default();
        evidence.observe(ago(now, 300), Some(true), false);
        evidence.observe(ago(now, 200), None, false);
        evidence.observe(now, None, false);

        assert!(evidence.mic_ever_spoke());
        assert!(
            !evidence.mic_is_authoritative(now),
            "an unreadable run past its grace is no longer an authority"
        );
        assert!(!evidence.take_call_ended());

        let mut state = AdhocMeetingsWatcherInner::default();
        state.note_prompted("zoom", 1_000);
        state.session_notified.remove("zoom");
        assert!(
            state.is_suppressed("zoom", 1_000 + COOLDOWN_SECS - 1),
            "the cooldown still guards against a duplicate prompt"
        );
        assert!(
            !state.is_suppressed("zoom", 1_000 + COOLDOWN_SECS),
            "and it expires, so the platform is never stranded"
        );
    }

    #[test]
    fn a_platform_with_no_stream_evidence_is_the_only_one_the_window_ends() {
        let now = Instant::now();
        let mut fallback = CallEvidence::default();
        fallback.observe(ago(now, 30), None, true);
        fallback.observe(now, None, true);
        assert!(
            !fallback.mic_ever_spoke(),
            "macOS 13 never records a stream, so the window is all there is"
        );
        assert!(!fallback.mic_is_authoritative(now));
    }

    #[test]
    fn a_second_muted_call_in_the_same_window_gets_a_fresh_join_grace() {
        let now = Instant::now();
        let mut evidence = CallEvidence::default();
        evidence.observe(ago(now, 600), Some(true), true);
        evidence.observe(ago(now, 100), Some(false), true);
        evidence.observe(ago(now, 10), Some(false), true);
        assert!(evidence.take_call_ended());

        assert_eq!(
            evidence.classify(now, Some(false), true),
            CallState::Pending,
            "joining the next call muted still gets its join grace"
        );
    }

    #[test]
    fn losing_the_window_never_releases_the_prompt_cooldown() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();
        state.note_prompted("zoom", now_ts);

        state.session_notified.remove("zoom");
        assert!(
            state.is_suppressed("zoom", now_ts + 1),
            "the same call must not prompt again on returning to the window"
        );
        assert!(
            !state.is_suppressed("zoom", now_ts + COOLDOWN_SECS),
            "and the cooldown still expires, so the platform is never stranded"
        );

        state.end_call_session("zoom");
        assert!(
            !state.is_suppressed("zoom", now_ts + 1),
            "a confirmed call end is what frees the next call"
        );
    }

    #[test]
    fn abandoning_evidence_converts_suppression_into_a_bounded_one() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();
        state.note_prompted("zoom", now_ts);
        state.note_dismissed("teams", now_ts);
        state
            .evidence
            .insert("zoom".to_string(), CallEvidence::default());

        state.clear_tracking(now_ts + 30);

        assert!(state.evidence.is_empty());
        assert!(
            state.session_notified.is_empty(),
            "the clockless flag never survives the evidence that releases it"
        );
        assert!(
            state.is_suppressed("zoom", now_ts + 31),
            "a call that outlives transcription is not prompted for twice"
        );
        assert!(
            !state.is_suppressed("zoom", now_ts + 30 + COOLDOWN_SECS),
            "and the suppression is bounded, so it can never strand"
        );
        assert!(
            state.is_suppressed("teams", now_ts + 31),
            "a dismissal has its own clock and is not ours to discard"
        );
    }

    #[test]
    fn a_failed_create_backs_off_instead_of_retrying_every_tick() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();
        state.note_prompted("zoom", now_ts);

        state.note_create_failed("zoom", now_ts, false);

        assert!(
            state.is_suppressed("zoom", now_ts + CREATE_RETRY_BACKOFF_SECS - 1),
            "the same call must not resubmit on the next tick"
        );
        assert!(
            !state.is_suppressed("zoom", now_ts + CREATE_RETRY_BACKOFF_SECS),
            "but the call is retried rather than abandoned"
        );
        assert!(
            CREATE_RETRY_BACKOFF_SECS < COOLDOWN_SECS,
            "a failed create retries sooner than a successful prompt repeats"
        );
    }

    #[test]
    fn a_create_that_could_not_have_committed_does_not_force_a_reconcile() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();

        state.note_create_failed("zoom", now_ts, false);

        assert_eq!(
            state.create_doubt_since("zoom"),
            None,
            "a rejected request wrote nothing, so there is no row to look for"
        );
    }

    #[test]
    fn an_unreadable_create_outcome_makes_the_next_attempt_reconcile() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();

        state.note_create_failed("zoom", now_ts, true);

        assert_eq!(
            state.create_doubt_since("zoom"),
            Some(now_ts),
            "the attempt may have committed, so the retry must look before inserting"
        );
        assert_eq!(
            state.create_doubt_since("teams"),
            None,
            "doubt is per platform"
        );
    }

    #[test]
    fn a_run_of_unreadable_attempts_reconciles_against_the_first_one() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();

        state.note_create_failed("zoom", now_ts, true);
        state.note_create_failed("zoom", now_ts + CREATE_RETRY_BACKOFF_SECS, true);

        assert_eq!(state.create_doubt_since("zoom"), Some(now_ts));
    }

    #[test]
    fn a_resolved_create_stops_reconciling() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();
        state.note_create_failed("zoom", now_ts, true);

        state.note_create_resolved("zoom");

        assert_eq!(state.create_doubt_since("zoom"), None);
    }

    #[test]
    fn a_finished_call_drops_the_doubt_from_the_call_that_ended() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();
        state.note_create_failed("zoom", now_ts, true);

        state.end_call_session("zoom");

        assert_eq!(state.create_doubt_since("zoom"), None);
    }

    #[test]
    fn an_unresolved_create_doubt_expires_into_a_cooldown() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();
        state.note_create_failed("zoom", now_ts, true);

        state.retain_live_cooldowns(now_ts + CREATE_DOUBT_TTL_SECS - 1);
        assert_eq!(state.create_doubt_since("zoom"), Some(now_ts));

        let expiry = now_ts + CREATE_DOUBT_TTL_SECS;
        state.retain_live_cooldowns(expiry);
        assert_eq!(state.create_doubt_since("zoom"), None);
        assert!(
            state.is_suppressed("zoom", expiry),
            "an unsettled write must not fall through to a fresh insert"
        );
        assert!(
            state.is_suppressed("zoom", expiry + COOLDOWN_SECS - 1),
            "the pause runs a full cooldown"
        );
        assert!(
            !state.is_suppressed("zoom", expiry + COOLDOWN_SECS),
            "and is bounded, so the platform is never suppressed forever"
        );
    }

    #[test]
    fn abandoning_tracking_drops_the_doubt_too() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();
        state.note_create_failed("zoom", now_ts, true);

        state.clear_tracking(now_ts);

        assert_eq!(
            state.create_doubt_since("zoom"),
            None,
            "there is no tracked call left to tie a found row to"
        );
    }

    #[test]
    fn a_deferred_platform_is_suppressed_only_once_the_winner_has_a_row() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();
        state.note_prompted("zoom", now_ts);

        assert!(
            !state.is_suppressed("teams", now_ts),
            "losing the tie-break is not grounds for suppression on its own"
        );

        state.defer_secondary_candidates(&["teams"]);

        assert!(
            state.is_suppressed("teams", now_ts),
            "once the winner has a row, one poll has prompted for one call"
        );
    }

    #[test]
    fn a_deferred_platform_survives_the_winners_failure() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();
        state.note_prompted("zoom", now_ts);

        state.note_create_failed("zoom", now_ts, true);

        assert!(
            !state.is_suppressed("teams", now_ts),
            "the other live call must still be promptable on the next tick"
        );
    }

    #[test]
    fn a_calendar_guarded_platform_yields_the_next_poll_to_the_other_call() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();

        state.note_prompted("zoom", now_ts);

        let next_tick = now_ts + POLL_SECS as i64;
        assert!(
            state.is_suppressed("zoom", next_tick),
            "the guarded platform is no longer eligible to be picked first"
        );
        assert!(
            !state.is_suppressed("teams", next_tick),
            "so the other live call becomes this poll's candidate"
        );
    }

    #[test]
    fn a_deferred_platform_is_released_by_its_own_call_end() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();
        state.defer_secondary_candidates(&["teams"]);
        assert!(state.is_suppressed("teams", now_ts));

        state.end_call_session("teams");

        assert!(
            !state.is_suppressed("teams", now_ts),
            "a deferral carries no cooldown, so the next call prompts immediately"
        );
    }

    fn adhoc_row(id: &str, platform: &str, start: &str) -> serde_json::Value {
        serde_json::json!({
            "id": id,
            "platform": platform,
            "source": "adhoc",
            "scheduledStart": start,
        })
    }

    fn ts(rfc3339: &str) -> i64 {
        chrono::DateTime::parse_from_rfc3339(rfc3339)
            .unwrap()
            .timestamp()
    }

    const ATTEMPT: &str = "2026-08-19T10:00:00Z";
    const RETRY: &str = "2026-08-19T10:01:00Z";

    #[test]
    fn reconcile_adopts_the_row_a_lost_response_left_behind() {
        let meetings = parse_meetings(&serde_json::json!({
            "meetings": [adhoc_row("zoom-row", "zoom", "2026-08-19T10:00:05Z")],
        }));

        let found = pick_recent_adhoc_meeting(&meetings, "zoom", ts(ATTEMPT), ts(RETRY));

        assert_eq!(found.map(|m| m.id), Some("zoom-row".to_string()));
    }

    #[test]
    fn reconcile_ignores_a_previous_calls_row() {
        let meetings = parse_meetings(&serde_json::json!({
            "meetings": [adhoc_row("old-row", "zoom", "2026-08-19T09:30:00Z")],
        }));

        assert!(pick_recent_adhoc_meeting(&meetings, "zoom", ts(ATTEMPT), ts(RETRY)).is_none());
    }

    #[test]
    fn reconcile_ignores_a_scheduled_future_row() {
        let meetings = parse_meetings(&serde_json::json!({
            "meetings": [
                adhoc_row("this-call", "zoom", "2026-08-19T10:00:05Z"),
                adhoc_row("scheduled-later", "zoom", "2026-08-19T15:00:00Z"),
            ],
        }));

        assert_eq!(
            pick_recent_adhoc_meeting(&meetings, "zoom", ts(ATTEMPT), ts(RETRY)).map(|m| m.id),
            Some("this-call".to_string()),
            "a meeting that has not happened yet is not the row we just wrote"
        );
    }

    #[test]
    fn reconcile_stays_on_its_own_platform_and_source() {
        let meetings = parse_meetings(&serde_json::json!({
            "meetings": [
                adhoc_row("teams-row", "teams", "2026-08-19T10:00:05Z"),
                {
                    "id": "calendar-row",
                    "platform": "zoom",
                    "source": "calendar",
                    "scheduledStart": "2026-08-19T10:00:05Z",
                },
            ],
        }));

        assert!(
            pick_recent_adhoc_meeting(&meetings, "zoom", ts(ATTEMPT), ts(RETRY)).is_none(),
            "a Teams row and a calendar row are both the wrong meeting to adopt"
        );
    }

    #[test]
    fn reconcile_takes_the_newest_row_when_attempts_already_duplicated() {
        let meetings = parse_meetings(&serde_json::json!({
            "meetings": [
                adhoc_row("first", "zoom", "2026-08-19T10:00:05Z"),
                adhoc_row("second", "zoom", "2026-08-19T10:00:50Z"),
            ],
        }));

        assert_eq!(
            pick_recent_adhoc_meeting(&meetings, "zoom", ts(ATTEMPT), ts(RETRY)).map(|m| m.id),
            Some("second".to_string())
        );
    }

    #[test]
    fn reconcile_tolerates_clock_skew_on_both_window_edges() {
        let just_before = parse_meetings(&serde_json::json!({
            "meetings": [adhoc_row("zoom-row", "zoom", "2026-08-19T09:59:55Z")],
        }));
        assert_eq!(
            pick_recent_adhoc_meeting(&just_before, "zoom", ts(ATTEMPT), ts(RETRY)).map(|m| m.id),
            Some("zoom-row".to_string()),
            "a few seconds of skew must not hide the row we just created"
        );

        let just_after = parse_meetings(&serde_json::json!({
            "meetings": [adhoc_row("zoom-row", "zoom", "2026-08-19T10:01:05Z")],
        }));
        assert_eq!(
            pick_recent_adhoc_meeting(&just_after, "zoom", ts(ATTEMPT), ts(RETRY)).map(|m| m.id),
            Some("zoom-row".to_string()),
            "nor may it hide a row stamped a moment ahead of our clock"
        );

        assert!(
            RECONCILE_SKEW_SECS < CALL_END.as_secs() as i64,
            "the skew allowance must not reach into a previous call"
        );
    }

    #[test]
    fn an_unparseable_start_is_not_treated_as_a_match() {
        let meetings = parse_meetings(&serde_json::json!({
            "meetings": [
                { "id": "no-start", "platform": "zoom", "source": "adhoc" },
                adhoc_row("bad-start", "zoom", "not-a-timestamp"),
            ],
        }));

        assert!(
            pick_recent_adhoc_meeting(&meetings, "zoom", 0, ts(RETRY)).is_none(),
            "a row whose start cannot be read is not a row we can place in the window"
        );
    }

    #[test]
    fn a_body_that_is_not_a_meetings_list_is_unreadable_not_empty() {
        use crate::meetings_watcher::try_parse_meetings;

        assert!(
            try_parse_meetings(&serde_json::json!({ "error": "boom" })).is_none(),
            "an error payload says nothing about whether a row exists"
        );
        assert!(
            try_parse_meetings(&serde_json::json!({ "rows": [] })).is_none(),
            "a changed envelope is not an empty list"
        );
        assert_eq!(
            try_parse_meetings(&serde_json::json!({ "meetings": [] })).map(|rows| rows.len()),
            Some(0),
            "an actual empty list is the one answer that permits a create"
        );
        assert!(
            parse_meetings(&serde_json::json!({ "error": "boom" })).is_empty(),
            "read-only callers keep their lenient behavior"
        );
    }

    #[test]
    fn a_short_page_covers_the_reconcile_window() {
        let meetings = parse_meetings(&serde_json::json!({
            "meetings": [adhoc_row("only", "zoom", "2026-08-19T10:00:05Z")],
        }));

        assert!(
            reconcile_window_was_covered(&meetings, ts(RETRY)),
            "a page shorter than the limit is the whole result"
        );
    }

    #[test]
    fn a_full_page_ending_early_does_not_cover_the_window() {
        let rows: Vec<serde_json::Value> = (0..RECONCILE_PAGE_LIMIT)
            .map(|i| adhoc_row(&format!("row-{i}"), "teams", "2026-08-19T09:55:00Z"))
            .collect();
        let meetings = parse_meetings(&serde_json::json!({ "meetings": rows }));

        assert_eq!(meetings.len(), RECONCILE_PAGE_LIMIT);
        assert!(
            !reconcile_window_was_covered(&meetings, ts(RETRY)),
            "the row we want could sit past the cut"
        );
    }

    #[test]
    fn a_full_page_reaching_past_the_window_still_covers_it() {
        let mut rows: Vec<serde_json::Value> = (0..RECONCILE_PAGE_LIMIT - 1)
            .map(|i| adhoc_row(&format!("row-{i}"), "teams", "2026-08-19T09:55:00Z"))
            .collect();
        rows.push(adhoc_row("future", "teams", "2026-08-19T18:00:00Z"));
        let meetings = parse_meetings(&serde_json::json!({ "meetings": rows }));

        assert!(
            reconcile_window_was_covered(&meetings, ts(RETRY)),
            "the page ran past the window, so nothing inside it was cut off"
        );
    }

    #[test]
    fn an_unreadable_stream_hands_the_session_over_exactly_once() {
        let now = Instant::now();
        let mut evidence = CallEvidence::default();
        evidence.observe(ago(now, 300), Some(true), true);
        assert!(!evidence.take_mic_abstained());

        evidence.observe(ago(now, 200), None, true);
        assert!(
            !evidence.take_mic_abstained(),
            "inside the grace the stream still speaks for the call"
        );

        evidence.observe(now, None, true);
        assert!(
            evidence.take_mic_abstained(),
            "past the grace the session is handed to the fallback"
        );
        assert!(
            !evidence.take_mic_abstained(),
            "and handed over once, not on every later tick"
        );
    }

    #[test]
    fn a_confirmed_call_end_is_not_an_abstention() {
        let now = Instant::now();
        let mut evidence = CallEvidence::default();
        evidence.observe(ago(now, 90), Some(true), true);
        evidence.observe(ago(now, 60), Some(false), true);
        evidence.observe(now, Some(false), true);

        assert!(evidence.take_call_ended());
        assert!(
            !evidence.take_mic_abstained(),
            "the stream exercised its authority rather than losing it"
        );
    }

    #[test]
    fn unreadable_time_does_not_count_as_confirmed_silence() {
        let now = Instant::now();
        let mut evidence = CallEvidence::default();
        evidence.observe(ago(now, 120), Some(true), false);
        evidence.observe(ago(now, 118), Some(false), false);
        evidence.observe(ago(now, 100), None, false);
        evidence.observe(ago(now, 10), None, false);
        evidence.observe(now, Some(false), false);

        assert!(
            !evidence.take_call_ended(),
            "the silence clock restarts after time we could not read"
        );
    }

    #[test]
    fn ask_mode_prompts_without_auto_starting() {
        let plan = adhoc_notification_plan(&config_with(MeetingTranscriptionMode::Ask, false));
        assert!(plan.show_widget);
        assert!(!plan.auto_start);
    }

    #[test]
    fn auto_mode_asks_before_starting_a_browser_process_candidate() {
        let plan = adhoc_notification_plan_for_evidence(
            &config_with(MeetingTranscriptionMode::Auto, false),
            true,
        );

        assert!(plan.show_widget);
        assert!(!plan.auto_start);
    }

    #[test]
    fn auto_mode_still_starts_native_meeting_candidates() {
        let plan = adhoc_notification_plan_for_evidence(
            &config_with(MeetingTranscriptionMode::Auto, false),
            false,
        );

        assert!(plan.show_widget);
        assert!(plan.auto_start);
    }

    #[test]
    fn auto_mode_prompts_and_starts() {
        let plan = adhoc_notification_plan(&config_with(MeetingTranscriptionMode::Auto, false));
        assert!(plan.show_widget);
        assert!(plan.auto_start);
    }

    #[test]
    fn manual_mode_stays_silent_only_when_the_widget_is_disabled() {
        let hidden = adhoc_notification_plan(&config_with(MeetingTranscriptionMode::Manual, false));
        assert!(!hidden.show_widget);
        assert!(!hidden.auto_start);

        let shown = adhoc_notification_plan(&config_with(MeetingTranscriptionMode::Manual, true));
        assert!(shown.show_widget);
        assert!(!shown.auto_start);
    }

    #[test]
    fn dismissal_suppresses_the_rest_of_the_call() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();

        state.note_dismissed("zoom", now_ts);
        state.session_notified.remove("zoom");

        assert!(state.is_suppressed("zoom", now_ts + COOLDOWN_SECS - 1));
        assert!(!state.is_suppressed("zoom", now_ts + COOLDOWN_SECS));
    }

    #[test]
    fn dismissal_suppression_remains_platform_scoped() {
        let now_ts = 1_000;
        let mut state = AdhocMeetingsWatcherInner::default();

        state.note_dismissed("zoom", now_ts);

        assert!(state.is_suppressed("zoom", now_ts));
        assert!(!state.is_suppressed("teams", now_ts));
    }
}

#[cfg(feature = "tauri-host")]
fn reset_evidence(app: &AppHandle) {
    if let Some(state) = app.try_state::<AdhocMeetingsWatcherState>() {
        if let Ok(mut g) = state.inner.lock() {
            g.clear_tracking(chrono::Utc::now().timestamp());
        }
    }
}

#[cfg(feature = "tauri-host")]
async fn create_adhoc_meeting(
    app: &AppHandle,
    client: &reqwest::Client,
    session: &MeetingsSessionSnapshot,
    platform: &str,
    reconcile_since: Option<i64>,
) -> Result<MeetingItem, CreateFailure> {
    let Some(server_url) = session.server_url.as_deref() else {
        return Err(CreateFailure::NotCommitted(
            "no server_url for create-meeting".to_string(),
        ));
    };

    if let Some(since) = reconcile_since {
        match find_recent_adhoc_meeting(app, client, server_url, session, platform, since).await {
            Ok(Some(existing)) => {
                dlog!(
                    "[clips-tray] adhoc reconciled to existing meeting {} for {}",
                    existing.id,
                    platform
                );
                return Ok(existing);
            }
            Ok(None) => {}
            Err(LookupError::Unauthorized) => {
                return Err(CreateFailure::Unauthorized(
                    LookupError::Unauthorized.to_string(),
                ));
            }
            Err(error) => {
                return Err(CreateFailure::Ambiguous(format!(
                    "adhoc reconcile unreadable for {platform}, not retrying create: {error}"
                )));
            }
        }
    }

    match find_calendar_meeting(app, client, server_url, session, platform).await {
        Ok(Some(meeting)) => {
            dlog!(
                "[clips-tray] adhoc matched calendar meeting {} for {}",
                meeting.id,
                platform
            );
            return Ok(meeting);
        }
        Ok(None) => {}
        Err(LookupError::Unauthorized) => {
            return Err(CreateFailure::Unauthorized(
                LookupError::Unauthorized.to_string(),
            ));
        }
        Err(error) => dlog!(
            "[clips-tray] adhoc calendar title lookup skipped for {}: {}",
            platform,
            error
        ),
    }

    let url = format!("{}/_agent-native/actions/create-meeting", server_url);
    let row_title = match platform {
        "zoom" => "Zoom meeting",
        "teams" => "Teams meeting",
        "meet" => "Google Meet meeting",
        "webex" => "Webex meeting",
        _ => "Meeting",
    };
    let scheduled_start = chrono::Utc::now().to_rfc3339();
    let body = serde_json::json!({
        "title": row_title,
        "platform": platform,
        "source": "adhoc",
        "scheduledStart": scheduled_start,
    });

    let mut req = client
        .post(&url)
        .header("Content-Type", "application/json")
        .header("X-Request-Source", "clips-desktop")
        .json(&body);
    if let Some(c) = session.session_cookie.as_deref() {
        req = req.header("Cookie", c);
    }
    if let Some(token) = session.auth_token.as_deref() {
        req = req.bearer_auth(token);
    }

    let resp = req.send().await.map_err(|e| {
        let message = format!("create-meeting fetch: {e}");
        if e.is_connect() || e.is_builder() {
            CreateFailure::NotCommitted(message)
        } else {
            CreateFailure::Ambiguous(message)
        }
    })?;
    let status = resp.status();
    if is_auth_rejection(status) {
        let _ = app.emit("meetings:auth-needed", serde_json::json!({}));
        return Err(CreateFailure::Unauthorized(format!(
            "create-meeting http {status}"
        )));
    }
    if !status.is_success() {
        let text = resp.text().await.unwrap_or_default();
        let message = format!(
            "create-meeting http {} — {}",
            status,
            text.chars().take(180).collect::<String>()
        );
        return Err(if status.is_client_error() {
            CreateFailure::NotCommitted(message)
        } else {
            CreateFailure::Ambiguous(message)
        });
    }
    let body: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| CreateFailure::Ambiguous(format!("create-meeting response: {e}")))?;
    let id = extract_meeting_id(&body).ok_or_else(|| {
        CreateFailure::Ambiguous(format!(
            "create-meeting response missing meeting id: {}",
            body.to_string().chars().take(200).collect::<String>()
        ))
    })?;
    Ok(MeetingItem {
        id,
        title: Some(row_title.to_string()),
        scheduled_start: Some(scheduled_start),
        scheduled_end: None,
        join_url: None,
        platform: Some(platform.to_string()),
        source: Some("adhoc".to_string()),
    })
}

#[cfg(feature = "tauri-host")]
async fn find_recent_adhoc_meeting(
    app: &AppHandle,
    client: &reqwest::Client,
    server_url: &str,
    session: &MeetingsSessionSnapshot,
    platform: &str,
    since_ts: i64,
) -> Result<Option<MeetingItem>, LookupError> {
    let now_ts = chrono::Utc::now().timestamp();
    let lookback_min = (((now_ts - since_ts).max(0) / 60) + 2).to_string();

    for page in 0..RECONCILE_MAX_PAGES {
        let offset = page * RECONCILE_PAGE_LIMIT;
        let rows = fetch_agenda_page(
            app,
            client,
            server_url,
            session,
            lookback_min.as_str(),
            offset,
        )
        .await?;

        if let Some(found) = pick_recent_adhoc_meeting(&rows, platform, since_ts, now_ts) {
            return Ok(Some(found));
        }
        if reconcile_window_was_covered(&rows, now_ts) {
            return Ok(None);
        }
    }

    Err(LookupError::Other(format!(
        "list-meetings did not reach the reconcile window within {RECONCILE_MAX_PAGES} pages"
    )))
}

#[cfg(feature = "tauri-host")]
async fn fetch_agenda_page(
    app: &AppHandle,
    client: &reqwest::Client,
    server_url: &str,
    session: &MeetingsSessionSnapshot,
    lookback_min: &str,
    offset: usize,
) -> Result<Vec<MeetingItem>, LookupError> {
    let page_limit = RECONCILE_PAGE_LIMIT.to_string();
    let offset = offset.to_string();
    let url = format!("{server_url}/_agent-native/actions/list-meetings");
    let mut req = client
        .get(url)
        .query(&[
            ("view", "agenda"),
            ("agendaLookbackMin", lookback_min),
            ("includeLiveCalendar", "false"),
            ("limit", page_limit.as_str()),
            ("offset", offset.as_str()),
        ])
        .header("X-Request-Source", "clips-desktop");
    if let Some(cookie) = session.session_cookie.as_deref() {
        req = req.header("Cookie", cookie);
    }
    if let Some(token) = session.auth_token.as_deref() {
        req = req.bearer_auth(token);
    }
    let response = req
        .send()
        .await
        .map_err(|error| LookupError::Other(format!("list-meetings fetch: {error}")))?;
    if is_auth_rejection(response.status()) {
        let _ = app.emit("meetings:auth-needed", serde_json::json!({}));
        return Err(LookupError::Unauthorized);
    }
    if !response.status().is_success() {
        return Err(LookupError::Other(format!(
            "list-meetings http {}",
            response.status()
        )));
    }
    let body: serde_json::Value = response
        .json()
        .await
        .map_err(|error| LookupError::Other(format!("list-meetings response: {error}")))?;
    crate::meetings_watcher::try_parse_meetings(&body).ok_or_else(|| {
        LookupError::Other(format!(
            "list-meetings response was not a meetings list: {}",
            body.to_string().chars().take(200).collect::<String>()
        ))
    })
}

#[cfg(feature = "tauri-host")]
fn reconcile_window_was_covered(meetings: &[MeetingItem], now_ts: i64) -> bool {
    if meetings.len() < RECONCILE_PAGE_LIMIT {
        return true;
    }
    let newest = meetings
        .iter()
        .filter_map(|m| m.scheduled_start.as_deref())
        .filter_map(|start| chrono::DateTime::parse_from_rfc3339(start).ok())
        .map(|start| start.timestamp())
        .max();
    newest.is_some_and(|newest| newest >= now_ts + RECONCILE_SKEW_SECS)
}

#[cfg(feature = "tauri-host")]
fn pick_recent_adhoc_meeting(
    meetings: &[MeetingItem],
    platform: &str,
    since_ts: i64,
    now_ts: i64,
) -> Option<MeetingItem> {
    let floor = since_ts - RECONCILE_SKEW_SECS;
    let ceiling = now_ts + RECONCILE_SKEW_SECS;
    meetings
        .iter()
        .filter(|m| m.source.as_deref() == Some("adhoc"))
        .filter(|m| {
            m.platform
                .as_deref()
                .is_some_and(|p| p.eq_ignore_ascii_case(platform))
        })
        .filter_map(|m| {
            let start = m.scheduled_start.as_deref()?;
            let ts = chrono::DateTime::parse_from_rfc3339(start)
                .ok()?
                .timestamp();
            (ts >= floor && ts <= ceiling).then_some((ts, m))
        })
        .max_by_key(|(ts, _)| *ts)
        .map(|(_, m)| m.clone())
}

#[cfg(feature = "tauri-host")]
async fn find_calendar_meeting(
    app: &AppHandle,
    client: &reqwest::Client,
    server_url: &str,
    session: &MeetingsSessionSnapshot,
    platform: &str,
) -> Result<Option<MeetingItem>, LookupError> {
    let url = format!("{server_url}/_agent-native/actions/list-meetings");
    let upcoming_within_min = CALENDAR_MATCH_WINDOW_MINUTES.to_string();
    let mut req = client.get(url).query(&[
        ("view", "upcoming"),
        ("limit", "20"),
        ("upcomingWithinMin", upcoming_within_min.as_str()),
        ("includeStartedWithinMin", "15"),
        ("excludePersonalSoloEvents", "true"),
        ("excludeDeclinedEvents", "true"),
    ]);
    req = req.header("X-Request-Source", "clips-desktop");
    if let Some(cookie) = session.session_cookie.as_deref() {
        req = req.header("Cookie", cookie);
    }
    if let Some(token) = session.auth_token.as_deref() {
        req = req.bearer_auth(token);
    }
    let response = req
        .send()
        .await
        .map_err(|error| LookupError::Other(format!("list-meetings fetch: {error}")))?;
    if is_auth_rejection(response.status()) {
        let _ = app.emit("meetings:auth-needed", serde_json::json!({}));
        return Err(LookupError::Unauthorized);
    }
    if !response.status().is_success() {
        return Err(LookupError::Other(format!(
            "list-meetings http {}",
            response.status()
        )));
    }
    let body: serde_json::Value = response
        .json()
        .await
        .map_err(|error| LookupError::Other(format!("list-meetings response: {error}")))?;
    Ok(find_matching_calendar_meeting(
        &parse_meetings(&body),
        platform,
        chrono::Utc::now(),
    ))
}

#[cfg(feature = "tauri-host")]
fn extract_meeting_id(body: &serde_json::Value) -> Option<String> {
    let meeting = body
        .get("result")
        .and_then(|r| r.get("meeting"))
        .or_else(|| body.get("meeting"))
        .or_else(|| body.get("result"));
    meeting
        .and_then(|m| m.get("id"))
        .and_then(|id| id.as_str())
        .map(|s| s.to_string())
}

#[cfg(test)]
mod evidence_tests {
    use super::*;

    #[test]
    fn only_strong_evidence_may_auto_start() {
        assert!(DetectionEvidence::Strong.allows_auto_start());
        assert!(!DetectionEvidence::BrowserProcessOnly.allows_auto_start());
        assert_eq!(
            DetectionEvidence::for_browser_candidate(true),
            DetectionEvidence::BrowserProcessOnly
        );
        assert_eq!(
            DetectionEvidence::for_browser_candidate(false),
            DetectionEvidence::Strong
        );
    }

    #[test]
    fn helper_events_carry_the_evidence_strength() {
        let native = detection_event("zoom", DetectionEvidence::Strong, None);
        assert_eq!(native["source"], "native");
        assert_eq!(native["evidence"], "strong");
        let browser = detection_event(
            "google_meet",
            DetectionEvidence::BrowserProcessOnly,
            Some("com.google.Chrome"),
        );
        assert_eq!(browser["source"], "browser");
        assert_eq!(browser["browserBundleId"], "com.google.Chrome");
        assert_eq!(browser["evidence"], "browserProcessOnly");
    }
}
