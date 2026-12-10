//! Server-controlled feature flags for the desktop capture pipeline
//! (`useCustomSCKPipeline`, `customSCKPipelineLiveUploadEnabled`,
//! `rewindPassiveFiveFps`) — flipping any of them requires no desktop rebuild. This module fetches the flags from the
//! backend's `get-feature-flags` action and caches them in memory so
//! backend-selection stays a synchronous, zero-latency read.
//!
//! `spawn_watcher` runs its own periodic poll (independent of the meetings
//! watcher's tick, though it reuses the same session credentials via
//! `MeetingsWatcherState::session_snapshot()` rather than tracking its own);
//! recording start also kicks off a best-effort (non-blocking) refresh so the
//! cache stays warm without ever delaying a recording start. Both paths share
//! the same rejection budget. A transport failure (offline, timeout) just
//! leaves the last-known-good values in place — the cache never resets to
//! defaults once a real value has been fetched. The passive Rewind cadence
//! flag is stricter: a refresh that is rejected (401/403 or any other HTTP
//! error) or returns a malformed body turns it off, so Rewind falls back to
//! its ordinary frame rate. The older capture flags keep their last-known-good
//! behavior. Signing out sends no refresh at all (both callers skip the poll
//! when there are no credentials), so the cached passive flag keeps its last
//! value, as it does after a transport failure. A `rewindPassiveFiveFps` value
//! that isn't a boolean reads as off without failing the rest of the payload.
//!
//! `refresh` skips the request entirely when neither a cookie nor a bearer
//! token is available (a request would just 401), and `spawn_watcher` backs
//! off a credential pair that did 401 and pauses it after a few rejections
//! (`MeetingsWatcherState::note_unauthorized`, shared with
//! `meetings_watcher.rs`) instead of retrying it every poll — otherwise a
//! stuck install with a dead session polls prod forever at the fast-poll
//! cadence.

use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use serde::Deserialize;
use tauri::{AppHandle, Emitter, Manager};

use crate::meetings_watcher::{MeetingsWatcherState, Poller, SessionCredentials};

const REMOTE_FLAGS_POLL_SECS: u64 = 60;
const REMOTE_FLAGS_FAST_POLL_SECS: u64 = 5;

fn default_false() -> bool {
    false
}

fn true_or_off<'de, D>(deserializer: D) -> Result<bool, D::Error>
where
    D: serde::Deserializer<'de>,
{
    Ok(matches!(
        serde_json::Value::deserialize(deserializer)?,
        serde_json::Value::Bool(true)
    ))
}

#[derive(Debug, Clone, Copy, Deserialize, Eq, PartialEq)]
pub(crate) struct RemoteFeatureFlags {
    #[serde(rename = "useCustomSCKPipeline", default = "default_false")]
    pub(crate) use_custom_sck_pipeline: bool,
    #[serde(
        rename = "customSCKPipelineLiveUploadEnabled",
        default = "default_false"
    )]
    pub(crate) custom_sck_pipeline_live_upload_enabled: bool,
    /// Default-off: capture passive Rewind at about 5 fps while no explicit
    /// Clip is attached to its producer. Any value but `true` reads as off,
    /// so a malformed value can't block the older flags from updating.
    #[serde(
        rename = "rewindPassiveFiveFps",
        default = "default_false",
        deserialize_with = "true_or_off"
    )]
    pub(crate) rewind_passive_five_fps: bool,
}

impl Default for RemoteFeatureFlags {
    fn default() -> Self {
        Self {
            use_custom_sck_pipeline: false,
            custom_sck_pipeline_live_upload_enabled: false,
            rewind_passive_five_fps: false,
        }
    }
}

fn cache() -> &'static Mutex<RemoteFeatureFlags> {
    static CACHE: OnceLock<Mutex<RemoteFeatureFlags>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(RemoteFeatureFlags::default()))
}

pub(crate) fn current() -> RemoteFeatureFlags {
    *cache().lock().unwrap_or_else(|e| e.into_inner())
}

/// Turn the passive Rewind cadence flag off, leaving the other flags as they
/// were. Returns whether it was on.
fn disable_passive_cadence() -> bool {
    let mut cached = cache().lock().unwrap_or_else(|error| error.into_inner());
    let changed = cached.rewind_passive_five_fps;
    cached.rewind_passive_five_fps = false;
    changed
}

/// Store a freshly fetched set of flags. Returns whether the passive Rewind
/// cadence flag changed.
fn store_flags(flags: RemoteFeatureFlags) -> bool {
    let mut cached = cache().lock().unwrap_or_else(|error| error.into_inner());
    let changed = cached.rewind_passive_five_fps != flags.rewind_passive_five_fps;
    *cached = flags;
    changed
}

/// Whether a refresh changed the passive Rewind cadence flag, after failing it
/// closed for every outcome except a transport failure.
fn settle_passive_cadence(outcome: &Result<bool, RefreshError>) -> bool {
    match outcome {
        Ok(changed) => *changed,
        Err(error) if error.fails_passive_cadence_closed() => disable_passive_cadence(),
        Err(_) => false,
    }
}

#[derive(Debug)]
pub(crate) enum RefreshError {
    /// Neither a cookie nor a bearer token was available — the request was
    /// never sent, since it would just 401.
    NoCredentials,
    Unauthorized,
    /// The server answered with a non-success status other than 401/403.
    Rejected(String),
    /// The server answered, but the body was not a valid flag set.
    Malformed(String),
    /// The request never got an answer (offline, timeout, TLS).
    Other(String),
}

impl RefreshError {
    /// Every outcome that is not a transport failure turns the passive
    /// cadence flag off: an unauthenticated, rejected or malformed answer
    /// never keeps Rewind at 5 fps. `NoCredentials` is included for a direct
    /// caller; the pollers skip a refresh without credentials, so signing out
    /// leaves the cached value as it was.
    fn fails_passive_cadence_closed(&self) -> bool {
        !matches!(self, RefreshError::Other(_))
    }
}

impl std::fmt::Display for RefreshError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            RefreshError::NoCredentials => write!(f, "no session credentials"),
            RefreshError::Unauthorized => write!(f, "fetch feature flags: HTTP 401/403"),
            RefreshError::Rejected(msg)
            | RefreshError::Malformed(msg)
            | RefreshError::Other(msg) => {
                write!(f, "{msg}")
            }
        }
    }
}

pub(crate) async fn refresh(
    client: &reqwest::Client,
    server_url: &str,
    cookie: Option<&str>,
    auth_token: Option<&str>,
) -> Result<bool, RefreshError> {
    if cookie.is_none() && auth_token.is_none() {
        return Err(RefreshError::NoCredentials);
    }
    let url = format!("{server_url}/_agent-native/actions/get-feature-flags");
    let mut req = client.get(&url).header("X-Request-Source", "clips-desktop");
    if let Some(c) = cookie {
        req = req.header("Cookie", c);
    }
    if let Some(token) = auth_token {
        req = req.bearer_auth(token);
    }
    let resp = req
        .send()
        .await
        .map_err(|e| RefreshError::Other(format!("fetch feature flags: {e}")))?;
    if resp.status() == reqwest::StatusCode::UNAUTHORIZED
        || resp.status() == reqwest::StatusCode::FORBIDDEN
    {
        return Err(RefreshError::Unauthorized);
    }
    if !resp.status().is_success() {
        return Err(RefreshError::Rejected(format!(
            "fetch feature flags: HTTP {}",
            resp.status()
        )));
    }
    let flags: RemoteFeatureFlags = resp
        .json()
        .await
        .map_err(|e| RefreshError::Malformed(format!("parse feature flags: {e}")))?;
    Ok(store_flags(flags))
}

pub(crate) fn spawn_refresh(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let Some(state) = app.try_state::<MeetingsWatcherState>() else {
            return;
        };
        let snapshot = state.session_snapshot();
        let Some(server_url) = snapshot.server_url.filter(|s| !s.trim().is_empty()) else {
            return;
        };
        let credentials: SessionCredentials =
            (snapshot.session_cookie.clone(), snapshot.auth_token.clone());
        let now = Instant::now();
        if !state.should_poll(Poller::FeatureFlags, &credentials, now) {
            return;
        }
        let client = match reqwest::Client::builder()
            .timeout(Duration::from_secs(5))
            .build()
        {
            Ok(c) => c,
            Err(err) => {
                eprintln!("[feature-flags] reqwest build failed: {err}");
                return;
            }
        };
        let outcome = refresh(
            &client,
            &server_url,
            snapshot.session_cookie.as_deref(),
            snapshot.auth_token.as_deref(),
        )
        .await;
        if settle_passive_cadence(&outcome) {
            apply_rewind_cadence_flag(app.clone());
        }
        match outcome {
            Ok(_) => state.note_authorized(Poller::FeatureFlags, &credentials),
            Err(RefreshError::Unauthorized) => {
                let _ = app.emit("meetings:auth-needed", serde_json::json!({}));
                state.note_unauthorized(
                    Poller::FeatureFlags,
                    credentials,
                    Duration::from_secs(REMOTE_FLAGS_FAST_POLL_SECS),
                    now,
                );
                eprintln!("[feature-flags] refresh failed: unauthorized");
            }
            Err(err) => eprintln!("[feature-flags] refresh failed: {err}"),
        }
    });
}

pub(crate) fn spawn_watcher(app: AppHandle) {
    static STARTED: OnceLock<()> = OnceLock::new();
    if STARTED.set(()).is_err() {
        return;
    }
    tauri::async_runtime::spawn(async move {
        let client = match reqwest::Client::builder()
            .timeout(Duration::from_secs(10))
            .build()
        {
            Ok(c) => c,
            Err(err) => {
                eprintln!("[feature-flags] request build failed: {err}");
                return;
            }
        };
        let mut fetched_once = false;
        loop {
            if let Some(state) = app.try_state::<MeetingsWatcherState>() {
                let snapshot = state.session_snapshot();
                let credentials: SessionCredentials =
                    (snapshot.session_cookie.clone(), snapshot.auth_token.clone());
                let now = Instant::now();
                if state.should_poll(Poller::FeatureFlags, &credentials, now) {
                    if let Some(server_url) = snapshot.server_url {
                        let outcome = refresh(
                            &client,
                            &server_url,
                            snapshot.session_cookie.as_deref(),
                            snapshot.auth_token.as_deref(),
                        )
                        .await;
                        if settle_passive_cadence(&outcome) {
                            apply_rewind_cadence_flag(app.clone());
                        }
                        match outcome {
                            Ok(_) => {
                                fetched_once = true;
                                state.note_authorized(Poller::FeatureFlags, &credentials);
                            }
                            Err(RefreshError::NoCredentials) => {}
                            Err(RefreshError::Unauthorized) => {
                                eprintln!("[feature-flags] watcher refresh failed: unauthorized");
                                let _ = app.emit("meetings:auth-needed", serde_json::json!({}));
                                state.note_unauthorized(
                                    Poller::FeatureFlags,
                                    credentials,
                                    Duration::from_secs(REMOTE_FLAGS_FAST_POLL_SECS),
                                    now,
                                );
                            }
                            Err(err) => eprintln!("[feature-flags] watcher refresh failed: {err}"),
                        }
                    }
                }
            }
            let wait_secs = if fetched_once {
                REMOTE_FLAGS_POLL_SECS
            } else {
                REMOTE_FLAGS_FAST_POLL_SECS
            };
            tokio::time::sleep(Duration::from_secs(wait_secs)).await;
        }
    });
}

/// Apply a changed passive cadence flag to a running Rewind producer. Screen
/// Memory decides whether a transition is safe now or waits for a Clip.
fn apply_rewind_cadence_flag(app: AppHandle) {
    tauri::async_runtime::spawn_blocking(move || {
        if let Err(error) = crate::screen_memory::sync_remote_capture_profile(&app) {
            crate::logfile::diagnostic(&format!(
                "[capture-profile] code=rewind-passive-flag-apply-failed error={error}"
            ));
        }
    });
}

#[cfg(test)]
mod tests {
    use super::{
        cache, current, disable_passive_cadence, refresh, settle_passive_cadence, store_flags,
        RefreshError, RemoteFeatureFlags,
    };

    // The cache is process-wide, so the tests that write it run one at a time.
    fn cache_test_lock() -> std::sync::MutexGuard<'static, ()> {
        static LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
        LOCK.lock().unwrap_or_else(|error| error.into_inner())
    }

    fn set_cache(flags: RemoteFeatureFlags) {
        *cache().lock().unwrap_or_else(|error| error.into_inner()) = flags;
    }

    const ALL_ON: RemoteFeatureFlags = RemoteFeatureFlags {
        use_custom_sck_pipeline: true,
        custom_sck_pipeline_live_upload_enabled: true,
        rewind_passive_five_fps: true,
    };

    #[test]
    fn passive_cadence_flag_defaults_off_when_missing() {
        let flags: RemoteFeatureFlags = serde_json::from_value(serde_json::json!({
            "useCustomSCKPipeline": true
        }))
        .unwrap();
        assert!(!flags.rewind_passive_five_fps);
        assert!(!RemoteFeatureFlags::default().rewind_passive_five_fps);
    }

    #[test]
    fn passive_cadence_flag_reads_registered_key() {
        let flags: RemoteFeatureFlags = serde_json::from_value(serde_json::json!({
            "rewindPassiveFiveFps": true
        }))
        .unwrap();
        assert!(flags.rewind_passive_five_fps);
    }

    #[test]
    fn malformed_passive_cadence_value_reads_off_without_blocking_older_flags() {
        let flags: RemoteFeatureFlags = serde_json::from_value(serde_json::json!({
            "useCustomSCKPipeline": true,
            "rewindPassiveFiveFps": "yes"
        }))
        .unwrap();
        assert!(flags.use_custom_sck_pipeline);
        assert!(!flags.rewind_passive_five_fps);

        for value in [
            serde_json::json!(null),
            serde_json::json!(1),
            serde_json::json!("true"),
            serde_json::json!(false),
        ] {
            let flags: RemoteFeatureFlags = serde_json::from_value(serde_json::json!({
                "customSCKPipelineLiveUploadEnabled": true,
                "rewindPassiveFiveFps": value
            }))
            .unwrap();
            assert!(flags.custom_sck_pipeline_live_upload_enabled);
            assert!(!flags.rewind_passive_five_fps);
        }
    }

    #[test]
    fn invalid_remote_state_disables_only_passive_cadence() {
        let _guard = cache_test_lock();
        set_cache(ALL_ON);

        assert!(disable_passive_cadence());
        assert_eq!(
            current(),
            RemoteFeatureFlags {
                use_custom_sck_pipeline: true,
                custom_sck_pipeline_live_upload_enabled: true,
                rewind_passive_five_fps: false,
            }
        );
        assert!(!disable_passive_cadence());
        set_cache(RemoteFeatureFlags::default());
    }

    #[test]
    fn every_answer_but_a_transport_failure_fails_passive_cadence_closed() {
        let _guard = cache_test_lock();
        for error in [
            RefreshError::NoCredentials,
            RefreshError::Unauthorized,
            RefreshError::Rejected("fetch feature flags: HTTP 500".into()),
            RefreshError::Malformed("parse feature flags: bad body".into()),
        ] {
            set_cache(ALL_ON);
            assert!(settle_passive_cadence(&Err(error)));
            assert!(!current().rewind_passive_five_fps);
            assert!(current().use_custom_sck_pipeline);
            assert!(current().custom_sck_pipeline_live_upload_enabled);
        }

        set_cache(ALL_ON);
        assert!(!settle_passive_cadence(&Err(RefreshError::Other(
            "fetch feature flags: offline".into()
        ))));
        assert_eq!(current(), ALL_ON);
        set_cache(RemoteFeatureFlags::default());
    }

    #[test]
    fn storing_flags_reports_only_passive_cadence_changes() {
        let _guard = cache_test_lock();
        set_cache(RemoteFeatureFlags::default());
        assert!(store_flags(ALL_ON));
        assert!(!store_flags(ALL_ON));
        assert!(!store_flags(RemoteFeatureFlags {
            use_custom_sck_pipeline: false,
            ..ALL_ON
        }));
        assert!(store_flags(RemoteFeatureFlags::default()));
        assert!(settle_passive_cadence(&Ok(true)));
        assert!(!settle_passive_cadence(&Ok(false)));
        set_cache(RemoteFeatureFlags::default());
    }

    /// No cookie and no token — `refresh` must return `NoCredentials`
    /// without sending anything. If this ever regressed into an actual
    /// request, the test would hang/fail against `127.0.0.1:1` since
    /// nothing listens there, instead of returning instantly.
    #[tokio::test]
    async fn refresh_skips_the_request_with_no_session_credentials() {
        let client = reqwest::Client::new();
        let result = refresh(&client, "http://127.0.0.1:1", None, None).await;
        assert!(matches!(result, Err(RefreshError::NoCredentials)));
    }
}
